# OUTRUN '86 — 80s Pseudo-3D Arcade Racer Skeleton

A lightweight, zero-runtime-dependency browser game skeleton inspired by 1980s Sega Super Scaler arcade racers (*OutRun*, *Pole Position*, *Hang-On*).

## Tech Stack

- **HTML5 Canvas 2D** at a crisp internal `480×270` resolution scaled up with `image-rendering: pixelated`
- **TypeScript + Vite** for strict typing, ES modules, and instant HMR
- **Sprite-Sliced Pseudo-3D Road Rendering**: horizontal 1px slices of a road texture sprite (`roadLight` / `roadDark`) are offset in X for curves and projected in Y for hills so the road undulates smoothly up/down and side-to-side
- **Sweeping Landscapes**: land rises beside the road and runs along with it (`src/engine/sideTerrain.ts`): fells, dunes, red-rock canyons, snowfields, blossom, autumn and pine forests, vineyards, stacked Amalfi villages, lava cliffs and city streets lit up at night. The `LAND` table there says which zone gets what; the seamless textures are in `src/assets/sides`
- **Living Sea**: shallows deepening to blue, rolling swell, breakers and surf washing up wet sand, out to the horizon (`src/engine/sea.ts`)
- **Parallax Background & Hill-Clipped Sprites**: multi-layer sky/mountains/hills plus perspective-scaled roadside sprites clipped behind hill crests

## Quick Start

```bash
npm install
npm run dev
```

Open the local Vite URL in your browser. The demo starts in **Autopilot** mode so you can immediately watch the undulating road and sprites; press any driving key (`↑`/`↓`/`←`/`→` or `WASD`) to take control, `Y` (keyboard or controller) to pause and carry on, `P` to toggle Autopilot, `C` to toggle the CRT monitor effect (curved glass, scanlines, phosphor stripes and glow), `L` to toggle bloom (bright lights glow into their surroundings), and `R` to switch between high (960×540) and low (480×270) resolution.

## Install as an app (PWA)

The production build (`npm run build`) is an installable app. It needs to be served over HTTPS (or from `localhost`); a plain `http://` LAN address can't install it.

- **Android / desktop Chrome or Edge:** use *Install app* in the browser menu (or the install icon in the address bar). It opens full screen.
- **iPhone / iPad:** in Safari, *Share → Add to Home Screen*. It opens without Safari's bars (iOS doesn't allow true full screen for web apps).

The build writes `dist/sw.js` (from `pwa/serviceWorker.js`, by `pwa/vitePlugin.ts`), which caches every file the game needs, so it starts fast and plays offline. Spotify and other online services still need the network.

**Updates:** deploy a new build as usual. The installed app checks for one when it opens, when it comes back to the front, and every 10 minutes; it downloads in the background and a **NEW VERSION READY — RELOAD** banner appears. Tap RELOAD (or reach it with the controller cursor) to switch to it. LATER hides it until the next check. Make sure your host doesn't cache `sw.js` for long (`Cache-Control: no-cache` on that file is ideal); the app also asks the browser to bypass its HTTP cache for it.

Icons are in `public/icons/`, and the manifest is `public/manifest.webmanifest`.

## Project Structure

