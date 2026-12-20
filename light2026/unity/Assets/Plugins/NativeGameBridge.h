// Unity native plugin (standalone builds only). Wraps game-core/game.hpp.
// WebGL builds do NOT use this — the server is authoritative and the client
// is render-only, so a native plugin would add weight for zero gameplay gain.
// Build for standalone: cmake -B build -S ../.. -D... (see unity/README.md)
#pragma once
#ifdef __cplusplus
extern "C" {
#endif
// Returns JSON describing a fresh demo world (used for offline practice mode).
const char* light_demo_json();
#ifdef __cplusplus
}
#endif
