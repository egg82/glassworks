# Slice 1: one room, nothing unlocked

The first playable piece of the game. It answers one question: **is a run fun with nothing unlocked?** The rest of the game is in
`docs/design.md`, and what is settled is in `docs/decisions.md`. Numbers here are where to start, and most of them came from
running the rules of `toys/ropes`. Change one when play says so, and change it here too.

It is finished when the owner has played it on the target laptop, with sound, beside `toys/ropes`, and the fall and the break are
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

Sizes are in room units. The page keeps the room's area at 3.4 million square units and fits it to the window's shape, as the toy
does, so a common laptop window is about 2460 by 1383. **Bots play at that size.** The toy's bot played 1600 by 900, where falls are
shorter, so its percentages don't apply.

Gravity is 2100 units per second squared. A fall from the hanging glass to the floor takes about a second.

## Bolt

- **One press in the upper part fires one bolt.** It flies from the furnace mouth to the pointer in 80 to 120 ms, long enough to be
  seen.
- **It parts one support:** the nearest rope or knot within 40 units of the pointer. While the pointer is up there, whatever the
  bolt would take is lit. On a touch screen it lights when the finger lands.
- **A knot is where several ropes meet.** Burn it and all of them let go.
- **It passes in front of glass and warms it.** The glass glows for a moment and is not harmed: fire softens glass, it doesn't
  smash it.
- **A miss** splashes embers on the wall, and costs a bolt.
- **Holding does nothing more.** Each shot is a choice.

The developer switch replaces the bolt with the toy's drawn streak, in the same rooms. The owner's praise was for the streak, so
both get played.

## Heat

**Five quick shots, then a breath.** Heat is there to stop spraying, and somebody who aims should never notice it.

- Five bolts, shown as five pilot flames. Every run starts full.
- One comes back every 1.5 seconds.
- Broken glass gives some back: 0.25 for thin and middle glass, 0.75 for thick. Each further break within a second adds 0.1, up to
  double.
- Pressing with no flame lit coughs a few sparks at once, with a sound. Nothing is ever silently ignored.

The bot checks it: a player who sprays should do clearly worse than one who aims. If not, raise the cost of a miss first.

## Hammer

- **One press in the lower 42% of the room swings it once**, at most 3.6 times a second. A press during a swing is kept and used
  next.
- The tool is chosen at the moment of the press, by where the pointer is.
- **Anything that dips below the line can be hit,** even if it still hangs.
- The head is about as wide as a jar, sized to the room.
- **Where it lands matters.** Pointer inside the glass is a full blow. Outside it but within the toy's 92 units of help is a clip,
  which is weaker.

## Glass

**One rule for every piece.** A hit is the change of speed it forces on a piece, in units per second. Each piece has a toughness.

- **At or above its toughness,** it shatters.
- **From 0.42 of it upward,** it cracks, loses some toughness, and is thrown the way it was hit.
- **Below that,** nothing. Glass resting against glass never wears away.

Glass that hits glass applies this to both. Because the measure is change of speed, weight does the rest: two bulbs both pop, and a
jar pops a bulb and carries on.

| Class | Toughness | Falling to the floor | Under the hammer | Kinds |
|---|---|---|---|---|
| Thin | 340 to 430 | Always shatters | Always shatters, even from a clip | Bulb, flask, wine glass, fishing float, a string of vials |
| Middle | about 550 | Shatters if it hung in the top third of the room, cracks if it hung lower | Shatters | Bottle, decanter, lamp chimney, long-spouted retort |
| Thick | about 900 | Cracks and bounces | A full blow on cracked, lying glass finishes it. In the air it flies | Jar, demijohn, glass brick |

The floor passes on 0.31 of the landing speed, about 635 for the longest falls. A single bottle at toughness 550, dropped in the
toy's rules, shattered every time from high up and only cracked from low down.

**How they break differs, so the kinds are more than outlines:**

