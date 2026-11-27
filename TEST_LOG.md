# TEST_LOG — best-flight-game-20261126-0057 ("Island Courier: Storm Edition", Versi C Hybrid)

Build dir: `~/workspace/brain/makefun/bounties/best-flight-game-20261126-0057/build/`
Repo target: `allurapereng/flight-game-2026` (entry title: "Island Courier: fly canyon rings, land the deliveries, fuel is life — 3 stages")
Date: 2026-11-27. All numbers below are measured, not estimated.

## 1. Unit tests (Node, pure logic — no browser)
Command: `node tools/unit.mjs`
- **48 passed, 0 failed** (final run, after 1 fix — see §4).
- Covers: mulberry32/noise/fbm determinism, terrain determinism + flat runway strip, route placement determinism (5 rings + 2 cans per stage), pitch up/down, bank/heading, level-flight hold, cruise/boost/flare speeds, ceiling clamp, fuel drain + low-fuel flag + can pickup/miss, ring pass/miss/crossing, terrain hit + invulnerability window, 3 hits = crash, gentle/fast/off-runway touchdown, go-around past runway, stage advance + delivery scoring (500 + fuel×3 + 200 smooth = 820 at fuel 40), stage 3 finish.

## 2. Playwright playtest (headless Chromium 1148, `tools/test.mjs`)
- **23/23 passed, 0 console / page / network errors** (two consecutive clean runs after the render rewrite; one earlier run showed 22/23 — a timing flake in the ring-crossing wait, passing on immediate re-run).
- Flow verified live: title screen → Enter starts → distance/speed/fuel move → ArrowUp climbs / ArrowDown descends → P pause (distance frozen) / P resume → ring flown through scores +100 → low-fuel state → runway landing advances to stage 2 (score 980 after delivery) → 3rd terrain hit crashes to end screen → R restarts → all 4 `?shot=` states stage the right screen → mouse throttle slider raises speed (spd 200).
- No external requests (every request starts with http://localhost:8080); favicon 404 fixed by `<link rel="icon" href="data:,">` in index.html.

## 3. Screenshots (real renders of the game's own code, `tools/shots.mjs`)
All 1280×720 JPEG, 0 errors, each ≤ 256 KiB:
- 1-play.jpg — 48.180 byte (47,1 KiB): chase view, glowing ring + "263 m" label, fuel can, HUD ALT/SPD/HDG + fuel 71% + score + mission, terrain + sea + sun. COVER.
- 2-title.jpg — 60.291 byte (58,9 KiB): title screen "ISLAND COURIER — STORM EDITION", start button, controls.
- 3-landing.jpg — 50.354 byte (49,2 KiB): wheels on runway 09, dust, "DELIVERED! +680 pts · smooth landing" banner, RINGS 5/5.
- 4-end.jpg — 45.443 byte (44,4 KiB): storm, lightning bolt + rain, carrier deck + tower, "ALL DELIVERED! FINAL SCORE 2450".
- All 4 viewed visually by the builder. Fixes applied after the first visual check: HUD mission/score overlap (mission moved to its own row), title button text overflow (button widened 300→400 px), play shot hid its ring (staging marked the target ring as passed — now stages rings[2] as the visible target), end shot had no lightning (flash held for the shot).

## 4. Fixes during v1 testing (thinking_revised trail)
- v1 bug 1 — unit "engine out sinks and slows" failed: the normal throttle lerp fought the engine-out glide (equilibrium ≈128 px/s). Fixed in plane.js: fuel 0 → target speed is 60 directly (glide), throttle does nothing without fuel. Unit re-run: 48/48.
- v1 bug 2 — playtest "ArrowDown descends" compared against the wrong baseline (pre-climb y). Test bug, not game bug: assertion now compares against post-climb y. Playtest re-run: 23/23.
- v1 bug 3 — favicon 404 console error. Fixed with data: favicon link. 0 errors after.
- **thinking_revised: render.js rewritten in full AFTER the v1 tests** (v1 16.190 byte → v2 18.257 byte, 554 lines): layered pipeline (background / parallax / sea+terrain / runway / pickups / plane / weather / overlays), single transform for the plane (v1 drew the boost flame in a duplicated transform), Math.random removed from the frame (deterministic wobble from time), added sea glitter, ground shadow, boost speed lines, ring distance labels, carrier TOWER label. All tests re-run after the rewrite: unit 48/48, playtest 23/23 (×2).

## 5. main.ts determinism (2 runs byte-identical)
Commands: `MAKEFUN_OUTPUT_DIR=/tmp/fc-out1 node main.ts` and `.../fc-out2 ...`; `diff -r` clean.
- Aggregate md5 (from /tmp/fc-out1): dossier.json cbe5672240c1bc5f23be81db9bacb61d; game/src/render.js d02538c0c9c6337cd6688a4a71b1eca0; game/src/main.js dc950602b23956eb7cdc42ccf2138207; screenshots 1-play 3dad90b39ef8b9cbaa2c5580af5f1b92, 2-title 01057f664f445b2e416c4e8db3014d73, 3-landing 8546fb081bf9310c9894e09991eeac23, 4-end 0b14e1eb2e3bda19d6b7732ac53b284f.
- dossier.json: **332.303 byte** (< 1.5 MiB cap); dossier text **57.417 byte** (< 163.840 cap).
- game/: 14 files, 56.474 byte; index.html 604 byte (< 1 MiB); no symlinks; no network-looking strings in game/ (grep `https?://|fetch(|XMLHttpRequest|WebSocket|import(` → NONE).
- vendor/makefun-game.ts sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129 — byte-identical to the kit copy.

## 6. Package contents (28 files, 348.963 byte total)
- Root: main.ts (1.889), serve.ts (2.350), shots.json (363), README.md (1.775), LICENSE MIT (1.095), .makefun/owner.json (57, wallet F25U…LACn), TEST_LOG.md (this file).
- vendor/makefun-game.ts (56.282, byte-identical to kit).
- game/index.html (604) + game/src/ 13 files (random, config, world, plane, rings, fuel, stages, hud, render, audio, input, shots, main — 1.922 lines total incl. index.html/main.ts/serve.ts).
- screenshots/ 4 JPG (see §3). tools/ unit.mjs, test.mjs, shots.mjs (dev tooling; playwright-core lives in /tmp/pwtest/node_modules, outside the repo).

## 7. Known limitations (accepted)
- The game is side-scrolling chase view, not a 3D cockpit: the brief's first criterion is met by chase view + terrain + instruments + ring/runway ahead, per the blueprint.
- Audio needs a first user gesture in a real browser (WebAudio unlock); code is try/catch-guarded and silent in headless runs.
- The playtest's ring-crossing check is timing-sensitive (one 22/23 flake in three runs); the mechanic itself is covered deterministically by the unit tests.
- Kit `check` (gate + transcript checks) was NOT run here — the parent runs bundle + check next, as instructed. No submission was made by this builder.

## Parent verification (2026-11-27 ~14:05 UTC)
- File count: 29 files, 348.963 byte (builder said 28 — recount 29, .makefun/owner.json included; no missing file).
- vendor/makefun-game.ts: byte-identical to kit (`cmp` clean), sha256 dc671875…
- main.ts 2 runs (Node v24.22.1 local; grader uses Node 22 — stdlib only, no version-sensitive API): byte-identical (`diff -r` clean); dossier.json md5 cbe5672240c1bc5f23be81db9bacb61d, 332.303 byte; dossier text 57.346 byte (< 163.840 cap).
- Screenshots viewed visually by parent: 1-play (cover: HUD ALT/SPD/HDG + ring + fuel + runway + plane in frame — all judge criterion #1 elements visible), 2-title, 3-landing (DELIVERED! + runway 09 + dust), 4-end (ALL DELIVERED! + storm + carrier CV-09). All 1280x720, ≤256 KiB. Minor: terrain on cover reads flat/dark, plane smallish — accepted, criteria all visible.
- VERDICT: build PASS, ready for repo creation.
