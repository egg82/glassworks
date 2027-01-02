# Engineering

How the code is built and shipped. Design rules are in `docs/decisions.md`. `npm run dev` serves the game while you work, and
`npm run check` runs everything CI runs.

## Toys

Each folder in `toys/` answers one question about feel. Plain HTML and JavaScript, no build step, opened from any static
server. They are throwaway: no tests, no gates, and the game does not import them. What is worth keeping is ported.
In most of them the rules sit apart from the drawing (`sim.js`, `rules.js`), so a script can play them in node.

## Rules from the first line of game code

- **The rules never import drawing or sound**, and run in node, so a bot can play them.
- **Randomness is seeded and time is passed in**, so a run can be replayed.
- **Latch every press.** A tap between two frames counts; never poll a "down" flag.
- **Saved games still load after an update.** This is a kept test.
- **Reduced motion removes movement, never information.** No full-screen flashes.
- **Flashes stay within WCAG 2.3.1,** at full motion too: what flashes more than three times in any second, by a tenth of full brightness or in
  saturated red, covers less than a quarter of any 341 by 256 pixels of a picture 1600 wide. A spot or an edge that flickers isn't over it.
- **One set of lights, and everything in the room uses it:** glass, tools, traps and stone, drawn by the same path. In the toys
  the tools and traps are painted flat on top of a lit room, and the owner noticed they don't belong.
- **Static types, checked in CI.**
- **It runs at 60 fps on a laptop with integrated graphics and a high-density screen** (the owner's: Radeon 840M, pixel ratio
  2). Measure milliseconds per frame on that machine; a desktop graphics card hides everything. Bake what doesn't move, and
  lower the render size before dropping frames.

## How code gets written

- **A rule that can be a gate is one.** Prose rules drift; gated rules hold. Every gate proves it can fail in the change that
  adds it.
- **Comments only where an implementer needs them.** History goes in the commit and `docs/decisions.md`.
- **A refactor goes in byte-identical first**; a fix found on the way is its own commit.

## Stack and layout

TypeScript in strict mode, built with Vite, with no game engine and no runtime dependencies. The bot and the few kept tests run in
node through Vitest. GitHub Actions runs types, gates and tests. The build is static files.

| Folder | Holds | May import |
|---|---|---|
| `src/rules/` | The bases slice 1 needs, one folder each: hanging, moving, breaking, acting, paying | Itself and `src/data/` |
| `src/data/` | Glass, colours, tools, room pieces and every tunable number | Types only |
| `src/draw/`, `src/sound/` | What is seen and heard, from the rules' state and events | Rules, data |
| `src/app/` | Input, the frame loop, starting and ending a run | Everything |
| `bot/` | Players for the rules, and their report | Rules, data |
| `gates/` | The structural checks | Nothing of the game |

- **The rules step at a fixed 180 times a second,** and drawing smooths between steps. A run replays from its seed,
  bolt or streak, each press with the step it came on, counted from when the room was hung, and where the hammer is held down.
- **The rules report events** (a rope parted, glass cracked, glass shattered, a chain grew); drawing and sound listen.
- `node bot/rooms.ts [rooms] [processes]` scores generated rooms as puzzles, beside the toy's kind of room. `node bot/report.ts` plays
  whole runs with a player who fires at random, a beginner, a quick one who misses and one who aims, and says what each earns.
  `node bot/prices.ts` works out what the panes cost from the runs in `src/data/panes.ts`, and says after which run each is bought. With
  `write` it writes `src/data/prices.ts`. Run it again after a change to what a run earns.
- `bench.html` shows every kind of glass, the hammer and a flame that follows the pointer, for judging a look.
- `cracks.html` has a jar and a bottle to hit lightly, and the same two to hit hard, for judging cracks.
- **P shows what a frame costs,** and how the game has gone: when each pane was set, how long each run took, and how long passed before it.
  A run counts from when its room is hung, and the first run of a visit from the first press.
  **F lifts the hold on the frame rate,** which otherwise draws every other frame on a screen of 120 a second.
- `?seed=` starts with a generated room, later rooms follow from it, `?streak` turns on the drawn streak, `?try` starts
  with a full window, also in the parts that aren't in the game yet, and saves nothing, and `?slice1`
  plays with everything slice 1 had.

## Shipping

`npm run build` makes the three pages in `dist/`, and in `dist/page/` the one that is served: `index.html` with its script and
style inside it. The game is served from several places that don't update at once, so a page must not ask for a second file of
its own build.

The `Dockerfile` serves that file with static-web-server, set up in `serve/sws.toml`: port 8080, health at `/health`, no root,
nothing written. CI publishes `ghcr.io/egg82/glassworks` from main, tagged `main-<commit>-<commit time>`. Browsers keep
no copy of the page, so to go back a version, run the older image.

Pictures of furniture are in neither git nor the image. Each site serves them at `art/` from a volume of its own, and the game draws
nothing where one is missing. A file's name carries a hash of its content, so a new picture goes in beside the old one, on
every site, **before** the code that asks for it is merged. The design session makes the pictures and puts them there.

## Structural gates

`gates/structure.test.ts` checks file size (300 lines), function size (80 lines), the import table above, and that paths named in
`docs/systems.md` resolve. There is no list of exceptions, and `toys/` is skipped. `src/rules/` and `src/data/` are also type-checked
without the browser's types, so they can't use the page.

## Scope and test budget

A single-player browser game with no server. **Per-PR budget: about 2 minutes of wall clock.** A check is throwaway: show that
the change works, then delete it. Kept, because the break would be silent or can't be undone:

| Tier | Code | Kept tests |
|---|---|---|
| Logic | saves, the economy, unlock order | one of each rule over many cases |
| Whole runs | the rules, played by a bot | one or two seeded runs: nothing stuck, no dead end |
| Look and feel | drawing, sound, effects | none: render it, look, play |

Pacing is a readout, never a gate. Played hours come from people playing, not from a bot.
