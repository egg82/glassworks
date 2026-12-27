# Design: proposed and open

Nothing here is settled; what is settled is in `docs/decisions.md`. This becomes the design doc. When a proposal is agreed,
move it there and delete it here.

## Still to design

- The economy: what glass is worth, what panes cost, how many panes there are.
- Run length, and how fire refills.
- The full list of panes, in order, and when each new thing appears across four to six hours.
- Screens, settings, saving, touch and phones, and where the game is released.

## Proposed

- **Runs** have a time limit. Fire costs furnace heat, and breaking glass refills it. No stamina. Glass still falling when
  time runs out counts.
- **Fire grows:** one bolt, then through several ropes, then splitting, then a streak drawn by hand.
- **Multi-hit upgrades differ in shape:** fireball (circle) or piercing bolt (line); shockwave hammer (ring) or
  follow-through hammer (sweep). The player picks one of each pair and may swap between runs.
- **Combo:** breaks within about a second chain. Notes climb a scale, longer chains return more heat.
- **Traps are breakers or movers,** and the fun is combining them. Floor: spikes (a patch, never the whole floor),
  trampoline, rolling press. Walls: crossbows, spring fists, fans. Air: pegs, anvils, swinging hammer, pendulum blade, saw on
  a rail, tesla coil. Glass broken by a trap or a chain is worth more than glass hammered.
- **A new trap places itself** in a good spot, so runs never wait on setup. The player may move traps between runs; doing so is
  worth a little, never needed. The owner is unsure about automatic placing.
- **The hammer gets thick glass:** it lands cracked and bounces, about a second to hit it in the air.
- **Sweeping** is allowed between any two runs. A bigger load gives a small bonus, and the pile is never lost. A late upgrade
  sweeps for you.
- **A pane** costs one click: slide, clunk, click, then it rings its own note and lights up, in about a second and without
  blocking play. The window becomes a chord. Only a window's last pane gets a full slow pour.
- **Frequent moments are quick; rare ones go all out.**
- **Every main upgrade changes what is seen or done,** not only a number.
- **Several places,** each with its own window, glass and rigging: workshop, greenhouse, ballroom, lighthouse.
- **A new object falls or breaks differently:** pops (bulbs, baubles), rolls (marbles, floats), drifts (panes, mirrors),
  shatters in a row (goblets on a tray, a champagne tower), takes several hits (jars, glass bricks), releases something (snow
  globes, lanterns, hourglasses).
- **Big pieces break where they are hit** and the rest keeps hanging, as in Smash Hit. Small ones pop whole.
- **Power-ups** act on the spot, last at most that run, and can be seen while hanging, one or two at a time: steel marbles
  (rare; throw them at hanging glass for about five seconds), oil (blast), fireflies (burn ropes), lightning (jumps along),
  quicksilver (hammer hits twice), hourglass sand (slow motion), a bell (cracks what still hangs).
- **Big ones:** chandelier, aquarium, grandfather clock, glass piano, greenhouse roof, lighthouse lens.
- **Prince Rupert's drops** (a maybe): the hammer does nothing until the thin tail is hit, then a spectacular blast.
- **Sound:** ambience always, its own per place. No music during a run, a few notes between runs that grow with the window,
  and one full piece when a window is finished. Quiet just before the big one falls. Separate volumes.

## Open questions

- Pick one of each multi-hit pair, or stack them all?
- Would a room taller than the screen, with the view following the glass, feel better? It makes aiming harder; test first.
- Music while smashing, or not?
- A light story? One idea: each window is a picture that only shows what it is as it fills.
- Which clicks and breaks sound right? Make a page of several to choose by ear.

## What the toys taught

- `toys/ropes`: dropping and breaking glass is very satisfying. Glass fell too fast to hammer in the air, so it now has thick
  pieces that bounce, plus spikes, a trampoline and a crossbow. The crossbow must wait for a target: on a timer, about 16% of
  its arrows hit; waiting, 75 of 84 did. Not yet judged by the owner.
- Speed: drawn 1760 pixels wide with the room and window baked, `toys/ropes` takes about 5 ms of GPU time a frame on the target
  laptop, so this look fits the budget.
- `toys/cullet`: good feel, but the breaking could be more satisfying, and smashing bottles alone has been done.
- `toys/ice`: drawing a line and letting physics finish it is the best part. Tapping did almost nothing.
- `toys/ballast`: funny, but no core mechanic, and swinging one big thing cleared everything.
- `toys/verdigris`: great look and sound. Results landing away from the hit were interesting but frustrating.
- `toys/dross`: the cleaning is satisfying, the single action gets repetitive.

## Other games

- Smashing Bottles: a bat and prestige. Its critics name repetition, no choice of path, and a dull start.
- Piece and Quiet: cozy window restoration whose finished windows give upgrades. Worth a closer look.
- Smash Hit, Cut the Rope, The Room: references for breaking, for handing over to physics, and for the click.
