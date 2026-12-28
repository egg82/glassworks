# Glassworks

A browser game about smashing glass. You burn through ropes to bring it down, hammer what survives the fall, and melt the
pieces into a stained-glass window.

![Ropes on fire as bottles and jars fall in a dark brick workshop](docs/images/ropes.jpg)

**This is an early prototype.** One room of the game can be played: bring the glass down, smash it, and start again. The round
window can be visited between runs, but its panes don't do anything yet. Beside it is a set of small toys, each built to find out whether one action feels good. It's a one-person
project, made mostly with Claude Code.

## Play the game so far

It needs Node 24 and a browser with WebGL 2. From this folder:

```sh
npm install
npm run dev
```

Open the address it prints and turn the sound on. Fire is in the upper part of the room and the hammer in the lower part. Space
stops a run and starts the next.

## Try the toys

Start with `ropes`, which the game grew out of. The others are earlier ideas.

| Toy | What you do |
|---|---|
| `ropes` | Drag fire across the ropes, hammer what lands, and place traps between rounds. P shows its speed |
| `twists` | The same, with three switches that change a rule: water, mirrors and a storm |
| `cullet` | Smash hanging glass with a hammer |
| `dross` | Skim the crust off molten metal |
| `verdigris` | Strike a corroded bronze disc until it shines |
| `ice` | Score river ice and watch the crack run |
| `ballast` | Throw junk off a floating island |
| `window` | Set coloured panes in the round window. Pieces of hot glass fly in and make the pane, or it is wiggled in whole and snaps home. W changes which, and E tries another ring for a set pane |
| `breaking` | Break four pieces of glass our way, and in two beats: it cracks the way real glass does, then the long pieces burst into bits. The lamp chimney's long staves are a guess |

They need a browser with WebGL 2 and nothing else, except `window` and `breaking`, which borrow the game's code: open
them at `/toys/window/` and `/toys/breaking/` under `npm run dev`. For the others, from this folder:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/toys/ropes/ and turn the sound on.

## Where things are

- [docs/decisions.md](docs/decisions.md): what is settled about the game, and why
- [docs/design.md](docs/design.md): the proposed game, start to finish
- [docs/slice-1.md](docs/slice-1.md): the first playable piece, in detail
- [docs/slice-2.md](docs/slice-2.md): what is being built next
- [docs/engineering.md](docs/engineering.md): how the code is built

## License

AGPL-3.0, in [`LICENSE`](LICENSE). If you distribute or serve a modified copy, you publish its source under the same licence
and keep the copyright notices.
