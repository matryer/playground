# SCAN 2 · Operation Dead Drop

[Play on Kitt](https://kitt.snowshoe-shiner.ts.net:8472/) with Tailscale connected.

Lead four operators against a four-person AI squad. Each match randomizes a buried USB. Your first order starts the clock. Scan to expose the drive, move onto it and return to the central base. Both squads can see the beacon once discovered. A dead carrier drops the drive.

## Controls

Select a portrait or a unit, then click or tap the map. Use **ALL** to move in formation or board the helicopter together. Drag to pan, pinch or scroll to zoom, and tap the minimap to jump. Tap a portrait to follow that operator. The question mark opens the field guide.

Vision reveals terrain. Green areas show permanent scan history. A ground scan takes 1.6 seconds. A helicopter needs five uninterrupted seconds. Moving cancels a scan. Underground caches grant scanner range, speed, vision or automatic missiles to the finder. Operators fire automatically. Tanks and buggies absorb damage before ejecting their driver. A helicopter crash kills everyone aboard. Replacements arrive after five minutes of game time with five seconds of protection.

## Build

The Unreal Engine 5.9 project and web release share [the C++ simulation](Source/Scan2/Mission.h). Terrain is a photographic overhead backdrop. Movement is direct across all terrain, including scenery.

- On Linux set UE to the Engine directory, run `./build-editor`, then run `"$UE/Binaries/Linux/UnrealEditor" "$PWD/Scan2.uproject" -game`. The native HUD shows the whole field. Use 1–4 to select, click to move or board, Space to scan, E to exit and R to restart.
- With Emscripten on PATH run `./build-web`. Serve the checked-in Web directory over HTTP with the application/wasm MIME type. The browser uses a Canvas renderer and touch UI with the shared rules compiled to WebAssembly. No Unreal runtime download is needed.
- Run `c++ -std=c++20 -O2 Tests/Mission.cpp -o /tmp/scan2-test && /tmp/scan2-test`.

Terrain, operator portraits and sprites were generated for this game.
