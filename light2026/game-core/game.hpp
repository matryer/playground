// Light 2026 - authoritative game simulation (source of truth).
// Pure C++17, no engine dependencies. Used for: native tests, the Unity
// native plugin (non-WebGL), and as the reference for the TypeScript mirror
// in the Cloudflare Durable Object (which is authoritative on the server).
#pragma once
#include <cmath>
#include <vector>
#include <map>
#include <string>

namespace light {

struct Vec2 {
    double x = 0, y = 0;
    Vec2() = default; Vec2(double x_, double y_) : x(x_), y(y_) {}
    Vec2 operator+(const Vec2& o) const { return {x + o.x, y + o.y}; }
    Vec2 operator-(const Vec2& o) const { return {x - o.x, y - o.y}; }
    Vec2 operator*(double s) const { return {x * s, y * s}; }
    double dot(const Vec2& o) const { return x * o.x + y * o.y; }
    double length() const { return std::sqrt(x * x + y * y); }
    Vec2 normalized() const { double l = length(); return l > 1e-9 ? Vec2{x / l, y / l} : Vec2{1, 0}; }
    double perpDot(const Vec2& o) const { return x * o.y - y * o.x; } // z of cross
};

inline double clampd(double v, double lo, double hi) { return v < lo ? lo : (v > hi ? hi : v); }
inline double angNorm(double a) { while (a > 3.141592653589793) a -= 6.283185307179586; while (a < -3.141592653589793) a += 6.283185307179586; return a; }

enum Team { RED = 0, BLUE = 1 };

struct Player {
    int id = 0; Team team = RED;
    Vec2 pos{0, 0}; Vec2 vel{0, 0};
    double radius = 0.4; bool alive = true;
    double respawnIn = 0; int minerals = 0; double speed = 5.0;
};

struct LaserSource {
    int id = 0; Team team = RED;
    Vec2 pos{0, 0}; double angle = 0; // radians, direction of emission
    bool on = true; double power = 10.0; // base hp / rock hp per second
};

struct Mirror {
    int id = 0; Team team = RED;
    Vec2 pos{0, 0}; double angle = 0; // radians, angle of mirror SURFACE line
    double halfLen = 0.6;
};

struct Rock {
    int id = 0; Vec2 pos{0, 0}; double radius = 1.0; double hp = 60.0; bool melted = false; bool mineralsClaimed = false;
};

struct Base {
    int id = 0; Team team = RED; Vec2 pos{0, 0}; double radius = 1.2; double hp = 200.0;
};

struct BeamSegment { Vec2 from, to; int hitKind = 0; int hitId = -1; }; // 0 none,1 mirror,2 rock,3 base,4 player,5 wall

struct Input { Vec2 move{0, 0}; int action = 0; }; // 0 none, 1 interact (toggle/rotate nearest), 2 build mirror here

struct World {
    double width = 40, height = 24; // playable rectangle, top-down
    std::vector<Player> players;
    std::vector<LaserSource> sources;
    std::vector<Mirror> mirrors;
    std::vector<Rock> rocks;
    std::vector<Base> bases;
    std::vector<BeamSegment> beams; // recomputed each step
    int winner = -1; // -1 none, else Team

    Player* findPlayer(int id) { for (auto& p : players) if (p.id == id) return &p; return nullptr; }
    LaserSource* findSource(int id) { for (auto& s : sources) if (s.id == id) return &s; return nullptr; }
    Mirror* findMirror(int id) { for (auto& m : mirrors) if (m.id == id) return &m; return nullptr; }

    static World demo() {
        World w;
        w.bases = { {0, RED, {-17, 0}, 1.2, 200}, {1, BLUE, {17, 0}, 1.2, 200} };
        w.sources = { {0, RED, {-15, 0}, 0.0, true, 10}, {1, BLUE, {15, 0}, 3.141592653589793, true, 10} };
        w.players = { {0, RED, {-13, -2}, {}, 0.4, true, 0, 0, 5},
                      {1, RED, {-13,  2}, {}, 0.4, true, 0, 0, 5},
                      {2, BLUE, { 13, -2}, {}, 0.4, true, 0, 0, 5},
                      {3, BLUE, { 13,  2}, {}, 0.4, true, 0, 0, 5} };
        w.rocks = { {0, {0, 0}, 1.2, 60, false}, {1, {-7, -6}, 1.0, 45, false}, {2, {7, 6}, 1.0, 45, false} };
        return w;
    }

    // --- ray vs circle: returns t>eps or -1 ---
    static double rayCircle(Vec2 o, Vec2 d, Vec2 c, double r) {
        Vec2 oc = o - c; double b = 2 * oc.dot(d); double cc = oc.dot(oc) - r * r;
        double disc = b * b - 4 * cc; if (disc < 0) return -1;
        double t = (-b - std::sqrt(disc)) / 2; if (t < 1e-4) t = (-b + std::sqrt(disc)) / 2;
        return t > 1e-4 ? t : -1;
    }
    // --- ray vs mirror segment: reflect d about surface normal ---
    static bool rayMirror(Vec2 o, Vec2 d, const Mirror& m, double& tOut, Vec2& reflected) {
        Vec2 tangent{std::cos(m.angle), std::sin(m.angle)};
        Vec2 n{-tangent.y, tangent.x};
        double denom = d.dot(n); if (std::abs(denom) < 1e-9) return false;
        double t = (m.pos - o).dot(n) / denom; if (t < 1e-4) return false;
        Vec2 hit = o + d * t;
        if ((hit - m.pos).dot(tangent) > m.halfLen || (hit - m.pos).dot(tangent) < -m.halfLen) return false;
        tOut = t; reflected = d - n * (2 * d.dot(n)); return true;
    }

