#!/bin/sh
# Build the C++ core to WebAssembly (requires Emscripten, https://emscripten.org).
# The Unity WebGL build uses this module via the C# bridge in unity/Assets/Scripts/GameBridge.cs
# for the pure simulation; rendering stays in Unity (URP). Native plugin build:
#   cmake -B build-native && cmake --build build-native && ctest --test-dir build-native
set -eu
cd "$(dirname "$0")"
emcc -O2 -std=c++17 --no-entry -s EXPORTED_FUNCTIONS='["_light_demo_json"]' \
  -s MODULARIZE=1 -s EXPORT_NAME=LightCore -o ../web/light-core.js wasm_entry.cpp game.hpp 2>/dev/null || \
emcc -O2 -std=c++17 -s MODULARIZE=1 -s EXPORT_NAME=LightCore -o ../web/light-core.js wasm_entry.cpp
echo "built ../web/light-core.js"
