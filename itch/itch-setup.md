# Putting Dusty Holds on itch.io

Everything you need is in this folder:

- `dusty-holds-itch.zip`: the game, ready to upload
- `cover.png`: the cover picture (630 x 500)
- `screenshots/`: seven pictures for the page

## 1. The online server (accounts and saves)

**Done on December 26, 2026.** The server and database are both called `dusty-holds` in Cloudflare, and the zip already uses them. The steps below are for setting it up again.

The game works without it, but then saves stay in each player's browser. With it, players can log in from any computer.

It runs on Cloudflare's free plan. Easiest: sign in to Cloudflare in the Claude browser and ask Claude to finish this part. To do it yourself, at https://dash.cloudflare.com:

1. **Make the server.** Workers & Pages > Create application > Start with Hello World! > Get started. Name it `dusty-holds`, then Deploy.
2. **Make the database.** D1 SQL database > Create Database. Name it `dusty-holds`, then Create. Leave it empty: the server makes its own tables.
3. **Connect them.** Workers & Pages > `dusty-holds` > Bindings > Add binding > D1 database. The variable name must be exactly `DB`. Pick the `dusty-holds` database.
4. **Put the code in.** Edit code (`</>`). Delete what is there, paste all of `server/worker.js`, then Save and Deploy.
5. **Check it.** Open the server's address (it ends in `.workers.dev`). It should say `"ok":true`.
6. **Tell the game.** Put that address, on one line, in a file called `server/address.txt`, then run `node scripts/package-itch.mjs`. That makes the zip again with accounts turned on.

The free plan allows 100,000 requests a day. A player who is logged in uses about 2 a minute, so that is roughly 800 hours of play a day, by everyone together. Over that, saving online stops until midnight UTC.

## 2. The itch.io page

Go to https://itch.io/game/new (make an account first if you need one).

| Setting | What to choose |
|---|---|
| Title | Dusty Holds |
| Kind of project | HTML |
| Pricing | Donations or no payments. itch.io does not allow a price on games played in the browser |
| Uploads | `dusty-holds-itch.zip`, then tick **This file will be played in the browser** |
| Embed options | **Click to launch in fullscreen** |
| Mobile friendly | Leave off. The game needs a keyboard and mouse |
| Genre | Simulation |
| Tags | incremental, idle, cozy, 3d, first-person, relaxing, cleaning, climbing, singleplayer |
| AI disclosure | Yes. The code, and the graphics, sound and music it makes, were written with Claude. itch.io asks for this, and pages that leave it out can be delisted |
| Visibility | **Draft** first. Play it there, then switch to Public |

**Short description**

> Scrub the chalk off 15,000 climbing holds to escape a locked gym.

**Description**

> It is the last evening before winter break. You are the new cleaner at a huge climbing gym, and the doors have just locked behind you. The spare key is in an office that only opens when every hold is clean. All 15,000 of them.
>
> Start with a hand brush. Scrub, sell the chalk, and buy better gear until you are cleaning whole routes with a vacuum on a pole.
>
> - 11 rooms to open, from the Front Room to The Tower
> - Hundreds of routes, from V0 to V14
> - A climbing room where you climb the walls yourself
> - A short tutorial and a guided practice gym
> - Helpers to hire, golden holds to find, and lost items to dig out of the chalk
> - Day and night, and a music track for every room
> - A story with an ending
>
> **Controls:** WASD to walk, mouse to look, hold click to scrub, F for auto scrub, Q for upgrades, E for doors, Esc to pause.
>
> Best on a computer with a keyboard and mouse. Made with help from Claude, an AI.
>
> By @mflash777

If accounts are on, add this too:

> **Accounts:** optional. We keep your player name, a scrambled form of your password, and your saves. You can delete all of it from the start screen. Our host, Cloudflare, also keeps short-term technical logs. Passwords cannot be reset.

## 3. After you change the game

Run `node scripts/package-itch.mjs` and upload the new zip in place of the old one. Players keep their saves: on the server if they log in, or in their browser if they do not.
