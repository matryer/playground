#pragma once
#include <algorithm>
#include <cmath>
namespace recon {
struct Point {
  float x = 0, y = 0;
  float dist(Point b) const { return std::hypot(x - b.x, y - b.y); }
};
constexpr Point base[2] = {{900, 900}, {1660, 145}};
struct Vehicle {
  Point p;
  int kind;
  float armor;
};
struct Cache {
  Point p;
  int perk;
};
struct Agent {
  Point p, goal;
  float protection = 0;
  float hp = 100, dead = 0, scan = 0, cool = 0, angle = 0;
  int ride = -1, board = -1, perks = 0, target = -1;
  bool moved = false;
  Point lastSearch;
};
struct Mission {
  unsigned seed = 1;
  Agent a[8];
  Vehicle v[12];
  Cache loot[48];
  Point usb;
  int carrier = -2, winner = 0, notice = 0, recipient = 0, serial = 0;
  float elapsed = 0;
  unsigned char cells[180][180] = {};
  float random() {
    seed = 1664525u * seed + 1013904223u;
    return (seed >> 8) / 16777216.f;
  }
  Point place() { return {12 + 1776 * random(), 12 + 1776 * random()}; }
  void spawn(int i) {
    Point b = base[i / 4];
    Point p = {b.x + (i % 2 ? 39.f : -39.f), b.y + (i % 4 < 2 ? -35.f : 35.f)};
    a[i] = Agent{p, p};
    a[i].lastSearch = p;
    a[i].angle = (i % 2 ? 1 : -1) * (i % 4 < 2 ? .7f : 2.4f);
  }
  void reset(unsigned s) {
    *this = Mission{};
    seed = s;
    usb = place();
    for (int i = 0; i < 8; i++)
      spawn(i);
    for (int i = 0; i < 12; i++)
      v[i] = {place(), i % 3, i % 3 == 1 ? 240.f : i % 3 == 2 ? 65.f : 90.f};
    v[0].p = {1070, 805};
    v[1].p = {690, 972};
    v[2].p = {987, 1060};
    // Keep the deployment area and each vehicle's boarding space clear.
    for (int i = 3; i < 12; i++) {
      bool clear = false;
      while (!clear) {
        v[i].p = place();
        clear = v[i].p.dist(base[0]) > 330;
        for (int j = 0; j < i; j++)
          clear &= v[i].p.dist(v[j].p) > 140;
      }
    }
    for (int i = 0; i < 48; i++)
      loot[i] = {place(), 1 << (i % 4)};
    loot[0].p = {830, 825};
  }
  int kind(int i) const { return a[i].ride < 0 ? -1 : v[a[i].ride].kind; }
  int pilot(int j) const {
    for (int i = 0; i < 8; i++)
      if (a[i].ride == j)
        return i;
    return -1;
  }
  float vision(int i) const {
    return (kind(i) == 0 ? 350 : 220) + (a[i].perks & 4 ? 110 : 0);
  }
  float radius(int i) const {
    return (kind(i) == 0 ? 303 : 129) + (a[i].perks & 1 ? 80 : 0);
  }
  bool visible(Point p) const {
    for (int i = 0; i < 4; i++)
      if (!a[i].dead && a[i].p.dist(p) <= vision(i))
        return true;
    return false;
  }
  void report(int n, int i) {
    notice = n;
    recipient = i;
    serial++;
  }
  void order(int i, int cmd, Point p = {}, int vehicle = -1) {
    auto &u = a[i];
    if (u.dead || winner)
      return;
    if (cmd == 2) {
      if (u.ride < 0)
        return;
      u.ride = -1;
      u.p.x = std::clamp(u.p.x + (i % 2 ? 36 : -36), 10.f, 1790.f);
      u.p.y = std::clamp(u.p.y + (i % 4 < 2 ? -32 : 32), 10.f, 1790.f);
      u.goal = u.p;
      u.scan = 0;
      return;
    }
    if (u.ride >= 0)
      i = pilot(u.ride);
    auto &driver = a[i];
    if (cmd == 1) {
      if (driver.scan > 0)
        return;
      driver.goal = driver.p;
      driver.board = -1;
      driver.scan = kind(i) == 0 ? 5 : 1.6f;
      return;
    }
    driver.scan = 0;
    driver.board = driver.ride < 0 ? vehicle : -1;
    driver.goal = driver.board >= 0 ? v[vehicle].p : p;
  }
  void sweep(int i) {
    auto &u = a[i];
    float r = radius(i);
    if (i < 4) {
      report(16, i);
      for (int y = 0; y < 180; y++)
        for (int x = 0; x < 180; x++)
          if (u.p.dist({10 * x + 5.f, 10 * y + 5.f}) <= r)
            cells[y][x] = 2;
    }
    for (auto &l : loot)
      if (l.perk && u.p.dist(l.p) <= r && !(u.perks & l.perk)) {
        u.perks |= l.perk;
        if (i < 4)
          report(l.perk, i);
        l.perk = 0;
      }
    if (carrier == -2 && u.p.dist(usb) <= r) {
      carrier = -1;
      report(17, i);
    }
  }
  void kill(int i) {
    auto &u = a[i];
    if (carrier == i) {
      usb = u.p;
      carrier = -1;
    }
    u.dead = 300;
    u.hp = 0;
    u.ride = -1;
    u.scan = 0;
    u.board = -1;
    if (i < 4)
      report(18, i);
  }
  void hit(int i, float damage) {
    auto &u = a[i];
    int j = u.ride;
    if (j < 0) {
      u.hp -= damage;
      if (u.hp <= 0)
        kill(i);
      return;
    }
    if ((v[j].armor -= damage) > 0)
      return;
    for (int k = 0; k < 8; k++)
      if (a[k].ride == j) {
        if (v[j].kind == 0)
          kill(k);
        else
          order(k, 2);
      }
  }
  void step(float dt) {
    if (winner)
      return;
    elapsed += dt;
    for (int i = 0; i < 8; i++) {
      auto &u = a[i];
      if (u.dead) {
        u.dead -= dt;
        if (u.dead <= 0) {
          spawn(i);
          u.protection = 5;
        }
        continue;
      }
      u.protection = std::max(0.f, u.protection - dt);
      if (u.ride >= 0 && pilot(u.ride) != i) {
        u.p = a[pilot(u.ride)].p;
        u.goal = u.p;
        continue;
      }
      if (i >= 4 && elapsed > 12) {
        if (carrier == i)
          order(i, 0, base[1]);
        else if (carrier == -1)
          order(i, 0, usb);
        else if (carrier >= 0 && carrier < 4)
          order(i, 0, a[carrier].p);
        else if (!u.scan &&
                 (u.p.dist(u.goal) < 1 || u.p.dist(u.lastSearch) > 205)) {
          if (u.moved) {
            u.lastSearch = u.p;
            order(i, 1);
            u.moved = false;
          } else {
            order(i, 0, place());
            u.moved = true;
          }
        }
      }
      if (u.scan > 0) {
        u.scan = std::max(0.f, u.scan - dt);
        if (!u.scan)
          sweep(i);
      } else {
        if (u.board >= 0)
          u.goal = v[u.board].p;
        float d = u.p.dist(u.goal);
        if (d > 0) {
          float speed = kind(i) == 0   ? 160
                        : kind(i) == 1 ? 51
                        : kind(i) == 2 ? 106
                                       : (u.perks & 2 ? 46 : 26);
          float f = std::min(1.f, speed * dt / d);
          u.angle = std::atan2(u.goal.x - u.p.x, u.p.y - u.goal.y);
          u.p.x += (u.goal.x - u.p.x) * f;
          u.p.y += (u.goal.y - u.p.y) * f;
          if (u.ride >= 0)
            v[u.ride].p = u.p;
        }
        if (u.board >= 0 && u.p.dist(u.goal) < 8) {
          int j = u.board;
          u.board = -1;
          if (v[j].armor > 0 && (pilot(j) < 0 || v[j].kind == 0)) {
            int oldPilot = pilot(j);
            u.p = u.goal = v[j].p;
            if (oldPilot > i) {
              u.goal = a[oldPilot].goal;
              u.scan = a[oldPilot].scan;
              a[oldPilot].scan = 0;
            }
            u.ride = j;
          } else if (i < 4)
            report(19, i);
        }
      }
    }
    for (int i = 0; i < 8; i++) {
      auto &u = a[i];
      if (u.dead)
        continue;
      if (i < 4) {
        int r = int(vision(i) / 10);
        for (int y = std::max(0, int(u.p.y / 10) - r);
             y < std::min(180, int(u.p.y / 10) + r + 1); y++)
          for (int x = std::max(0, int(u.p.x / 10) - r);
               x < std::min(180, int(u.p.x / 10) + r + 1); x++)
            if (!cells[y][x] &&
                u.p.dist({10 * x + 5.f, 10 * y + 5.f}) <= vision(i))
              cells[y][x] = 1;
      }
      if (carrier == -1 && u.p.dist(usb) < 23) {
        carrier = i;
        report(20, i);
      }
      if (carrier == i && u.p.dist(base[i / 4]) < 62) {
        winner = 1 + i / 4;
        return;
      }
      u.cool = std::max(0.f, u.cool - dt);
      if (u.cool > 0)
        continue;
      bool missile = u.perks & 8;
      float range = missile ? 300 : kind(i) == 1 ? 190 : 107;
      int t = -1;
      for (int k = i < 4 ? 4 : 0; k < (i < 4 ? 8 : 4); k++) {
        float d = u.p.dist(a[k].p);
        if (!a[k].dead && !a[k].protection && d < range && d <= vision(i)) {
          range = d;
          t = k;
        }
      }
      if (t >= 0) {
        u.target = t;
        u.cool = 1.4f;
        hit(t, missile ? 62 : kind(i) == 1 ? 37 : 14);
      }
    }
  }
};
} // namespace recon
