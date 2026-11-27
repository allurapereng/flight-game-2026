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

## 8. v2 polish + 16-bit upgrade (2026-11-27, replacement builder after user go-ahead "ok")
Context: v1 scored (stage scored, intake 26/0/3) but no judge score visible; parent-verified v1 weaknesses were flat/dark cover terrain and a smallish plane. The first v2 builder stopped on a system execution-risk flag on a plain `ls`/`cat`/`head` without changing anything; the user approved ("ok" 2026-11-27 10:27 CST) and this builder re-did the work. User direction: visuals up from 8-bit to 16-bit — sharper, more detailed.

- Scope: ONLY `game/src/render.js` + `game/src/hud.js` changed (git status confirms: those 2 files + the 4 screenshots). config.js, plane.js, world.js, rings.js, fuel.js, stages.js, main.js, shots.js, index.html, serve.ts, main.ts, vendor/makefun-game.ts, shots.json, entry title, repo name, and all mechanics UNCHANGED.
- A. Plane: `ctx.scale(1.4, 1.4)` after translate → ~112 px wide in frame; gear compensation `translate(0, -17/1.4)` when gear down/landed (wheel bottom 22 local × 1.4 = 30.8 px below centre; physics centre at ground−14; 17 screen px lift) — verified visually: wheels touch the runway in 3-landing.jpg, not sunk. Ground shadow 46×7 → 64×10. 16-bit detail: fuselage outline (rgba(43,47,56,0.6), 1.5 px) + 2 panel seams (#C9C4AC, 1 px); radial glow halo (~10 px local, alpha follows blink) on all 3 nav lights; 3 fading exhaust puffs behind the tail on boost (deterministic from wobble).
- B. Sky: sunset gradient 3 → 5 stops (#F7B733 → #F2A541 → #E76F51 → #8E4A6B → #2D4059; literals in render.js, config.js untouched). Sun radius 42 → 52, halo 200 → 240 + second wider dimmer halo. Clouds shaded: base ellipse + smaller brighter top ellipse (storm clouds: dark mauve/blue-grey pair).
- C. Sea: lite #457B9D → #4E8AB0 (literal in render.js); bright horizon line at SEA_Y; ~24 deterministic wave strokes (alpha 0.10–0.25). SEA_DEEP unchanged.
- D. Terrain: near-ground gradient brighter (#5C8266 → #46684F → #33523E) + mid-stop; crest stroke SAND 4 → 5 px + bright edge #F2E6B8 2 px on the same path. Island (stage 0): beach strip (SAND 10 px, alpha 0.35, +5 below crest) + deterministic palms from hash(distance) — trunk + 4 fronds, only on land above sea and outside the flat runway zone (checked via runwayFlatAt), max 6 on screen. Canyon (stage 1): 3 rock strata strokes parallel to crest at +18/+38/+62 (#B0703C / #8A5A30 / #6B4423, alpha 0.5, widths 6/8/10). Parallax warmed: far ridge rgba(160,110,90,0.55), mid ridge rgba(52,78,96,0.78). Carrier (stage 2): amber deck-edge lights every ~90 px, 3 lit tower windows, tie-down dot row; "09"/"CV-09" and TOWER label unchanged.
- E. Pickups: ring outer stroke 6 → 8 px, glow radius 1.5 → 1.8×, distance label 12 → 13 px bold (mechanical ring radius UNCHANGED). Fuel can 28×36 → 34×44, 'F' 16 → 20 px, halo 26 → 30, white highlight stripe.
- F. HUD (hud.js `panel()` only): flat rgba(37,43,56,0.88) → vertical gradient #2E3442 → #1E222E at the same alpha + 1 px top highlight rgba(255,255,255,0.12). Geometry, fonts, positions, and THROTTLE_SLIDER (x:1050, y:648, w:190, h:14) UNCHANGED — Playwright still clicks (1230, 655).
- Safety facts (verified by reading before editing): unit tests (48) do not import render.js/hud.js; Playwright (23) is state-based except one non-blank canvas check; physics (plane.js, PLANE_HALF=14) is separate from visuals.

## 9. v2 verification (2026-11-27 ~16:31 UTC)
- `node --input-type=module -e "import render.js + hud.js"` → import OK.
- Unit: **48/48, 0 failed** (`node tools/unit.mjs`).
- Playwright: **23/23, 0 console/page/network errors** (`node tools/test.mjs`).
- Screenshots (`node tools/shots.mjs`, all 1280×720, 0 errors, each ≤ 256 KiB): 1-play.jpg 53.285 byte (52,0 KiB), 2-title.jpg 61.647 byte (60,2 KiB), 3-landing.jpg 52.866 byte (51,6 KiB), 4-end.jpg 48.351 byte (47,2 KiB). All 4 viewed visually by this builder: cover shows the 16-bit jump (bigger plane with panel lines + nav glow, shaded clouds, brighter terrain + crest + beach + palms, bigger ring + can, HUD gradient); landing shows wheels ON the runway with DELIVERED! banner; end shows storm + lightning + carrier deck lights + lit tower windows + ALL DELIVERED! 2450. Minor staging artifacts (not regressions): fuel can half-clipped at the left edge in 3-landing.jpg; ring at "0 m" sits behind the title text in 2-title.jpg — both existed in the v1 staging too.
- main.ts determinism: 2 runs (`/tmp/fc2-out1`, `/tmp/fc2-out2`), `diff -r` CLEAN. dossier.json md5 **71a6177aad71e81ed84290f856dcdcee** (changed from v1 cbe56722… — expected, render/hud/screenshots changed), **354.966 byte** (< 1.5 MiB cap); dossier text **64.068 byte** (< 163.840 cap). render.js md5 5e90e5ca2412d7cbba1608a55801cd2a (719 lines, 24.598 byte); hud.js md5 9e36118f22658c932f5d3babd652551e (170 lines, 5.773 byte).
- vendor/makefun-game.ts sha256 **dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129** — byte-identical to kit, UNCHANGED.
- Screenshot md5s: 1-play 7358a0381367b7cec249027f31eacef4, 2-title f85e6c7a87f3d444cd59696e8bb35521, 3-landing fd2e4bff72349d74206173badf42b2e1, 4-end 41e8cac1b70ca836906fbce6b4085167.
- Kit `check` (gate + transcript checks) was NOT run here — the parent runs bundle + check next, as instructed. No submission was made by this builder.

## 10. v3 polish + 64-bit upgrade (2026-11-27, builder dfb05d60, on top of verified v2)
Context: user directive 2026-11-27 10:44 CST — games must be 64-bit graphics before submitting, richer than 16-bit (deeper colour depth, smooth gradients, layered detailed sprites, textured backgrounds, more parallax, richer particles), still procedural canvas 2D, no external assets, detail must help readability. Applies to flight-game (this build) and turkey-run. All submits held until the 64-bit games pass the 15-gate audit (parent decision 10:47 CST).

- Scope: ONLY `game/src/render.js` + `game/src/hud.js` changed (git status confirms: those 2 files + the 4 screenshots + this log). config.js, plane.js, world.js, rings.js, fuel.js, stages.js, main.js, shots.js, index.html, serve.ts, main.ts, vendor/makefun-game.ts, shots.json, entry title, repo name, and all mechanics UNCHANGED.
- A. Sky: sunset gradient 5 → 7 stops (#FBD35A → #F7B733 → #F2A541 → #E76F51 → #C65D7B → #8E4A6B → #2D4059); storm 3 → 5 stops. Sun disc now a radial gradient (hot core → soft rim) + third faintest halo. Warm haze band at the horizon. 4 high thin cloud streaks added. Clouds: 3 stacked ellipses each (dim base + mid body + bright top) + soft shadow underneath + hot rim on the sun side; 7 → 9 clouds.
- B. Parallax: third layer — distant island silhouettes (3 fixed world spots, 8% scroll, hazy purple-grey, sunlit rim on the peak). First pass drew them 70–130 px tall and they were invisible behind the ridges; fixed to 200–280 px so the peaks clear the mid ridge (verified visually: one peak visible on the cover at x≈755). Near ridge added (midHillY + 90, factor 0.45, rgba(38,58,74,0.85)) — stack now far → mid → near.
- C. Sea: gradient 2 → 4 stops (#5A97B8 → #4E8AB0 → #1D3557 → #12233C) + second faint horizon shimmer. Sun glitter 10 → 18 dashes with a bright core and fading edges. Waves 24 → 36 strokes (3 widths, alpha by depth) + 8 whitecaps. Foam dashes where low land meets the water (island stage).
- D. Terrain: ground gradient 3 → 4 stops (brighter top #6B9478). Canyon strata 3 → 4 bands, each with a bright top edge. Ground texture: 48 deterministic stipple dots + grass tufts on the crest + canyon rock spires (deterministic triangles with lit edge). Palms: 6 fronds (was 4) + coconuts + two-tone trunk; low bushes added on the beach.
- E. Runway/carrier: deck now a horizontal gradient + bright top lip + dark under-line; centre dashes on every deck (was island only); 2 arrestor wires. Tower: gradient body, antenna mast with blinking red beacon (glow), rotating radar bar, 2 rows of lit windows. TOWER label moved groundY−44 → groundY−30 after the first visual check showed it colliding with the window row (fix verified visually).
- F. Pickups: ring gains a soft gold inner disc, outer hairline ring (r+6), and 4 orbiting sparkles (deterministic angles from time). Fuel can gains a gradient body, a cap, and a dark base line (F + highlight stripe unchanged). Mechanical ring radius and can size UNCHANGED.
- G. Plane: fuselage now a vertical gradient (sunlit top → cream → shaded belly); rivet dots along both panel seams; tail registration "NC-64" (7 px local, decorative); cockpit glass gradient + second reflection streak; wing gradient + red tip; tail fin white tip stripe; nav light glow radius 10 → 12 with a bright core dot; exhaust 3 → 5 puffs with bright cores + outer glow triangle on the flame; gear struts gain a highlight line and wheel hubs. Plane scale 1.4x and gear compensation −17/1.4 UNCHANGED.
- H. Weather/particles: rain 90 → 120 drops + 24 rain splashes on the sea; lightning gains a second thinner branch bolt; particles ≥ 4 px gain a bright core. Title screen gains a gold rule under "ISLAND COURIER".
- I. HUD (hud.js only, geometry/fonts/positions/THROTTLE_SLIDER UNCHANGED): panel() gains a 3-stop gradient, darker bottom edge, and 4 corner rivets. bigNumber() values gain a soft glow (shadowBlur 8, reset after). Damage hearts are now real bezier heart paths with gradient fill + highlight dot (same centres, same 9 px radius). Fuel bar is a vertical gradient (green/gold/red by state, low-fuel blink preserved) + top highlight stripe + tick marks every 20%. Throttle fill is a gradient + knob ring + highlight dot + tick marks at 0/25/50/75/100% under the track.
- Safety facts (re-verified by reading before editing): unit tests (48) do not import render.js/hud.js; Playwright (23) is state-based except one non-blank canvas check; physics (plane.js, PLANE_HALF=14) is separate from visuals; THROTTLE_SLIDER (x:1050, y:648, w:190, h:14) untouched — Playwright still clicks (1230, 655).

## 11. v3 verification (2026-11-27 ~16:52 UTC)
- `node --check` + module import: render.js and hud.js OK.
- Unit: **48/48, 0 failed** (`node tools/unit.mjs`), re-run after the two visual fixes.
- Playwright: **23/23, 0 console/page/network errors** (`node tools/test.mjs`), re-run after the two visual fixes.
- Screenshots (`node tools/shots.mjs`, all 1280×720, 0 errors, each ≤ 256 KiB): 1-play.jpg 59.599 byte (58,2 KiB), 2-title.jpg 67.068 byte (65,5 KiB), 3-landing.jpg 56.763 byte (55,4 KiB), 4-end.jpg 52.845 byte (51,6 KiB). All 4 viewed visually by this builder: cover shows the 64-bit jump (gradient sky + volumetric clouds + distant island peak + textured terrain with palms/bushes/grass + glowing ring with orbiting sparkles + gradient HUD with heart icons + fuel ticks); landing shows wheels ON the runway with DELIVERED! banner and deck dashes + arrestor wires; end shows storm + double lightning bolt + rain splashes + carrier deck lights + tower with lit windows, beacon, radar bar, readable TOWER label + ALL DELIVERED! 2450. Thumbnail check: cover downscaled to 320×180 still reads (HUD numbers, plane, ring, fuel can, fuel/throttle bars visible; small mission/distance text not legible at that size — the judge contact sheet shows the cover larger, at 768×480).
- main.ts determinism: 2 runs (`/tmp/fc3-out1`, `/tmp/fc3-out2`), `diff -r` CLEAN. dossier.json md5 **1ce6925ac578e884838285e1711b3357** (changed from v2 71a6177a… — expected, render/hud/screenshots changed), **402.218 byte** (< 1.5 MiB cap); dossier text **83.898 byte** (< 163.840 cap). render.js md5 99f3d9b5435674bd3c52a70e8b31916d (1.145 lines, 41.883 byte); hud.js md5 e7e627eb937a48533cd4e86052f7806a (241 lines, 8.406 byte).
- vendor/makefun-game.ts sha256 **dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129** — byte-identical to kit, UNCHANGED.
- Screenshot md5s: 1-play d845915de1984f12aaefdd829dfc0e31, 2-title 91525e45c7ea10275a887d364c6411c9, 3-landing 1c66119c084ff36db7202b075cc18f48, 4-end 41219c2620bbcd4345b951a16a0d854d.
- Known artifacts (honest, pre-existing staging — shots.js untouched, not regressions): fuel can half-clipped at the left edge in 3-landing.jpg; ring at "0 m" sits behind the title text in 2-title.jpg; cover ring distance label varies slightly per capture (240–263 m across runs) because the game keeps flying during the ~200 ms shot wait — cosmetic only. "NC-64" tail text is decorative and tiny at thumbnail scale.
- Kit `check` (gate + transcript checks) was NOT run here — the parent runs bundle + check next, as instructed. No submission was made by this builder. No GitHub push was made by this builder.
