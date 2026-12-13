# lantern-lake-fishing-game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Ngntier/lantern-lake-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Ngntier/lantern-lake-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Lantern Lake — Dawn-to-Dusk Angling. A complete, original fishing game in plain static files: read the cutaway lake, aim your cast, sink the right lure to the right depth, hook inside the bite ring, then fight the fish against a live line-tension meter. Ten species feed by depth, hour and weather; fill the catch log, clear quests, spend coins in the tackle shop, and beat your best day worth before the lanterns dim at 22:00.

## Run it

```sh
python3 -m http.server -d game
```

Then open the printed local address in a browser. It plays fully offline — every sound is synthesized with WebAudio, all art is drawn in code, and progress saves to localStorage.

## Controls

- Mouse aims, hold mouse/SPACE to charge cast power, release to cast
- W/S or ↑/↓ jig the lure's depth, hold A/← to retrieve
- Click/SPACE inside the shrinking ring to hook; hold to reel, release when tension nears red or the fish surges
- 1–3 swap lures, L catch log, B tackle shop, M mute, P pause; touch works too

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
