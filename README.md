# Glassworks

A browser game about smashing glass. You burn through ropes to bring it down, hammer what survives the fall, and melt the
pieces into a stained-glass window.

![Ropes on fire as bottles and jars fall in a dark brick workshop](docs/images/ropes.jpg)

**This is an early prototype.** The game itself doesn't exist yet. What's here is a set of small toys, each built to find out
whether one action feels good, and the design notes that came out of them. It's a one-person project, made mostly with Claude
Code.

## Try the toys

Start with `ropes`, which is where the game is heading. The others are earlier ideas.

| Toy | What you do |
|---|---|
| `ropes` | Drag fire across the ropes, hammer what lands, and place traps between rounds. P shows its speed |
| `twists` | The same, with three switches that change a rule: water, mirrors and a storm |
| `cullet` | Smash hanging glass with a hammer |
| `dross` | Skim the crust off molten metal |
| `verdigris` | Strike a corroded bronze disc until it shines |
| `ice` | Score river ice and watch the crack run |
| `ballast` | Throw junk off a floating island |

They need a browser with WebGL 2 and nothing else. From this folder:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/toys/ropes/ and turn the sound on.

## Where things are

- [docs/decisions.md](docs/decisions.md): what is settled about the game, and why
- [docs/design.md](docs/design.md): the proposed game, start to finish
- [docs/slice-1.md](docs/slice-1.md): the first playable piece, in detail
- [docs/engineering.md](docs/engineering.md): how the code will be built

## License

AGPL-3.0, in [`LICENSE`](LICENSE). If you distribute or serve a modified copy, you publish its source under the same licence
and keep the copyright notices.
