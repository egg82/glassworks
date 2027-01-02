# Glassworks

A browser game about smashing glass. You burn through ropes to bring it down, hammer what survives the fall, and melt the
pieces into a stained-glass window.

**[Play it at glassworks.yggdrasil.pub](https://glassworks.yggdrasil.pub)**. It's free and there is nothing to install. It needs a browser
with WebGL 2, and it's best with a mouse and the sound on.

![A brick workshop hung with coloured bottles, jars, lamps and a great sheet of green window glass. A fireball goes off among the ropes, and a heap of broken glass lies by the furnace](docs/images/room.jpg)

It's early. You play in one workshop, which is hung with different glass every time, and there are twenty-three panes to fill, part by part, in the big
round window in its back wall. It's a one-person project, made mostly with Claude Code.

## How it plays

- **Burn the ropes.** Click near a rope to throw fire at it. You start with three flames, and a spent one takes a moment to relight.
- **Let the glass do the work.** What falls or swings breaks what it hits. Thin glass shatters, and a thick jar often only cracks.
- **Hammer the rest.** Click in the lower part of the room to swing at whatever reached the floor.
- **Watch it pile up.** When the run is over, the broken glass flies to a heap beside the furnace. That heap is what you spend.
- **Fill the window.** Between runs, click the window to go there. Each pane fills in three parts, and every part changes how you smash: iron pegs that go off when
  glass touches them, a fireball, a strip of spikes, jars full of steel balls. Most panes also bring a new colour of glass into
  the rooms, a new shape, or a new way to hang it.

A run is over when all the glass is broken or the fire has burnt out. The Stop button or the space bar ends it sooner. Next room
starts another.

![The great green sheet hangs by one rope and swings through the bottles beside it, which burst](docs/images/swing.jpg)
*One rope gone, and a giant sheet of glass goes through the bottles.*

![The round window with panes of red, blue, green, violet, turquoise, pink and gold, throwing coloured light on the floor. A note and a clock hang beside it, and a wizard's hat lies on a chair](docs/images/window.jpg)
*The window with eleven panes, three of them still to be finished.*

Your progress is kept in your own browser, so it stays on that device and is lost if you clear the site's data. The game takes touch as
well, but nobody has tried it on a real phone yet, or in Safari.

## Run it yourself

You need Node 24 or newer.

```sh
git clone https://github.com/egg82/glassworks.git
cd glassworks
npm install
npm run dev
```

Open the address it prints. `npm run check` checks the types, runs the tests and makes the build, as CI does.

## How it's built

TypeScript and WebGL 2, with no game engine and no runtime dependencies. The rules know nothing about drawing or sound, so a bot
can play whole runs in Node. That is how the prices of the panes are worked out.

| Folder | What's in it |
|---|---|
| `src/rules/` | What the glass, ropes, fire and hammer do |
| `src/data/` | The kinds of glass, the panes and the numbers that tune the game |
| `src/draw/`, `src/sound/` | What you see and hear |
| `src/app/` | Input, the frame loop and saving |
| `bot/` | The players that try the rules out, and some of the tests |
| `gates/` | Tests that hold the code to its structure |
| `toys/` | Small experiments that came before the game, or beside it |

To read further:

- [docs/engineering.md](docs/engineering.md): how the code is written, checked and shipped
- [docs/decisions.md](docs/decisions.md): what is settled about the game, and why
- [docs/slice-2.md](docs/slice-2.md): the part of the game being built now, in detail
- [docs/design.md](docs/design.md): a plan for the whole game, most of which isn't built

## The toys

Each one was made to answer a question about how something feels to do. Start with `ropes`, which the game grew out of.

| Toy | What you do |
|---|---|
| `ropes` | Drag fire across the ropes, hammer what lands, and place traps between rounds |
| `twists` | The same, with switches that add water, mirrors or a storm |
| `cullet` | Smash hanging glass with a hammer |
| `dross` | Skim the crust off molten metal |
| `verdigris` | Strike a corroded bronze disc until it shines |
| `ice` | Score river ice and watch the crack run |
| `ballast` | Throw junk off a floating island |
| `window` | Set coloured panes in the round window. The W key changes how a pane goes in |
| `sheet` | Throw steel balls and jars at a great sheet of window glass, or cut its ropes |

`window` and `sheet` borrow the game's code, so open them at `/toys/window/` and `/toys/sheet/` under `npm run dev`. The others
need only a static server, started in this folder:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/toys/ropes/, or another toy's name in place of `ropes`.

## License

AGPL-3.0, in [`LICENSE`](LICENSE). If you pass on a modified copy, or let people use one over a network, you must offer
them its source under the same licence and keep the copyright notices.
