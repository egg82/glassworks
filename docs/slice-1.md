# Slice 1: one room, nothing unlocked

The first playable piece of the game. It answers one question: **is a run fun with nothing unlocked?** The rest of the game is in
`docs/design.md`, and what is settled is in `docs/decisions.md`. Numbers here are where to start, and most of them came from
running the rules of `toys/ropes`. Change one when play says so, and change it here too.

**Status: finished.** The owner played it beside `toys/ropes`, with sound, and found the game the more satisfying of the two. A graphics-time
reading on the target laptop and a try on a real touch screen are still to be done, each with its own issue.

It was to be finished when the owner had played it on the target laptop, with sound, beside `toys/ropes`, and the fall and the break were
at least as satisfying as they are there.

## In and out

| In | Out, and where it goes |
|---|---|
| Bolt, hammer, heat, the clock, three classes of glass, one big one | Earning, the sweep, the window, panes: slice 2 |
| A pile that stays between runs | Traps: slices 2 and 3 |
| The toy's sound, ported as it is | Chosen sounds and ambience: slice 3 |
| Stop, again, mute, reduced motion | Saving, other settings, teaching: slice 3 |
| A bot that plays whole runs, and the P readout | A room taller than the screen: not planned |
| A developer switch from bolt to streak | The streak as an upgrade: late in the game |

## The room

**The play area is always 2460 by 1383 units,** whatever the window. Every height below is measured in it, so glass falls and breaks
the same on every screen. The bots play at this size.

- **The room's own side walls stand at each side of it,** in brick, seen at a slant as they run towards the player. Glass bounces where
  they meet the back wall, and they hold the fittings. The page shows the play area and 200 units of each side wall as large as they fit;
  a wider or taller window shows more of the side walls or more ceiling.
  Resizing never touches a run.
- Gravity is 2100 units per second squared. A fall from the hanging glass to the floor takes about a second.
- **Ropes hang from the roof beam,** 50 units from the top, as in the toy.
- **The floor is 40 units above the bottom edge and never rises.** The pile is only drawn. It grows to at most 100 units deep in the
  middle and 160 at the sides, and glass lands in it up to its ankles. If the pile were solid, a few runs' worth would shorten every
  fall and glass would stop breaking.
- **Only things the player or the glass can hit stand in the play area.** Everything else is on the side walls, on the floor at the back, or
  flat on the back wall, and dimmer than the glass.
- **The furnace is in the foot of the right wall:** an arched mouth about 130 wide, as it is seen, and 300 high. It replaces the toy's
  floor grates. It is night, and moonlight comes from the high window in the left wall, so the two lights cross. The window's shape falls
  on the back wall and the floor.
- **Back wall:** brick, as in the toy. The big round window in it shows a faint night sky in this slice, dimmer than any glass.
- An iron bracket on each side wall marks how high the hammer reaches. The toy's rail at that height, with its row of candles, is gone. The
  pointer is a glowing ember above that height and the hammer below it.
- Everything hanging sways a little, always, in the rules and not only in the drawing.

## Bolt

- **One press in the upper part fires one bolt.** It flies from the furnace mouth to the pointer in 80 to 120 ms, long enough to be
  seen.
- **It parts one support:** the nearest rope or knot within 40 units of the pointer, and a knot in range always wins. While the
  pointer is up there, whatever the bolt would take is lit.
- **The target is chosen at the press** and the bolt follows it, so a swinging rope is never missed. If something else frees it
  first, the bolt counts as a miss.
- **On a touch screen** the target lights when the finger lands, follows it, and the bolt goes when it lifts. The hammer always
  strikes on landing.
- **A knot is where several ropes meet.** Burn it and all of them let go. Most are an iron ring fixed 60 to 100 units below the beam,
  from which the ropes fan out over hooks on the beam and hang straight down. Pieces tied to one loose knot swing in and pile up under
  it. A loose knot weighs 2, only so that the ropes under it don't stretch.
- **It passes in front of glass and warms it.** The glass glows for a moment and is not harmed: fire softens glass, it doesn't
  smash it.
- **A miss** splashes embers on the wall, and costs a bolt.
- **Holding does nothing more.** Each shot is a choice.
- A bolt already in the air always lands, whatever ends the run, and what it frees counts.

