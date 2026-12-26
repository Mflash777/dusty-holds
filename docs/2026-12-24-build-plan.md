# Chalk gym build plan
Spec: 2026-12-24-chalk-gym-design.md. Built in one session by Claude; no git repo here, so no commits.

1. `src/gym.js`: buildGym() -> {areas, panels, holds}; exactly 10,000 holds, same layout every load.
2. `src/economy.js`: UPGRADES, priceFor(base, growth, level), statsFor(levels).
3. `src/game.js`: Game rules: brush, sell, buy, unlock, helpers, rescue, save/load. No graphics.
4. `scripts/simulate.mjs`: a bot plays the real rules and prints pacing.
5. `src/view.js`, `src/sound.js`, `src/main.js`, `src/page.html`: what you see, hear and press.
6. `build.mjs` packs one index.html; play it in the browser and check it.

Review focus: getting stuck with no money; damaged save; bag full mid-brush; holds too high to
reach; window losing focus while brushing.