- **Pop:** thin glass, into fine bits.
- **Come apart:** middle glass loses a part first. The bottle's neck snaps, the decanter's stopper flies, the chimney breaks into
  rings.
- **Burst:** thick glass cracks where it was hit, then goes all at once.
- **Split:** the glass brick breaks in two, and each half shatters.

Eight colours, against the toy's four. **Nine kinds make the slice playable;** the retort, the lamp chimney and the string of vials
come last and never hold it up.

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

A giant demijohn, about two and a half times a jar, on four ropes with no knot: four bolts.

- Each cut drops a corner, and it swings into its neighbours.
- **A corner dropping should break something nearly every time,** because four bolts is a third of the room's. The bot counts it. If
  it falls short, hang it on three ropes.
- It is made of parts fixed in advance (neck, shoulder, belly, base), each with its own toughness, so a hit in the air can knock the
  neck off.
- Landing always breaks it into four to six chunks of ordinary thick glass, which are left for the hammer.
- Sound drops for a moment as its last rope goes.

## Rooms are puzzles

In the toy's rooms a bolt would free one piece on average, and 27% of bolts would free nothing. That is a shot per bottle, with
nothing to choose. So slice 1 hangs new rooms, from a seed, out of these: chains of three, a rack on two ropes with bottles under it,
a jar tied back so it swings through its neighbours, a counterweight over a pulley, and knots.

The bot reports these. They are targets for the rooms, not tests:

| | Aim for |
|---|---|
| Pieces hanging | about 18, and the big one |
| Pieces freed by a well-chosen bolt | 2 or more |
| The best rope against a random one | frees at least twice as much |
| Bolts to clear the room | about 12, four of them for the big one |
| Pieces left for the hammer | 4 to 6, before the big one's chunks |

## The run

1. The page opens on a hung, swaying room. The first press starts the clock and also counts, as a bolt or a swing.
2. **It ends** when everything is smashed, when 40 seconds are up, or when the player stops it. What is still falling counts.
3. Clearing the room gets a flourish: every flame flares, the pile jumps, one chord. It takes under a second and never blocks a press.
4. The end shows how much was smashed, "14 of 18", for as long as the player likes.
5. Space, or a button that never moves, starts the next run at once. During a run the same key stops it,
   except in the first second, so a double tap can't end a run by accident.

The last bulb gets no special rule. Its rope is lit as soon as the player aims near it, so it costs about three seconds. What does
get lost is a jar in the pile, so **whole or cracked glass is always drawn on top of the pile**, where it catches the light. The pile
stops growing at a cap, but that is only what is drawn: all of it is counted.

## The clock is the furnace

**Waiting on the owner.** The fire burns down over the 40 seconds, and the room dims with it. No number is shown. When it dies there
are no more bolts; the hammer still works until everything loose has settled, and then the run ends.

- **Only the room dims.** Glass and ropes stay as easy to see at the end as at the start.
- Broken glass feeds the bolts and never the burn-down, so smashing doesn't make a run longer.

If the answer is no, a plain 40 second clock does the same job.

## Light

**One description of the room's light, used by everything:** the high window, the furnace at the foot, and up to eight moving flames
(the bolt and burning rope ends). Stone, metal, wood, rope and glass each say only how they answer it. In the toy, glass and tools
have separate light code that puts the same window in different places, and a flame lights neither.

The room is painted once, as surface direction and colour instead of a finished look, and lit as it is drawn. If that is too slow,
draw the moving flames' light at half size. **Budget: a whole frame under 8 ms of graphics time on the target laptop, in the busiest
second.** The toy takes about 5.

**The check, on a real frame:** carry a flame past the hammer, a jar and the wall. All three brighten on the side facing it.

## How it's checked

- **By the owner, playing.** Bolt against streak; the hammer's share; whether small glass should ever fly when hammered.
- **By the bot,** at the page's room size: the tables above, a sprayer against an aimer, and that no run gets stuck.
- **On the target laptop,** with P: 60 frames a second, inside the budget above. Numbers from a desktop graphics card don't count.