**The developer switch** replaces the bolt with the toy's drawn streak, in the same rooms. The game
starts with the bolt (`docs/decisions.md`), so the switch is only for trying the later upgrade. A stroke costs one burner when it crosses its first rope, carries 250 units further, and parts a knot it passes
within 40 units of. A stroke that crosses nothing is free, as in the toy.

## Heat

**Five quick shots, then a breath.** Heat is there to stop spraying, and somebody who aims should never notice it.

- Five bolts, shown as **five small burners up the right wall, fed by the furnace.** Each shot puts one out, and they relight from the
  bottom.
- The player is looking at the ropes, so the pointer says the one thing that matters: with no bolt ready, its
  white-hot ember goes dull red and smokes. The ember is a dot, its middle exactly where the bolt will go.
- Every run starts full, and a bolt needs one whole burner lit.
- One comes back every 1.5 seconds, without pause.
- Broken glass gives some back: 0.25 of a burner for thin and middle glass, 0.75 for thick. Each further break within a second of the
  last adds 0.1, up to twice the piece's own amount. The rising notes of a chain use the same count.
- Pressing with none left spits a puff of smoke at once, with a sound. Nothing is ever silently ignored.

The bot checks it. A sprayer fires at random points as fast as heat allows; an aimer tries 16 shots in a copy of the room and takes
the best, as `best(16)` does in the toy's bot. Over 200 rooms the sprayer should break under 60% of what the aimer does. If not, a miss
also stops the refill for a second.
This target is for the bolt. The streak is measured on the same rooms and only reported.

## Hammer

- **One press in the lower 42% of the room swings it once.** Blows are at least 0.08 seconds apart. A press inside that gap is kept, the
  first one only, and lands where it was made. Holding does nothing more; swinging for as long as it is held comes with a pane in slice 2.
- The tool is chosen at the moment of the press, by where the pointer is.
- **Anything that dips below the line can be hit,** even if it still hangs.
- The head is about as wide as a jar, sized to the room.
- **Where it lands matters.** Pointer inside the glass is a full blow of 800, and moving glass counts where it was up to 0.05 seconds
  ago, because that is what the player saw. Outside it, but within the aiming help, is a clip of 440.
  The help is `near()` in `toys/ropes/sim.js`: 92 units for moving glass, 78 for glass lying still, allowing for where it was and
  will be a tenth of a second either way.
- One swing hits the nearest piece, and any other within 34 units.
- **Glass flies up and away from where it was hit.** Struck on its left side, it goes right. How the pointer was moving doesn't matter, so a
  finger throws the same way as a mouse.

## Glass

**One rule for every piece.** A hit is the change of speed it forces on a piece, in units per second. Each piece has a toughness.

- **At or above its toughness,** it shatters.
- **From 0.42 of it upward,** it cracks and is thrown the way it was hit. The first crack halves its toughness; later ones don't.
- **Below that,** nothing. Glass resting against glass never wears away.
- **For a tenth of a second after a crack,** only a harder blow than the last one hurts it, so one blow is never counted twice.

Glass that hits glass applies this to both. Because the measure is change of speed, weight does the rest: two bulbs both pop, and a
jar pops a bulb and carries on.

| Class | Toughness | Weight | Falling to the floor | Under the hammer | Kinds |
|---|---|---|---|---|---|
| Thin | 340 to 430 | 0.8 | Always shatters | Always shatters, even from a clip | Bulb, flask, wine glass, fishing float, a string of vials |
| Middle | 550 | 1.2 | Shatters if it hung high, cracks if it hung low | A full blow shatters it, a clip cracks it | Bottle, decanter, lamp chimney, long-spouted retort |
| Thick | 900 | 6 to 7 | Cracks and bounces | Whole, it cracks and flies. Cracked, a full blow finishes it and a clip sends it flying | Jar, demijohn, glass brick |

The floor passes on 0.31 of the landing speed: about 635 for the longest falls and 470 for the shortest. A single bottle at
toughness 550, dropped in the toy's rules, always shattered when its foot hung less than about 450 units from the top, and only
cracked from 650 down. The hammer's two numbers are arithmetic against this table, and nobody has played them yet.
Thick glass that was already cracked in the air does shatter on landing.