```text
src/
├── main.ts                # Bootstrap, fixed-timestep (60 Hz) loop, driving physics
├── style.css              # CRT arcade bezel, pixelated canvas scaling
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

- Each run starts on the grid with a 3-second countdown under the START banner.
- The sky follows the race: full day for the first quarter, sunset around 60% of the way, and night with the moon and stars by the finish line.
- **Arcade course gateways:** each of the eight arcade courses opens with its own gateway over the road: a neon Ocean Drive arch, a breaking wave, twin bell towers, a timber trestle, a jackal gate, a stone viaduct, a red rock arch and a giant jukebox.
- **OutRun-style branching:** The road forks three times, so there are eight finishes.
  - The shared road runs through Ocean Drive, Palm Canopy, Neon Causeway, Sunset Promenade and Midtown Strip to the first fork: **FOREST** or **BEACH**.
  - The forest road passes Blossom Hills and Cypress Ridge to the **FOREST FORK**: **ANCIENT RUINS** or **DEEP FOREST**.
  - The ruins end at the **RUINS FORK**: **LOST TEMPLE** or **DESERT HIGHWAY** (saguaros, Joshua trees and red-rock mesas).
  - Past the ruins, the **LOST TEMPLE** route runs through the **Valley of Kings**: an avenue of painted papyrus columns, Anubis shrines, pharaoh colossi and obelisks, the sphinx, temple gateways, and pyramids with gilded capstones on the skyline.
  - Past the Deep Forest, the **MISTY HOLLOW** route runs through the Lake District: **Patterdale** (Ullswater on the left behind a dry-stone wall, fields behind walls and post and rail fences, oaks and birches, Herdwick sheep, bracken, waterfalls off the fellside) and up **Kirkstone Pass** (walls on both kerbs, crags close to the road, waterfalls down the gullies, the Kirkstone Pass Inn near the top, and the fells all round), with villages of slate and whitewashed cottages on the way.
  - The beach road passes Miami Beach (open sand, umbrellas, lifeguard towers, sailboats) and the Boardwalk to the **COAST FORK**: **NEON CITY** or **COAST HIGHWAY**.
  - The Coast Highway runs right along the sea to the **SHORE FORK**: **AUTUMN ROADS** (inland through the autumn trees) or **SURF COAST** (beach huts, tiki bars, surfboards, volleyball nets, a lighthouse).
  - At each fork, steer onto the left or right road. The fork itself is open ground with the odd landmark hinting at where each road goes, and the new area grows in gradually over the first few seconds after it. A line of notes leads into each road (double notes and a vinyl on the hard one). Crash barrels under flashing chevrons and both roads' name boards mark the point of no return: past them your road is chosen, and hitting them is a crash. Each road then sweeps away to its own side, so you can drift into it.
- Each of the eight routes ends at a FINISH banner. Your time is shown, then press `Enter` to race again.
- Under the results, a line of small print says how smoothly the race ran on your device: the average frame rate, the slowest 1% of frames, the zone that ran worst and the screen size. Time spent paused or in another app doesn't count.
- Course maps are hidden for now.
- Autopilot works through all eight finishes in turn.
- **Music pickups and boost tiers:** now and then a straight row of 8 to 10 notes floats down one lane of the road. A gold note is worth 3 groove, a cyan double note 6, and a vinyl record 15. Some rows end in a vinyl. Each pickup also scores 10 points per groove, times your tier's multiplier.
  - Rows only appear on straight road at least 25 segments from any corner, away from the start and finish lines, with a long gap between them. The standard course has about 8 rows per run.
  - Collect 100 groove to reach SUPER x2, 50 more for ULTRA x3, and 50 more for HYPER x5. You start in GROOVE x1.
  - In SUPER and ULTRA each pickup you miss costs 2 groove. If the meter goes below empty, you drop back a tier with the meter half full. Missed pickups stay on the road.
  - HYPER mode stays on until the end of the run.
  - Passing traffic closely without touching it is a CLOSE CALL: groove and extra boost time, more for each one in a row.
- **Traffic:** vehicles come in patterns (single cars, gates, slaloms, overtakes, truck convoys, police) with a breather after each, and there's always a way through. UK rules apply: slow vehicles keep left, and overtaking is on the right, with indicators first. Patterns get tighter and harder towards the finish and on harder courses. They're listed in `src/engine/traffic.ts`.

## Spotify now playing

Shows a pixel-art version of the song playing on your Spotify account (on any device), with title, artist and progress.

1. Create an app at https://developer.spotify.com/dashboard. Select **Web API**, and add the redirect URI `http://127.0.0.1:5173/`. Spotify no longer accepts `localhost`.
2. Copy `.env.example` to `.env.local` and set `VITE_SPOTIFY_CLIENT_ID` to the app's Client ID. `.env.local` is git-ignored.
3. Restart `npm run dev`, open **http://127.0.0.1:5173/**, and press `N` to sign in.

- `N` connects, then shows or hides the card. `Shift+N` disconnects.
- If you signed in before music select was added, press `N` once more to grant the new permissions: start playback, and read your top tracks and playlists.

### Music select

When Spotify is connected, each race starts with a SELECT MUSIC screen.

- `◀ ▶` browses songs. Each song shows its pixel cover and BPM.
- `▲ ▼` switches between your top tracks and your playlists. Only playlists you own or collaborate on are listed, because Spotify doesn't return the songs of other playlists.
- `Enter` plays the song on your Spotify app, builds a course for it, and starts the countdown. A Spotify app must be open on one of your devices, and playback needs Premium.
- `Backspace` races without changing the music.
- After the finish, `Enter` comes back here.
- Sign-in uses the Authorization Code flow with PKCE, so there's no client secret. Tokens are stored only in this browser's localStorage.
- Spotify requires the app owner to have Premium for apps in development mode, and up to 5 allow-listed users can use the app.

## Beat sync

The visuals pulse on the music's beat. Super points mode turns the effects up and adds a sky flash on the first beat of every bar.

Collecting notes lights up neon beat lines on the road, and each one reaches your car exactly on its beat. A note buys 2 beats of lines, a double note 3 and a vinyl 8, up to 16. The lines brighten as you collect more and fade out when you stop. **Let go of a drift as a line reaches you**, or on the beat by ear when there are no lines, for the fastest boost:

| Release | Timing | Boost top speed |
| --- | --- | --- |
| PERFECT | within 50 ms | 1.28x |
| GOOD | within 100 ms | 1.20x |
| EARLY / LATE | any other time | 1.12x |

