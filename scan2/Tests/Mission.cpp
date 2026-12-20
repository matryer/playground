#include "../Source/Scan2/Mission.h"
#include <cassert>
#include <cstdio>
using namespace recon;
int main() {
  Mission m;
  auto advance = [&](int tenths) {
    while (tenths--)
      m.step(.1f);
  };
  m.reset(1);
  auto first = m.usb;
  m.reset(2);
  assert(m.usb.dist(first) > 1);
  m.usb = {775, 835};
  advance(1);
  assert(m.visible(m.usb) && m.carrier == -2);
  m.order(0, 1);
  advance(17);
  assert(m.carrier == -1 && m.a[0].perks & 1);
  m.order(0, 0, m.usb);
  advance(40);
  assert(m.carrier == 0);
  m.order(0, 0, base[0]);
  advance(60);
  assert(m.winner == 1 && m.cells[86][86] == 2);
  m.reset(3);
  for (int i = 0; i < 4; i++)
    m.order(i, 0, {}, 0);
  advance(110);
  for (int i = 0; i < 4; i++)
    assert(m.a[i].ride == 0);
  m.usb = {1330, 805};
  m.order(2, 1);
  advance(49);
  assert(m.carrier == -2);
  m.order(1, 0, {1080, 805});
  advance(4);
  assert(m.carrier == -2);
  m.order(0, 1);
  advance(51);
  assert(m.carrier == -1);
  m.carrier = 2;
  m.hit(1, 100);
  assert(m.carrier == -1 && m.usb.dist(m.a[2].p) == 0);
  for (int i = 0; i < 4; i++)
    assert(m.a[i].dead == 300);
  m.carrier = -2;
  m.usb = {-500, -500};
  advance(2999);
  assert(m.a[0].dead > 0);
  advance(2);
  assert(!m.a[0].dead && m.a[0].hp == 100 && m.a[0].p.dist(base[0]) < 62);
  m.reset(4);
  m.order(0, 0, {}, 1);
  advance(90);
  assert(m.kind(0) == 1);
  m.hit(0, 180);
  assert(m.a[0].hp == 100);
  m.order(0, 2);
  assert(m.a[0].ride == -1);
  m.reset(5);
  m.usb = m.a[4].p;
  m.order(4, 1);
  advance(17);
  assert(m.winner == 2);
  m.reset(6);
  m.a[0].perks = 8;
  m.a[4].p = m.a[4].goal = {680, 865};
  advance(18);
  assert(m.a[4].dead > 0);
  puts("Mission tests passed");
}