- **The hammer throws** what survives it at the toy's speeds: 420 for thin and middle glass, 1280 for thick. Any other hit moves glass by
  the push alone. Thick glass bounces twice, at 780
  and then 420.
- **Two of the toy's other breaks stay:** a piece snatched into a pulley wheel, and a piece jammed in the air for 0.35 seconds. Flying
  shards don't harm other glass.

**How they break differs, so the kinds are more than outlines:**

- **Pop:** thin glass, all at once and from its middle, into fine bits.
- **Come apart:** a crack takes a part off middle glass and the body carries on: the bottle's neck snaps, the decanter's stopper
  flies, the chimney loses a ring, the retort loses its spout. A hit that shatters it does both, a few hundredths of a second apart. A rope tied to the part
  lets go, so a hanging bottle that is cracked falls.
- **Burst:** thick glass cracks where it was hit, stands for a tenth of a second while the cracks run, then goes all at once.
- **Split:** the glass brick cracks like the rest, but the blow that finishes it splits it in two. Each half is thick glass that is
  already cracked, and must be shattered.

Eight colours, against the toy's four: ruby, amber, green, cobalt, violet, turquoise, rose and lime. There are twelve kinds. A string of vials is one piece
with narrow waists, and the retort's bent spout is a part held by a glass joint, as on the still.

## Cracks

A crack shows where the glass was hit and grows from there, as in `toys/ice`. The rope toy divides a piece into cells of much the
same size, all at once, and the owner finds that too even.

- **It starts at the hit,** with a small crushed star, and three to six cracks run outward from it. They take about a tenth of a
  second, so the eye can follow them.
- **They wander, fork and thin out.** Fine hairlines splinter off the sides and stop partway. Some cracks reach the edge of the
  glass and some don't.
- **It is uneven on purpose:** crowded near the hit, with large clear areas far from it.
- **A harder hit runs further.** A second hit makes its own star, and old cracks grow on from where they stopped.
- **The glass breaks along the cracks the player saw:** slivers near the hit, big pieces far from it. Glass that shatters at once
  starts to go at the hit and the break runs outward.
- **A crack catches the light** along its edge, using the room's one set of lights.

`toys/ice` does this by running each crack along the edges of a fine mesh, and hairlines are drawn on top. The same will work here,
with each piece of broken glass a group of mesh cells. Cracks come from the seed, because they decide the pieces.

## The big one

**A giant glass still,** the kind an old laboratory would have: a great round belly with a long bent neck, a coil of glass tube down
one side, and three flasks hanging off its arms. It is about as wide as four jars and hangs on three ropes with no knot: three bolts.

- **It breaks up part by part.** Each part is a body of its own, held to the belly by a **glass joint**. A joint is one more kind of
  support, like a rope: fire frees a rope, and a hard hit or a hard jerk snaps a joint. It starts at 300: a hit or a jerk that
  changes the speed between its two sides by more than that. What snaps off swings, falls and smashes things like any other glass.
- **Each rope that goes drops a corner.** The nearest rope left slips 120 units, once, then jerks tight, and the still lurches into its
  neighbours. Any rope can have a slip, as a number in its data.
- **Glass that is joined strikes with all its weight,** so a flask on the end of an arm hits like the whole still.
- **No bolt may feel wasted,** because three bolts are a quarter to a third of the room's. Over 200 rooms, with the ropes cut in any order:
  - the first cut breaks a neighbour within 1.5 seconds, four times in five, leaving out the still's own parts;
  - the second breaks a neighbour or snaps a part off the still within 1.5 seconds, four times in five;
  - the last brings it down, and the belly breaks as it lands, every time.
- **Thin glass always hangs within its reach on both sides,** at the height of its widest part. It comes out of the room's usual share, and
  it means the still never hangs against a side wall.
- The flasks, the neck and the coil are thin glass. The coil goes ring by ring, running away from where it was hit.
- **The belly** weighs 40 and has toughness 420. Its foot hangs no lower than 640 units down, a fall that gives about 530, so landing
  always breaks it. It comes apart into five chunks, cut in
  advance along wandering edges, which tumble and knock into other glass. They are thick glass that is already cracked, so one full blow finishes each. Any
  blow of the hammer in the air breaks the belly up early, and its chunks then shatter when they land.
