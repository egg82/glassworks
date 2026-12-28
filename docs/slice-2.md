# Slice 2: glass becomes the window

The second playable piece. It answers one question: **when a run ends, do you want one more?** Broken glass is pushed into the
furnace, melted into panes, and set in the round window. Each pane changes how you smash.

**Status: proposed. The owner has not agreed to it, so none of it is built,** except toys that answer a question. What is settled is
in `docs/decisions.md`. Numbers are guesses until a bot or a player has tried them.

## In and out

| In | Out, and where it goes |
|---|---|
| Earning by weight, the sweep, the window | The other ten workshop panes: slice 3 |
| Ten panes, two of them traps and one with something inside | Crossbow, shockwave, longer handle: slice 3 |
| A plain save in the browser | A save file to download, settings: slice 3 |
| The toy's sounds, and a click for the pane | Chosen sounds and ambience: slice 3 |
| A bot that earns and buys | The slow pour for a finished window: slice 3 |

## Earning

- **One currency: glass, by weight.** Thin and middle glass is worth 3, thick 15, the still 40. A full room holds about 150.
- **Only broken glass counts,** and it counts when it breaks. What it is worth lies on the floor until it is burnt.
- Clearing the room adds a tenth.
- **No bonus for a bigger load.** `docs/design.md` offers up to 15% for waiting. That pays the player to put off the fun part, so it is
  left out here.

## The sweep

- **One drag along the floor pushes the pile into the furnace,** as far as the hand goes. The glass slides, piles up ahead of the hand
  and tips into the fire, which roars for a moment.
- It can be done between any two runs, or never. Nothing on the floor is lost, and starting the next run is always one press.
- The amount melted is shown once, as it goes in.
- With reduced motion the pile fades into the fire while the hand moves.

## The window

**It is the round window that already hangs in the back wall.** `docs/design.md` has the view tilt up to a window somewhere above.
The one in the room is better: the player looks at it in every run, so it fills with colour where they can see it, and a finished pane
is never out of sight.

- **Between runs one press brings the view in** until the window fills the screen, in under half a second. One press goes back.
- **A pane that can be paid for glows faintly from behind,** in the room as well, so the player knows without looking for it.
- Any pane that touches a set one can be set next. The first is the middle.
- Pointing at a pane shows its name, one line on what it does, and its price. On a touch screen the first tap does that and the
  second sets it.
- **It clicks into place like a mechanism:** slide, clunk, click, and it rings its own note. It takes about a second and never blocks a
  press.
- **During a run the set panes stay dim,** so nothing behind the glass is mistaken for something to hit.

## The first ten panes

A brisk player's path. Six change what you do, and four are smaller. Runs are how long each one should take to earn.

| | Pane | What it does | Base it uses | Runs |
|---|---|---|---|---|
| 1 | **Steady arm** | Hold to keep swinging the hammer | Acting | 1 |
| 2 | **Pegs** | Iron pegs in the wall. Falling glass bounces off them into other glass | Moving | 1.5 |
| 3 | More hooks | One more set piece hangs in each room | a change | 2 |
| 4 | **Fireball** | A bolt that parts every rope in a small circle | Acting | 2.5 |
| 5 | Sixth burner | One more bolt before you wait | a change | 2.5 |
| 6 | **Piercing bolt** | A bolt that goes on through a row of ropes. Wear this or the fireball | Acting | 3 |
| 7 | **Spikes** | A strip of floor that shatters what lands on it | Moving | 3 |
| 8 | Heavy head | A clip with the hammer counts as a full blow | a change | 3.5 |
| 9 | **Lamp oil** | Some bottles hold oil. Break one and it bursts into flame, which frees the ropes near it | Acting | 4 |
| 10 | Thick stock | Thick glass is worth more | Paying | 4 |

- That is about 27 runs, or 20 minutes.
- **Thick jars are not a pane.** `docs/design.md` brings them in at nine minutes, but slice 1 has them from the start and they are a
  large part of what is fun.
- Traps place themselves, in a spot that always leaves work for the hammer. Moving them comes later.
- Everything is data on the six bases in `docs/systems.md`. A pane that needs a rule of its own is the wrong pane.

## Prices

A pane costs the runs in the table times what a run earns by then, worked out from bot runs and never typed in by hand. Changing the pace
means changing the table.

## Saving

Panes, glass on the floor and glass melted are kept in the browser after every run, by name. `docs/design.md` leaves saving to
slice 3, but nobody should lose 20 minutes to a closed tab. The first save format is thrown away without regret if it has to change
before the game is shared.

## Build order

1. **A toy of the window:** ten panes, prices that don't matter, and two or three ways for a pane to click home. It answers whether
   choosing and setting a pane feels good, which nothing has tested yet.
2. Earning, the sweep and the save.
3. The window in the room, with the first three panes. **The owner plays it here,** before the rest is built.
4. The other seven panes, one at a time.

## How it's checked

- **By the owner, three times:** the toy, the first three panes, and all ten. After the last: did you stop because you were done, or
  because we asked?
- **By the bot:** the pace against the table; that a quick run and a full one earn about the same a minute, within a tenth; that traps
  alone earn under half of what a player does; and that neither the fireball nor the piercing bolt is always the better one.
