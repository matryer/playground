#include "../Source/Scan2/Mission.h"
#include <emscripten.h>
static recon::Mission g;
extern "C" {
EMSCRIPTEN_KEEPALIVE void start(unsigned seed) { g.reset(seed); }
EMSCRIPTEN_KEEPALIVE void tick(float dt) { g.step(dt); }
EMSCRIPTEN_KEEPALIVE void command(int i, int c, float x, float y, int j) {
  g.order(i, c, {x, y}, j);
}
EMSCRIPTEN_KEEPALIVE unsigned char *grid() { return &g.cells[0][0]; }
EMSCRIPTEN_KEEPALIVE float *snapshot() {
  static float data[512];
  float *p = data;
  auto push = [&](std::initializer_list<float> row) {
    for (auto x : row)
      *p++ = x;
  };
  push({g.elapsed, float(g.winner), float(g.carrier),
        g.carrier == -1 ? g.usb.x : 0, g.carrier == -1 ? g.usb.y : 0,
        float(g.serial), float(g.notice), float(g.recipient)});
  for (int i = 0; i < 8; i++) {
    auto &a = g.a[i];
    push({a.p.x, a.p.y, a.goal.x, a.goal.y, a.hp, a.dead, a.scan, a.cool,
          a.angle, float(a.ride), float(a.board), float(a.perks),
          float(a.target), g.vision(i), g.radius(i),
          float(i < 4 || g.visible(a.p))});
  }
  for (int j = 0; j < 12; j++) {
    auto &v = g.v[j];
    push({v.p.x, v.p.y, float(v.kind), v.armor, float(g.pilot(j)),
          float(g.visible(v.p))});
  }
  return data;
}
}
