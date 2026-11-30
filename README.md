[![make.fun](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/c/best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/sw897636-web/pirate-game-20261130/rank.svg)](https://make.fun/c/best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/sw897636-web/pirate-game-20261130/reward.svg)](https://make.fun/c/best-pirate-game-20261130-1000)

# Salt & Powder — a pirate game

Sail with the wind, not against it. Haul cargo, sell it at port, sink
rival ships, chart the isles, and retire a legend with 600 gold.

A 2D canvas pirate game, played with keyboard and mouse in a desktop
browser. No build step, no network requests: open `game/index.html` from
any static server.

## How to play

- **A / D** or **← / →** — steer
- **W / S** or **↑ / ↓** — raise and lower sail
- **Mouse** — aim the cannons (the dotted arc shows where the balls will land)
- **Click / Space** — fire a volley
- **1 / 2 / 3** — move crew between sails, guns and lookout
- **E** — sell cargo at a port
- **P** — pause · **M** — mute

## The trade-offs

- **Wind** changes how you sail: running before it is fast, beating into it
  is slow, and it veers over time — watch the compass.
- **Cargo** pays at port, but every crate slows the ship and dulls her turn.
- **Crew** is 12 hands, split three ways: sailors for speed and turning,
  gunners for faster reloads and bigger volleys, lookouts to spot far sails
  and read the wind's next shift.
- **The sea** is worth exploring: seven charted isles, two ports, buried
  treasure, floating crates and chests — and three kinds of enemy ship
  (sloop, brig, galleon) that hunt, hold their broadside and fire back.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

The four shots in `screenshots/` are real renders of the game, staged with
`?shot=start|play|battle|end` (see `shots.json`).
