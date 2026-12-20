#include "game.hpp"
#include <cassert>
#include <cmath>
#include <iostream>
using namespace light;
static void near(double a, double b, double eps = 1e-6) { assert(std::abs(a - b) < eps); }
int main() {
    // 1. Mirror at 45deg reflects eastbound beam north.
    { World w; w.sources = {{0, RED, {0, 0}, 0.0, true, 10}};
      w.mirrors = {{0, RED, {5, 0}, 3.141592653589793 / 4, 0.6}};
      w.traceBeam(w.sources[0]);
      assert(w.beams.size() == 2);
      assert(w.beams[0].hitKind == 1);
      near(w.beams[1].to.x, 5.0); near(w.beams[1].to.y, 12.0); // north wall
    }
    // 2. Player touching a beam dies; beam off => survives.
    { World w; w.sources = {{0, RED, {0, 0}, 0.0, true, 10}};
      w.players = {{7, BLUE, {3, 0}, {}, 0.4, true, 0, 0, 5}};
      w.step(0.05, {}); assert(!w.players[0].alive);
      w.sources[0].on = false; w.players[0].alive = true; w.step(0.05, {}); assert(w.players[0].alive);
    }
    // 3. Rock melts under beam, then grants minerals on collection.
    { World w; w.sources = {{0, RED, {0, 0}, 0.0, true, 10}};
      w.rocks = {{0, {3, 0}, 1.0, 5.0, false, false}};
      w.players = {{0, RED, {3, 0}, {}, 0.4, true, 0, 0, 5}}; // overlapping rock: beam hits player first? move player after melt
      w.players[0].pos = {3, 5};
      for (int i = 0; i < 20 && !w.rocks[0].melted; ++i) w.step(0.05, {});
      assert(w.rocks[0].melted);
      w.sources[0].on = false; // spec: collect only once the laser is off
      w.players[0].pos = {3, 0}; w.step(0.05, {});
      assert(w.players[0].minerals == 3);
    }
    // 4. Shove: overlapping players separate, both stay alive.
    { World w; w.players = {{0, RED, {0, 0}, {}, 0.4, true, 0, 0, 5}, {1, BLUE, {0.3, 0}, {}, 0.4, true, 0, 0, 5}};
      w.step(0.016, {}); assert(w.players[0].alive && w.players[1].alive);
      assert((w.players[1].pos - w.players[0].pos).length() >= 0.8 - 1e-9);
    }
    // 5. Interaction requires proximity: far player cannot toggle laser.
    { World w; w.sources = {{0, RED, {0, 0}, 0.0, true, 10}};
      w.players = {{0, RED, {10, 10}, {}, 0.4, true, 0, 0, 5}};
      std::map<int, Input> in; in[0] = Input{{0, 0}, 1};
      w.step(0.016, in); assert(w.sources[0].on);
      w.players[0].pos = {1, 0}; w.step(0.016, in); assert(!w.sources[0].on);
    }
    // 6. Beam damages enemy base -> win; build mirror costs 3 minerals.
    { World w; w.bases = {{0, RED, {-17, 0}, 1.2, 200}, {1, BLUE, {17, 0}, 1.2, 10}};
      w.sources = {{0, RED, {0, 0}, 0.0, true, 10}};
      for (int i = 0; i < 30 && w.winner < 0; ++i) w.step(0.05, {});
      assert(w.winner == (int)RED);
      World w2; w2.players = {{0, RED, {0, 0}, {}, 0.4, true, 0, 3, 5}};
      std::map<int, Input> in; in[0] = Input{{0, 0}, 2}; w2.step(0.016, in);
      assert(w2.mirrors.size() == 1 && w2.players[0].minerals == 0);
    }
    std::cout << "all game-core tests passed\n";
}
