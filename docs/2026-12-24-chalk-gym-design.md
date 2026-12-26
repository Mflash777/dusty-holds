# Chalk gym: design

**Intent.** A grindy first-person cleaning game in the vein of needle-in-a-haystack and
million-coins games. You brush chalk off every hold in a gigantic climbing gym. The fun is
one huge number going down while your tools get stronger.

## Agreed with the user
- Theme: huge climbing gym, brushing chalk off holds; bouldering walls and boards only
  (MoonBoard-style, Kilter-style). No rope climbing.
- Upgrades. Every upgrade makes everything happen faster. Progress is steady, not rushed.
- Go-ahead given on the plan as proposed, including first-person 3D.

## Proposed by Claude, accepted as part of that plan
- About 10,000 holds; cleaned holds stay clean; always-visible gym-wide counter.
- Hold click and scrub: chalk wears off, dust puffs, true color shows. Big holds take longer.
- Areas unlock with money: starter wall, second wall, MoonBoard-style board, cave,
  Kilter-style board, main wall. Finishing an area pays a bonus.
- Chalk fills a bag and is sold at the front desk; an upgrade sells automatically.
- Upgrades multiply together: brush size, speed, pay, bag, shoes, ladder/reach, leaf blower,
  pressure washer, helpers. No filler upgrades. Combos multiply money.
- Rare golden holds and lost gear. Autosave. Parody board names.

## Pacing targets (tune by playtest/simulation)
First upgrade ~2 min; then one every 3-5 min; second wall ~10 min; first board ~30 min;
everything clean in ~5-6 h.

## Approaches
1. First-person 3D in the browser (chosen): sells the scale of the gym.
2. 2D: simpler, loses the scale.

## Non-goals
Multiplayer, actual climbing, mobile controls, accounts.

## Left to the builder
Rendering, layout, art, sound, exact numbers. The user writes the upgrade price curve.

## Changed on request: rooms, routes and UI
- Nine rooms, each behind a locked roller door you buy open, leading deeper into the gym.
- Bouldering walls with real routes are the main thing: 523 routes, one colour each, with a
  name and grade. One moon-style and one kilter-style board sit at the side of the Training Room.
- Visual UI: an icon for every upgrade, tool and job, a room map, a filling chalk bag, route card.

## Changed on request: grades, achievements, feel
- A route's V-grade is the pole level its highest hold needs (V1 = first pole, V11 = last).
  Rooms get taller and harder in order; the first two are V1 to V2, The Cave is last at V9 to V11.
- Every full route pays a bonus that grows with its grade; cleaning it in one combo pays x1.5.
- 57 achievements in any order, +2% pay each, kept across seasons.
- Brushing: stroke sounds, progress ring, hold pop, chalk ring and flakes. Calm generated music with its own volume.

## Changed on request: islands, music, tools
- 12,000 holds. Walls are folded plywood facets (`shape` and `relief` in gym.js) and every room has a closed
  bouldering island. Murals, furniture and clutter live in props.js.
- 11 music tracks: 3 basic and one per room opened, with a picker (M). The track changes about every 3 minutes.
- Tools in order: hand brush (lower holds), stick brush (V0), extendable brush (V1, six lengths to V7),
  vacuum (V8, three lengths to V11). Each waits for the one before. This replaces the pole and the older tools.
- Saves: a backup copy is kept, and older saves are converted without losing reach.
- No jumping. A tool only cleans holds within its own reach, measured from the room's floor.
- Silver holds (2.5%, worth 8x) sit below gold (1%, worth 25x). The hand brush is drawn at arm's length on your line of sight; the camera never moves by itself.
- Windows on every outside wall (skylights in the Boulder Hall), with 10 minutes of day then 10 of night. The clock is the saved play time; the room light follows it. See `src/daylight.js` and `src/sky.js`.
- Players with optional passwords and three save files each, all in the browser's own storage (`src/players.js`). No server. Saves list the rooms and hold counts they were made for, so `load()` carries progress over when an update changes the gym. The last window to open a file is the only one that can save it.
- The nine rooms' walls and holds are locked (a test checks them). The game grows only by adding rooms after the last one, which keeps every save exact.

## Changed on request: The Tower and the story
- The Tower: tenth and hardest room, behind the Cave. 1,500 holds, V12 to V14, three more vacuum lengths, its own track. 13,500 holds in all.
- Story: you are the new cleaner, locked in over winter break. The spare key is in the office behind The Tower, which opens only when every hold is clean. Take it to the front doors to escape. Opening and closing scenes, both skippable; a new season replays the opening with new lines.
- It is always winter outside now, so the windows match the story.

## Changed on request: helpers, hands and the outside
- Helpers are full people with fingers wrapped round the tool. They use the player's own movement code (`src/body.js`) and the player's own arms and tools (`Kit` in `src/people.js`), so a change to one changes both.
- A helper that makes no headway for a few seconds may squeeze past whatever is in the way.
- The lock and its catch are fixed to the front doors and swing with them. The gym has a full snowy front in `src/outside.js`, drawn only during scenes.

## Changed on request: 15,000 holds and The Greenhouse
- The Greenhouse: 1,500 holds, V6 to V8, off the Training Room. It opens seventh of eleven, between the Night Room and The Great Hall; The Tower is still last. 15,000 holds in all.
- `AREAS` is the build order and only ever grows at the end, so hold numbers in saves never move. `ORDER` in `src/gym.js` is the order rooms open in, and new rooms can go anywhere in it.
- A save from before a new room goes back for that room's jobs only; no job is paid twice.
- Your own view shows no hands: the hand brush floats, tilted, and rocks as you scrub. Helpers keep theirs.

## Changed on request: slower doors, chalk drops, ropes and a Christmas office
- A room opens only when 75% of the room before it (in opening order) is clean, and you can pay. `ENOUGH` in `src/game.js` is that share. Rooms already open in a save stay open.
- Every room but the first has a chalk drop that buys chalk, like the front desk. Places are in `DROPS` in `src/gym.js`; the map shows them as green dots.
- Top ropes hang on the tall walls (about 9 m and up). They are only decoration and do not block brushing.
- The office is dressed for Christmas: tree, presents, fireplace, stockings, garlands, rug, armchair.
- Room prices, in opening order: $2,500, $10K, $45K, $180K, $450K, $900K, $2.2M, $7.5M, $13M, $65M. If every hold is clean and you still cannot pay, the next room takes all the money you have.
- Upgrades can be sold back one level at a time for 80% of what was paid (`RESALE`). Saves keep what each level cost, so a level you got for less sells for less.
- The job for opening a room pays a fifth of its price. Every achievement also pays 2% of the next room's price (`TROPHY_CASH`).
- The chalk chute costs $5M and needs every chalk bag level first. A chute bought before this stays, and sells for what it cost then.
- The game is now called Dusty Holds. The gym building's own sign says Toprock Climbing. Stored save names keep `chalk-gym` so nobody loses progress.