    void traceBeam(const LaserSource& src) {
        if (!src.on || winner >= 0) return;
        Vec2 o = src.pos; Vec2 d{std::cos(src.angle), std::sin(src.angle)};
        for (int bounce = 0; bounce < 8; ++bounce) {
            double bestT = 1e9; int kind = 5; int hitId = -1; Vec2 reflected{0, 0};
            // walls
            double tWall = 1e9;
            if (d.x > 1e-9) tWall = std::min(tWall, (width / 2 - o.x) / d.x);
            if (d.x < -1e-9) tWall = std::min(tWall, (-width / 2 - o.x) / d.x);
            if (d.y > 1e-9) tWall = std::min(tWall, (height / 2 - o.y) / d.y);
            if (d.y < -1e-9) tWall = std::min(tWall, (-height / 2 - o.y) / d.y);
            bestT = tWall;
            for (auto& m : mirrors) { double t; Vec2 r; if (rayMirror(o, d, m, t, r) && t < bestT) { bestT = t; kind = 1; hitId = m.id; reflected = r; } }
            for (auto& r : rocks) { if (r.melted) continue; double t = rayCircle(o, d, r.pos, r.radius); if (t > 0 && t < bestT) { bestT = t; kind = 2; hitId = r.id; } }
            for (auto& b : bases) { double t = rayCircle(o, d, b.pos, b.radius); if (t > 0 && t < bestT) { bestT = t; kind = 3; hitId = b.id; } }
            for (auto& p : players) { if (!p.alive) continue; double t = rayCircle(o, d, p.pos, p.radius); if (t > 0 && t < bestT) { bestT = t; kind = 4; hitId = p.id; } }
            Vec2 end = o + d * bestT;
            beams.push_back({o, end, kind, hitId});
            // damage/melt/death are applied once per step() so they scale with dt.
            if (kind == 4) { for (auto& p : players) if (p.id == hitId && p.alive) { p.alive = false; p.respawnIn = 3.0; } }
            o = end; if (kind != 1) break; d = reflected.normalized();
        }
    }

    void step(double dt, const std::map<int, Input>& inputs) {
        if (winner >= 0) return;
        beams.clear();
        // movement + respawns
        for (auto& p : players) {
            if (!p.alive) { p.respawnIn -= dt; if (p.respawnIn <= 0) { p.alive = true; p.pos = (p.team == RED ? Vec2{-13, -2} : Vec2{13, -2}); } continue; }
            auto it = inputs.find(p.id); Vec2 mv = it == inputs.end() ? Vec2{} : it->second.move;
            if (mv.length() > 1) mv = mv.normalized();
            p.vel = mv * p.speed;
            p.pos = p.pos + p.vel * dt;
            p.pos.x = clampd(p.pos.x, -width / 2 + p.radius, width / 2 - p.radius);
            p.pos.y = clampd(p.pos.y, -height / 2 + p.radius, height / 2 - p.radius);
        }
        // shove: overlapping players push each other apart, no damage
        for (size_t i = 0; i < players.size(); ++i) for (size_t j = i + 1; j < players.size(); ++j) {
            Player& a = players[i]; Player& b = players[j];
            if (!a.alive || !b.alive) continue;
            Vec2 diff = b.pos - a.pos; double dist = diff.length(); double min = a.radius + b.radius;
            if (dist < min && dist > 1e-9) {
                Vec2 n = diff * (1.0 / dist); double push = (min - dist) / 2;
                a.pos = a.pos - n * push; b.pos = b.pos + n * push;
                // shove impulse along separation
                a.vel = a.vel - n * 2.0; b.vel = b.vel + n * 2.0;
            }
        }
        // interactions: must be physically near the object (radius 1.6)
        for (auto& p : players) {
            if (!p.alive) continue;
            auto it = inputs.find(p.id); if (it == inputs.end() || it->second.action == 0) continue;
            if (it->second.action == 1) { // nearest source toggles, else nearest mirror rotates 15deg
                LaserSource* bestS = nullptr; double bd = 1.6;
                for (auto& s : sources) { double d = (s.pos - p.pos).length(); if (d < bd) { bd = d; bestS = &s; } }
                if (bestS) { bestS->on = !bestS->on; continue; }
                Mirror* bestM = nullptr; bd = 1.6;
                for (auto& m : mirrors) { double d = (m.pos - p.pos).length(); if (d < bd) { bd = d; bestM = &m; } }
                if (bestM) bestM->angle += 0.2617993877991494; // 15 deg
            } else if (it->second.action == 2 && p.minerals >= 3) {
                p.minerals -= 3; mirrors.push_back({(int)mirrors.size(), p.team, p.pos, 0.7853981633974483, 0.6});
            }
        }
        // beams: trace, then apply continuous damage/melt proportional to dt
        for (auto& s : sources) {
            int before = (int)beams.size(); traceBeam(s);
            for (int i = before; i < (int)beams.size(); ++i) {
                if (beams[i].hitKind == 3) for (auto& b : bases) if (b.id == beams[i].hitId) b.hp -= s.power * dt;
                if (beams[i].hitKind == 2) for (auto& r : rocks) if (r.id == beams[i].hitId && !r.melted) {
                    r.hp -= s.power * dt; if (r.hp <= 0) r.melted = true;
                }
            }
        }
        for (auto& b : bases) if (b.hp <= 0) winner = (int)(b.team == RED ? BLUE : RED);
        // mineral collection: standing on a melted rock grants 3 minerals, once per rock.
        for (auto& p : players) if (p.alive) for (auto& r : rocks)
            if (r.melted && !r.mineralsClaimed && (r.pos - p.pos).length() < r.radius + p.radius + 0.3) {
                p.minerals += 3; r.mineralsClaimed = true;
            }
    }
}; // namespace light
} // namespace light
