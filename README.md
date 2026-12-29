# Dusty Holds

You are the new cleaner at a huge climbing gym. It is the last evening before winter break, and the doors just locked behind you. The spare key is in an office that only opens once every hold is clean. There are 15,000 of them.

A grindy first-person 3D cleaning game that runs in your browser.

![Dusty Holds](itch/screenshots/6-home.png)

![The climbing room](itch/screenshots/7-climbing-room.png)

## Play

**[Play it in your browser on itch.io](https://mflash777.itch.io/dusty-holds).**

Or download this repo (green **Code** button, then **Download ZIP**), unzip it and double-click `index.html`. The whole game is packed inside that one file.

Progress saves by itself in the browser you play in, so keep using the same one. You can download a save file from the pause menu to back it up or move it.

| Key | What it does |
|---|---|
| W A S D and mouse | Walk and look |
| Hold click | Scrub |
| F | Auto scrub on or off |
| Q | Upgrades and map |
| E | Open a door, take the key, unlock the front doors |
| T | Achievements |
| M | Music |
| Esc | Pause |
| Space | Skip a scene |

## What is in it

- 11 rooms to unlock, from the Front Room to The Tower, with routes from V0 to V14
- Four tools: hand brush, stick brush, extendable brush and vacuum
- A climbing room where you climb the walls yourself, for cash prizes
- A tutorial and a guided practice gym to learn the controls
- Upgrades, helpers you can hire, jobs, achievements, golden holds and lost items
- Day and night, a music track for every room, and an opening and ending scene

| | |
|---|---|
| ![The Greenhouse](previews/room-07-garden.jpg) | ![The Cave](previews/room-10-cave.jpg) |
| ![The Tower](previews/room-11-tower.jpg) | ![Upgrades](itch/screenshots/5-upgrades.png) |
| ![Night Room](previews/room-06-night.jpg) | ![Helpers](previews/helpers.jpg) |

## Change the game

You need [Node.js](https://nodejs.org). Run `npm install` once, then:

- `node build.mjs` packs `src/` into `index.html`
- `node --test` runs the tests
- `node scripts/simulate.mjs` has a bot play the whole game and prints how long everything takes
- `node scripts/make-test-saves.mjs` writes late-game saves to `test-saves/`. Load one into an empty file from the start screen

The itch.io copy: `itch/itch-setup.md` explains the upload and the server. `server/worker.js` is the server, `node server/local.mjs` runs it on your computer, and `node scripts/package-itch.mjs` makes the zip.

Where things are in `src/`:

- `economy.js`: upgrade prices and what each level does. `jobs.js`: the job list. `achievements.js`: achievements
- `gym.js`: rooms, doors, walls, routes and holds. `game.js`: the rules. `players.js`: players, passwords and save files. `cloud.js`: online saves, for a copy hosted on claude.ai. `desktop.js`: that copy as a desktop app, with `icon.png`. `account.js`: accounts on our own server, for the itch.io copy
- `view.js`, `textures.js`, `props.js`, `sky.js`, `daylight.js`: everything you see. `sound.js`, `music.js`, `tracks.js`: everything you hear
- `story.js`: what the opening and ending say and show. `entrance.js`: front doors and office. `outside.js`: the front of the gym in the snow
- `body.js`: how you and the helpers move. `people.js`: hands, arms and the helpers' bodies
- `main.js`, `page.html`: controls and screens. `icons.js`: every icon

Finished walls never change, because saves remember holds by number. To make the gym bigger, add a room. The game was first called Chalk Gym, and saves are still stored under `chalk-gym`, so nobody loses progress.

## Credits

@mflash777

Built with [three.js](https://threejs.org).

## License

All rights reserved. You can download and play the game, but not copy, change, share or sell it without permission. See [LICENSE](LICENSE).