- Sound drops to a fifth for about 0.4 seconds as its last rope goes.
- For the count it is one piece, smashed when its last chunk is.

## Rooms are puzzles

In the toy's rooms, always shooting the rope that frees most, a bolt frees one piece on average and 27% of bolts free nothing. That
is a shot per bottle, with nothing to choose. So slice 1 hangs new rooms, from a seed: the big one, four or five set pieces with no
more than two alike, and at most two single pieces.

| Set piece | Width | Bolts | Pieces |
|---|---|---|---|
| Chain of three | 30 to 256 | 1 | 3 |
| Four pieces on one knot | 225 to 978 | 1 | 4 |
| Counterweight over a pulley, one side thick glass | 206 to 450 | 1 | 2 |
| Rack on two ropes, thin and middle glass under it | 213 to 922 | 2 | 4 |
| Thick glass tied back, to swing through three neighbours | 438 to 560 | 2 | 4 |
| The big one, with a single thin piece in its reach on each side | 638 to 742 | 5 | 2 and the big one |

- **The generator picks only what fits.** Each set piece works out its own width from the glass it was dealt, and 30 units stay free beside
  it. The big one and its two single pieces are in every room, beside four or five others. At their usual widths 43 mixes fit, and 35 of
  those free two or more pieces a bolt before any glass breaks other glass.
- **A rack is a wooden bar.** Burn one of its ropes and it tips, so what hangs from it slides together. Burn both and it lets go of
  everything. The bar itself hits nothing, and burns away before it reaches the floor.
- **No piece has the colour of one beside it,** so nothing next to the still looks like part of it.
- **16 to 20 pieces besides the big one,** about half thin, a quarter middle and a quarter thick.
- **Every foot starts at least 40 units above the hammer's line,** so nothing can be hit before it is brought down. Within that, glass
  hangs at every height. Four middle pieces have their feet between 660 and 750 units down, low enough to crack and carry on.
- **The first room is made by hand** from the same set pieces, with an obvious knot near the middle, and the big one once that exists.
  The first shot must already be a joy. `?seed=` skips it and starts with a generated room.
- **The game hangs whatever fits these rules,** with no trial shots, so the next run starts at once. The bot reports how many of 200
  rooms fall more than a quarter short of either of the first two rows below. If it is over one in ten, fix the recipe.

| The bot reports | Aim for |
|---|---|
| Pieces brought down or smashed by the aimer's bolt, leaving out the big one and its bolts | 2 or more |
| The best rope against a random one, leaving out the same, for each of the first three shots | at least twice as much |
| Bolts to clear the room | 8 to 12, three of them for the big one |
| Pieces left for the hammer | about 4, before the big one's chunks. The owner played rooms like that and found plenty to hammer |

The second row is for the first three shots because that is where the choice is: the last rope left always scores 1. Over a whole room it is
1.82, and the bot reports both.

## The run

How a run begins, and what the player sees after one, is now as `docs/slice-2.md` says under Between two runs. That replaces points 1, 4
and 5 here.

1. The page opens on a hung, swaying room. The first press starts the clock and also counts, as a bolt or a swing. Every later room
   starts with its clock running.
2. **It ends** when everything is smashed, when the player stops it, or when the clock runs out and everything loose has settled.
3. **Clearing the room** gets a flourish: every flame flares, the pile jumps, one chord. It takes under a second and never blocks a
   press.
4. The end shows how much was smashed, "14 of 19", for as long as the player likes. Presses in the room then make a small sound and
   do nothing else.
5. **Space, or one button that never moves, starts the next run at once and stops the current one,** except in the first second, so a
   double tap can't end a run by accident. The button must not also answer the Space key by itself.

**What counts.** The total is what was hung, the big one included. A piece counts when its body, and every thick part of it, is smashed: brick halves
and the big one's chunks must be broken, while necks, stoppers and rings are debris. After a stop the end shows at once and the room
keeps moving, so the count can still rise as falling glass lands.

