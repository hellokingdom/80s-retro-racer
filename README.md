# OUTRUN '86 — 80s Pseudo-3D Arcade Racer Skeleton

A lightweight, zero-runtime-dependency browser game skeleton inspired by 1980s Sega Super Scaler arcade racers (*OutRun*, *Pole Position*, *Hang-On*).

## Tech Stack

- **HTML5 Canvas 2D** at a crisp internal `480×270` resolution scaled up with `image-rendering: pixelated`
- **TypeScript + Vite** for strict typing, ES modules, and instant HMR
- **Sprite-Sliced Pseudo-3D Road Rendering**: horizontal 1px slices of a road texture sprite (`roadLight` / `roadDark`) are offset in X for curves and projected in Y for hills so the road undulates smoothly up/down and side-to-side
- **Parallax Background & Hill-Clipped Sprites**: multi-layer sky/mountains/hills plus perspective-scaled roadside sprites clipped behind hill crests

## Quick Start

```bash
npm install
npm run dev
```

Open the local Vite URL in your browser. The demo starts in **Autopilot** mode so you can immediately watch the undulating road and sprites; press any driving key (`↑`/`↓`/`←`/`→` or `WASD`) to take control, `P` to toggle Autopilot, `C` to toggle CRT scanlines, and `R` to switch between high (960×540) and low (480×270) resolution.

## Project Structure

```text
src/
├── main.ts                # Bootstrap, fixed-timestep (60 Hz) loop, driving physics
├── style.css              # CRT arcade bezel, scanlines, pixelated canvas scaling
├── types.ts               # Shared TypeScript interfaces
├── assets/
│   └── sprites.ts         # Procedural retro sprite generator (swap with PNGs later)
└── engine/
    ├── constants.ts       # Resolution, camera FOV/depth, road & physics tuning
    ├── input.ts           # Keyboard input controller
    ├── projection.ts      # World -> Camera -> Screen pseudo-3D projection math
    ├── track.ts           # Undulating track builder (hills, curves, roadside props)
    └── renderer.ts        # Parallax layers, sprite-sliced road, clipped sprites, HUD
```

## Suggested Next Steps

1. **Swap procedural sprites for pixel art** — replace canvases in `src/assets/sprites.ts` with PNG sprite sheets exported from Aseprite/Piskel.
2. **Add Web Audio API synth sound** — engine pitch modulated by speed/RPM, tire screech on tight turns, and synthwave BGM.
3. **Add traffic cars & collisions** — store AI cars on segments (`seg.cars`), render them in the back-to-front sprite pass, and check lateral overlap.
4. **Add checkpoints, timer & branching stages** — classic OutRun fork-in-the-road palette swaps.

## Course

The course is fixed and written out by hand in `src/engine/course.ts`. Edit that file to change the layout.

- Each run starts on the grid with a 3-second countdown under the START banner. The full course map is shown during the countdown.
- The shared road runs to THE FORK. Steer onto the left road for the forest route or the right road for the beach route.
- Each branch ends at a FINISH banner. Your time is shown, then press `Enter` to race again.
- A minimap in the top-right corner shows where you are. Press `M` to toggle the full course map.
- Autopilot takes the forest on one run and the beach on the next.
