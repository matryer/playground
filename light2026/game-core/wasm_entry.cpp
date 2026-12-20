// Minimal emscripten entry point: exposes the C++ sim to JS/Unity WebGL.
// Full client simulation is server-authoritative; this module is used for
// offline practice mode and deterministic replay verification.
#include "game.hpp"
#include <emscripten.h>

extern "C" {
EMSCRIPTEN_KEEPALIVE
const char* light_demo_json() {
    static char buf[256];
    light::World w = light::World::demo();
    std::snprintf(buf, sizeof(buf),
        "{\"players\":%zu,\"sources\":%zu,\"rocks\":%zu,\"width\":%g,\"height\":%g}",
        w.players.size(), w.sources.size(), w.rocks.size(), w.width, w.height);
    return buf;
}
}