PERFECTs in a row make the boost last longer. Drifts charge in beats: about 1, 2 and 4 beats through a bend reach the three boost levels, and straights charge at about an eighth of that. If you're using Bluetooth headphones, set **AUDIO LAG** in Options so the lines match what you hear. It applies when the beat is lined up from the song; the mic and taps already include the delay.

- **Tempo:** When Spotify is connected, each song's BPM is looked up from [ReccoBeats](https://reccobeats.com) by its Spotify ID. Results are cached in localStorage. Spotify's own beat data is no longer available to new apps.
- **Alignment:** Press `B` to let the mic hear the music. Its beats line the clock up, and the HUD shows `♪ 128 LOCK` once locked. The clock then keeps time through quiet parts.
- **Headphones:** Tap `T` on the beat a few times to line it up by hand. `Shift+T` resets the beat clock.
- **No mic or taps:** The clock lines up with the song's start as reported by Spotify. That's roughly right, within about a tenth of a second, and shows as `SONG`.
- **No Spotify:** The mic, or 3 or more taps, can also set the tempo.

## Song courses

Picking a song builds a course for it (`src/engine/courseGen.ts`):

- **Length:** It's as long as the song, at the autopilot's average pace of about 108 segments a second. The select screen shows the length, for example `171 BPM · 3:20 · 13.8 KM COURSE`.
- **Unique per song:** The layout is seeded from the song's Spotify ID, so the same song always gives the same course.
- **Shaped by the music:**
  - Every section is a whole number of bars long, and each area lasts an 8-bar phrase.
  - Energy makes bends turn further and sharper, and hills bigger. Calm songs get gentle sweepers and more straights.
  - Danceable songs bend every bar or two.
  - Mood (valence) picks the shared road's areas: sunny seafront for happy songs, neon and city for darker ones.
  - The road always snakes forward, never pointing more than 60° off straight ahead.
- **Start screen:** after picking a song (or the built-in track) the pixel-art COURSE MAP comes up in an arcade frame like the other menu screens, with the song and its par, lights racing out along every route, and a flashing `PRESS A OR ENTER TO START` (`TAP TO START` on touch). The song and the countdown start when you press it, so none of the song is lost to the map. `B` / `Esc` goes back to the music list.
- **PAR is the song:** Before the race, a par driver (the autopilot on its own, with no traffic) drives every path with the game's physics, and each finish line goes where it is when the song ends. A run as good as the par driver crosses the line on the last note. Faster and you finish early while the song plays on over the results; slower and the clock turns red for **OVERTIME** (the built-in track loops, Spotify carries on into your queue).
  - Beside the clock, `GOLD` shows the time to beat for a gold medal and how far ahead (green, `-`) or behind (red, `+`) that pace you are, with a split as you pass each checkpoint.
  - The results card shows your time against gold's and a medal: gold for 9% under par (6% on the novice course, 5% on OutRun), silver for par or better, bronze within 15% over. The par driver never boosts on the beat, so gold takes well-timed boosts. Every second under par is worth 1,000 points, times your score multiplier.
  - **Forks:** the left road is the easy one (gentler bends, fewer hairpins, lighter traffic) and the right road the hard one (more and sharper hairpins, heavier traffic, more music pickups). Both have the same par. As you approach, signs name both roads (`EASY` on the left, `HARD` on the right) and light up the one you're heading for.
- **Built-in soundtrack:** racing without Spotify builds Pacific Mile its own course the same way, with par from its length. The hand-made course in `course.ts` gets a par from the par driver's time if it's raced.
- **No song:** `Backspace` on the select screen, or racing without Spotify, uses the hand-made course in `course.ts`.

## Android app

The game can be built as an Android app with [Capacitor](https://capacitorjs.com). It's the same game, full screen and landscape, with the built-in soundtrack only: Spotify's developer rules don't allow games, so Spotify is left out of the app and stays a web extra. Touch controls start on and hide when a controller connects. Leaving the app pauses the race, and the back button pauses, then goes back to the menu.

- `pnpm app:sync` builds the game into `android/`.
- `pnpm app:run` does that, then installs it on a connected phone (with USB debugging on) or an emulator.
- `pnpm app:dev` serves the game to the app live from this computer: turn on **Load game from: Mac** in the app's options, and it restarts from there, then updates as you edit. It works over USB, or Wi-Fi on the same network. If the computer can't be found, the app plays its own copy. Debug builds only. They remember the computer's addresses from when they were built, so if Wi-Fi stops working, run `pnpm app:run` again. Saved times and options are separate for each.
- `pnpm app:open` opens the project in Android Studio.

It needs the Android SDK and JDK 21. `src/app.ts` holds what's different in the app, `.env.app` switches Spotify off, and `capacitor.config.ts` has the app's name and ID. The ID can't change after the first upload to a store.