**Settled** means slower than 45 units a second, and 3.4 seconds more to finish off whatever lies in reach. It never takes longer than
8 seconds after the clock runs out.

**Between runs** whatever was not smashed goes, and the broken glass stays. The pile stops growing at its cap, but that is only what
is drawn: all of it is counted.

**A hidden tab pauses everything.** The clock counts the rules' own steps, never wall time.

The last bulb gets no special rule. Its rope is lit as soon as the player aims near it, so it costs about three seconds. What does
get lost is a jar in the pile, so **whole or cracked glass is always drawn on top of the pile**, where it catches the light.

## The clock is the furnace

The bolts come out of the furnace, and its fire burns down over 40 seconds. No number is shown. When it goes out there are no more
bolts, and the hammer still works until everything loose has settled.

**The end must be obvious without looking at the furnace,** because the player is looking up at the ropes:

- For most of the run the fire sinks steadily. **Its height is the clock:** by the last 8 seconds the flames stand at a third of where they
  began. The room dims only a little with it, to 0.6 of the furnace's light.
- **In the last 8 seconds it gutters.** It drops low, then flares and sinks again and again, quicker towards the end, and the light on
  the whole back wall goes with it. Each flare throws the furnace's light right across the room, so bare wall is at least a quarter
  brighter than at the low point before it, on the far left too. The fire's roar breaks into a sputter.
- Then it goes out with a last puff of sparks, and only embers and moonlight are left.
- The pulses stay under three a second. With reduced motion the light steps down in stages instead, which
  also show on the left, and the sputter still plays.
- **Only the furnace's light falls.** The moonlight stays, and is bright enough on glass and ropes to play by, so they are as easy to
  see at the end as at the start.
- Broken glass feeds the bolts and never the burn-down, so smashing doesn't make a run longer.

## Light

**One description of the room's light, used by everything:** the high window, the furnace mouth, and up to eight moving flames. The
bolt always has one, and the newest burning rope ends share the rest; a flame that loses its place fades. Stone, metal, wood, rope
and glass each say only how they answer the light. In the toy, glass and tools have separate light code that puts the same window in
different places, and a flame lights neither.

The room is painted once, as surface direction and colour instead of a finished look, and lit as it is drawn. If that is too slow,
draw the moving flames' light at half size. **Budget: a frame under 8 ms of graphics time on the target laptop,** at the 95th
percentile on the P readout, while the big one lands. Take a first reading at the plain run, and the final one at the end of the slice.

**The check, on a real frame:** carry a flame past the hammer, a jar and the wall. All three brighten on the side facing it.

## Effects, sound and motion

- **The toy's effects come along:** the freeze on impact, slow motion once in a long chain, shake, ripple, splinters and dust. Freezes
  and slow motion slow the clock too. The rising score numbers don't.
- **Slow motion waits for the fifth hung piece in one chain.** Parts of the still and debris make the notes climb and don't count here,
  or the coil would spend it alone.
- **Thick glass flashes as it goes:** it lights up in its own colour for a few frames, with a white star where it was hit. The glow stays
  close to the piece and lights nothing else. The still's belly, as it lands, is the biggest. If other thick glass went within the last
  third of a second there are only splinters, and with reduced motion there is no flash and no star.
- **The toy's sounds come along as they are.** New ones are built from its parts: the bolt leaving, a miss, a puff of smoke, the fire guttering, a neck
  snapping, the big one breaking, the clear room's chord.
- **Reduced motion** doesn't start the rules until the first press, so the first room hangs still. Later rooms sway as usual. It drops shake, ripple, slow motion, embers and the pile's jump. The
  flourish becomes a slow brightening. Nothing the player needs to know is lost.
- **Words on screen:** the title until the first press, and the count at the end. The buttons and the words that teach are as
  `docs/slice-2.md` says under Between two runs.

## How it's checked

- **By the owner, three times.** One cracked jar and bottle, early. Then a whole run with plain drawing and the toy's sounds, before
  the rest is built on it. Then the finished slice: whether small glass should ever fly when hammered.
- **By the bot,** at the page's room size: the tables above, a sprayer against an aimer, and that no run gets stuck.
- **On the target laptop,** with P: 60 frames a second, inside the budget above. Numbers from a desktop graphics card don't count.
