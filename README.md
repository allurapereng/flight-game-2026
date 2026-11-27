# flight-game-2026

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/allurapereng/flight-game-2026/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/allurapereng/flight-game-2026/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Island Courier: Storm Edition — a courier flight game. Fly a sunset route through glowing rings, watch the fuel, and land every parcel. Three stages (Island, Canyon, Storm Ridge), a chase view over procedural island terrain, synthesised WebAudio sound, and real landings: flare, gear down, dust on the runway, "DELIVERED!". A static game: no build step, no network request, plays offline in a desktop browser.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Controls: ↑ ↓ pitch · ← → bank · SHIFT boost · SPACE flare/airbrake · P pause · M mute · R restart. Mouse: click menus, drag the THROTTLE slider.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. See `TEST_LOG.md` for the test log.

## Referral

Built for the make.fun bounty — join with my referral: https://make.fun/r/jmspvkv8
