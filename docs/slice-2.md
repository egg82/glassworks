# Slice 2: glass becomes the window

The second playable piece. It answers one question: **when a run ends, do you want one more?** Broken glass gathers in a
heap by the furnace, is melted into panes, and set in the round window. Each pane changes how you smash.

**Status: agreed by the owner, so its code can be written,** in the order under Build order. What is settled for the whole game is in
`docs/decisions.md`. Numbers are guesses until a bot or a player has tried them.

## In and out

| In | Out, and where it goes |
|---|---|
| Earning by weight, the heap, the window | The other workshop panes: slice 3 |
| Eleven panes, each in three parts, two of them traps and two with something inside | Crossbow, fourth burner: slice 3 |
| A second big one, a giant sheet of glass | Mirrors: the ballroom |
| A plain save in the browser | A save file to download, settings: slice 3 |
| The toy's sounds, and a click for the pane | Chosen sounds and ambience: slice 3 |
| A bot that earns and buys | The slow pour for a finished window: slice 3 |

## Where the player starts

**A new game starts with three small pieces and nothing else,** and its panes climb back up to a full room while adding new things to do. The
first run is over in about ten seconds.

| | Slice 1 | A new game |
|---|---|---|
| Burners | 5 | 3 |
| A burner comes back every | 1.5 s | 2 s |
| Broken glass gives heat back | some | none |
| Pieces in a room | 16 to 20 and the still | 2 or 3, all small |
| Colours of glass | 8 | 3 plain ones |
| Hammer | one swing a press | the same |

- **The very first room is hung by hand:** one bottle on one rope, low enough to live through its fall, so that the hammer has its moment, and two
  pieces tied to each other, so that there is a choice of rope.
- **Every pane that is begun after the first hangs one piece more,** whichever it is. More hooks and Big glass add to that. So nobody is left in
  thin rooms, and every pane is seen as a fuller room.
- Thick glass and the giant still come with Big glass. The first room with the still is as full as any other, so a pane never makes the next run pay less.
- How glass breaks, the fall and the hammer are never held back.

## Earning

- **One currency: glass, by weight.** Thin and middle glass is worth 3, thick 15, the still 40, a long tube 12. The first room holds about 9, and
  a full one about 150.
- **Only broken glass counts,** and it counts when it breaks. All of it can be spent as soon as the run is over.
- Clearing the room adds a tenth.

## Between two runs

- **The run ends in plain sight.** Large words say "All of it!", "The fire is out" or "Stopped", with the pieces broken and the glass earned.
  The broken glass flies to the heap, the furnace door falls shut, and the light drops.
- **There is one button:** "Next room", on a small brass plate at the upper right, under the glass to spend. It is in the same place at the window.
- **From the end of a run to the first shot of the next is under 1.5 seconds,** with one press. A press during a move skips it, and never
  costs a shot.
- What still hangs is drawn up into the dark, and the next room's glass comes down.
- **During a run the plate is gone.** Stop and sound are two small signs in a corner.

**A few words, each until the player has done it once:**

| When | Words |
|---|---|
| The first room has come down | "Click a rope to burn it", at a rope that glows |
| The first piece lies unbroken on the floor | "Click down here to swing the hammer" |
| A pane can be paid for, for the first time | "Click the window to choose a pane" |
| The first time at the window | "Choose a pane. It changes how you smash", and no pane is pointed out |

By touch they say "Tap".

## The heap

**The glass to spend lies in the room as a heap,** on the floor against the back wall, just left of the furnace. It can be seen from the room and
from the window.

- **When a run ends, the broken glass flies there by itself,** the nearest to the furnace first, and stays. The heap and the glass to spend grow
  together. It takes about 1.3 seconds and holds nobody up: the next run can start at once.
- **When a part of a pane is bought, its price slides off the heap into the fire.** The fire flares, and the hot pieces fly from there into the pane.
  Afterwards the heap is lower, also after the cheapest part.
- It always grows by what is earned and shrinks by what is spent, both plain to see. A large sum makes it wider and higher more and more slowly, and it
  stays below the window. With nothing to spend there is no heap.
- **During a run it is background:** dim, at the back, and never hit.
- What fell but didn't break shatters as it lands there, and pays nothing. Rope ends burn away.
- With reduced motion the glass on the floor fades and the heap grows where it lies, and a price fades from it.

## The window

**It is the big round window in the back wall** (`docs/decisions.md`). The player looks at it in every run, so it fills with colour where
they can see it.

- **Between runs one press brings the view in** until the window fills the screen, in under half a second. One press goes back.
- **Going there is the player's choice.** The view never moves by itself, and nothing in the room says which pane to take.
- **A pane that can be paid for glows faintly from behind,** in the room as well, so the player knows without looking for it.
- **Nothing stands in front of the window there.** What still hangs is gone, and pegs sink into the wall until the next room comes down.
- Any pane that touches one that is begun can be begun next. The first is the middle. All that can come next look equal.
- Pointing at a pane shows its name, one line on what it does, what its next part gives in numbers beside what it is now, and the price. On a touch
  screen the first tap does that and the second buys it.
- **A press on a pane only ever fills it.** Each trap has a small sign at the left edge, lit while it is up, and one press takes it down or puts it
  back. Once both the fireball and the piercing bolt are begun they have a sign each, and lighting one dims the other. Buying a part of a trap puts it up.
- **It fills with pieces of glass from the furnace** (`docs/decisions.md`). That takes about a second and never blocks a press.
- **During a run the set panes stay dim,** so nothing behind the glass is mistaken for something to hit.

## The first eleven panes

**Every pane fills in three parts.** The first gives the new thing, the second makes it stronger, and the third stronger still. So nearly every run
buys something, and the player chooses between going wide, for something new, and going deep, for more of what they like.

| Pane | Where | What it does | First part | Second | Third |
|---|---|---|---|---|---|
| **More hooks** | the middle | More glass hangs in each room | 2 pieces more | 4 | 6 |
| **Pegs** | petal | Iron pegs in the wall. One goes off when glass touches it, with a small bang that breaks thin glass close by and cracks more | up to 3 pegs | up to 6 | a wider bang |
| **Steady arm** | petal | Hold to keep swinging the hammer | a blow every 0.3 s | 0.2 s | 0.12 s |
| **Fireball** | petal | A bolt that parts every rope in a small circle, round the place it is aimed at | 60 units | 90 | 120 |
| **Big glass** | petal | Thick glass hangs in the rooms | jars and demijohns | more of them, bricks too, and a piece more | something giant in every room, the still or the sheet, and 2 pieces more |
| **Steel balls** | petal | Some jars hold them. Break one, and throw them at anything, hanging glass too | for 3 s | for 5 s | every jar holds them |
| **Hotter fire** | petal | Burners come back sooner than every 2 s | 1.6 s | 1.3 s | 1 s |
| **Spikes** | behind Pegs | A strip of floor that shatters what lands on it | 300 units wide | 500 | 700 |
| **Shockwave** | behind Steady arm | A blow on the floor sends out a ring that throws up what lies near it | 400 units each way | 640 | 850 |
| **Piercing bolt** | behind Steel balls | A bolt that goes on through a row of ropes. Wear this or the fireball | 200 units further | 350 | 500 |
| **Lamp oil** | behind Hotter fire | Oil lamps hang in the rooms. Light one, and its flare parts the ropes near it | 160 units | 240 | 320 |

- **The first part comes after the first run, for anybody who breaks two of its three pieces,** and the very next room is seen to be fuller.
- **A pane's neighbours open with its first part.** Finishing the window needs all of it.
- **Each part sends its own glass into the pane,** works at once, and takes about a second. Only the third snaps home and rings.
- **A part must be seen or felt in the next run.** If a player can't tell it is there, its step is made bigger. How long a bot's run takes doesn't
  say whether that is so.
- **Any trap can be taken down again,** so nobody has to watch the room play for them.
- **The giant still is for the player.** Pegs stand clear of it, or they would finish it in most rooms.
- Steady arm can be held or switched on and off, for tired hands. Switched on, the hammer swings by itself wherever there is glass in its reach.
- Steel balls brings a jar of its own while there is no Big glass.
- Traps place themselves, in a spot that always leaves work for the hammer. Moving them comes later.
- Everything is data on the six bases in `docs/systems.md`. A pane that needs a rule of its own is the wrong pane.

### More to smash with every pane

**Each pane that is begun also lets something new into the rooms:** a new way to hang glass, a new kind of it, or both, and most bring a colour. The next
room is certain to have the newcomers of the pane that was begun last. Where two new ways to hang wait, one of them comes in
the room after. A small room that has to show one may make do with a single peg. Nothing announces it.

After that, a third of the rooms have a way to hang that a pane brought. With two of those it is half, and with three or more, two in
three. Which one is an even choice. As many rooms are sure of a kind of glass that a pane brought. One that hung in the last room rests while another
fits, and so does one that needs more pieces than the room has, or thick glass before there is any.

A way to hang and a kind of glass can come with the same pane, and share its first room where both fit:

| After pane | Way to hang | Glass |
|---|---|---|
| 1 | Garland | |
| 2 | Mobile | Hourglass |
| 3 | Clash | Paperweight |
| 4 | Two racks | Lantern |
| 5 | | Coil |
| 6 | Level | Long tube |
| 7 | Ladder | Snowflakes |
| 8 | | Nest |
| 9 | Curtain | |
| 10 | | Oil lamp |

| Way to hang | What parting a rope does |
|---|---|
| **Garland:** four pieces along one slack rope between two hooks | Part an end, and the line whips across into what hangs there. What is left of it often hangs low enough for the hammer |
| **Mobile:** a bar on an iron chain, which fire can't part, with one thick piece on one side and small glass on the other | Take one side off, and the other sinks and swings |
| **Clash:** two thick pieces held apart, with small glass between them, on ropes that meet at a ring | Part both at once, and they meet in the middle and crack. Then the ring drops them |
| **Two racks,** one under the other | The glass of the upper one falls onto the glass of the lower, and both break. Part a lower rope first, and more goes |
| **Level:** a long tube on two ropes, with a small piece at each end. It never shares a room with a garland or a clash, so that the pegs keep their places | Part one, and the tube swings down on the other into the piece on that side. Part both, and it bursts on the floor, often all but a length or two |
| **Ladder:** three glass rods as rungs between two ropes | Take both ropes with one shot, and that rung and all below it fall and burst on the floor. Take one, and it only tips and hangs on |
| **Curtain:** five small pieces in a row on ropes close together, by turns high and low | A plain bolt takes one, a fireball three, and a piercing bolt most of them |

| Glass | How it goes |
|---|---|
| **Hourglass** | Snaps at the waist, and both halves fall by themselves |
| **Coil,** as on the still | Goes ring by ring, away from the hit |
| **Long tube** | Four lengths that look like one. A blow that would crack it snaps it at the joint nearest to where it lands, and both sides stay glass, on whatever rope still holds them. The floor and the hammer break its lengths as they would any glass, and a single length just breaks. It pays once, when the last one does |
| **Nest** | Three bottles, one inside another, each in a colour of its own. What breaks the outer one lets the next out whole, and it falls on or flies on. One blow never takes two of them, however hard. A fall takes the outer one, and nearly always leaves the other two for the hammer. It pays once, when the last one breaks |
| **Lantern** | Its handle comes off first and stays on the rope |
| **Oil lamp** | The thin chimney pops, and the heavy foot falls on. Fire that is aimed at it lights it instead (see Oil lamps) |
| **Snowflakes** | Small, flat and clear, two or three on a fine thread that fire doesn't part, close beside what hangs. Any touch sets one off with a small bang, and that sets off the next. They pay nothing, and never keep a room open. After their first room they are in about every second one |
| **Paperweight** | A small solid ball, the heaviest for its size. The hammer drives it across the floor through other glass. It stands two blows, cracking further with each, and the third finishes it. It never hangs in a clash |

They are data on Hanging and Breaking, like those there now. One that needs a rule of its own is the wrong one. The long tube is an
exception made on purpose: its one field, `snaps`, is for any glass made of joined parts. So is the nest, whose field `holds` is for any glass that
stands whole inside another.

**Colours come with the panes too.** A new game has three plain ones: pale sea blue, bottle green and straw. The eleven panes
share eight more. A pane that is begun adds its colour, unless it is there already, on two pieces in the next room, so the rooms go from plain bottles to jewels as the window fills.

- Neighbours never have the same colour, and none hangs twice while another that the player has could hang there.
- The big one never hangs in a plain colour.

### Where this order comes from

Reviews, guides and developer posts for about a dozen short upgrade games and smashing games. **It is thin:** a few top-rated reviews
a game, and no full list of first upgrades for any of them. So it gives hints, and the owner's play decides.

- Upgrades too small to notice are what players call filler (Peggle, Smashing Bottles, Tower Wizard, Astro Prospector). So the small
  panes are big steps, and few.
- Players like the start and tire later, once their own power or the automation leaves them watching (Nodebuster, Digseum, Keep on
  Mining, To The Core). So traps earn under half and can be taken down.
- One player of Keep on Mining asked for new abilities to be spread out more. So the two things found inside glass are in different parts of the window.
- Nothing found supports dropping any of them.

The sections below give the numbers of a pane's second part.

## Steel balls

- **While they last, a press in the upper part throws one** where the pointer is, in place of the bolt. It costs no heat. Five seconds, then
  the bolt is back.
- **It is the one time hanging glass can be hit directly,** which is why it is short and comes out of a jar. If it lasted, the ropes
  would stop mattering.
- **A small, fast, heavy thing breaks glass its own way.** It punches through thin and middle glass and flies on, leaves a hole with
  cracks running out from it in a big sheet, and only cracks thick glass.
- It follows the one breaking rule: a ball is a small heavy body moving fast.
- **The burners show the time left.** The balls fly from the jar into the burners' places, one to a burner, and sink into the cups one by
  one, the topmost first. The pace is the same however many are thrown, because the row counts time. The last is gone as the bolt comes back.

## Spikes

- **A strip of floor about a fifth of the room wide.** It lies under a jar, a demijohn or a brick, a different place in each room, and never
  under the big one. So one of them is an easy drop, and anything else has to be swung, thrown or driven there. In at least nine rooms of ten,
  parting what holds that piece and touching nothing else shatters it on the points.
- **Glass meets the points,** which stand high enough to show above a deep pile. Most of a landing's speed goes into the glass, nearly three times what the floor passes on.
- **Any glass shatters on them** from where it hangs. That is what they are for with thick glass, which the bare floor only cracks. From low
  down thick glass still only cracks, and cracked it goes far more easily, so a jar that was hit once is worth hammering onto them.
- They save a brisk player few hammer blows, because only about a tenth of those go to thick glass that hangs over the strip. A slower player saves more.
- **A paperweight loses one blow for each hard landing,** and none for lying there.
- What lives lies on the points as it would on the floor, in reach of the hammer. Glass driven into their side is hit as hard.
- **They sink into the floor when the run ends,** and let down what lies on them without a knock, before the glass flies to the heap.
- With pegs up, the two traps break about a fifth of a quick player's glass, by worth, and about a third of a beginner's. They do nothing until a rope is parted.

## Piercing bolt

- **It flies to what it was aimed at, and goes on along the same line,** about a seventh of the room further, parting every rope and knot it
  crosses there. Ropes on the way to its target are left alone, so the player chooses where the line begins.
- **All of it can be seen before the press:** every rope it will part is lit, and a line shows where it goes on and where it stops.
- **It is for a careful hand, and the fireball for a hasty one,** because a fireball goes off wherever it lands. In the same rooms after nine
  panes, the best first shot is better with the piercing bolt more often, and a beginner's run is over sooner with the fireball more often.
- It takes its first rope from a little further off than a plain bolt does. Without that a beginner did worse with it in two rooms of three.
- **One of the two is worn.** Setting the pane wears it. Pressing either at the window wears that one, and the other stays set, and dim.

## Oil lamps

- **They hang from the Lamp oil pane on,** and every one holds oil: one or two in the first room after it, and later in about two rooms of three.
- **Fire lights the oil, and breaking the lamp doesn't.** Broken glass is nearly always down on the floor, where there is no rope to burn.
- **A lamp is lit by fire that is aimed at it:** a bolt, a fireball's circle, or the line on which a piercing bolt goes on. A bolt on its way
  elsewhere passes in front of it, as it does with ropes.
- **It flares at once:** every rope and knot in a circle round it parts, and any other lamp in there flares too. No glass breaks from it.
- **So a bolt is spent on a rope, or on the lamp and what hangs round it.** In real rooms the lamp is the best first shot in about one room of four
  that have one. No shot through a lamp takes half of a room's ropes.
- **All of it can be seen before the press:** the circle of each lamp that will flare, and every rope that will go.
- The oil glows a little through the glass, and soot is left once it has burnt.

## The giant sheet

The big one is meant to be different every time (`docs/decisions.md`), and so far there is only the still.

- **A sheet of window glass wider than the whole still,** in an iron frame on two ropes. Rooms hang one or the other.
- **It strikes what it swings into.** With one rope gone it swings round, and its frame breaks thin glass in its way, cracks thicker glass
  and shoves the rest along.
- **It breaks where it is hit and the rest hangs on.** A swinging jar or a steel ball leaves a hole with cracks around it. Each further
  hit takes out more, until what is left falls out of the frame in great plates.
- Drop it whole and it is the widest smash in the game: it parts into great plates, and they burst one after another from the floor up,
  in about half a second.
- It is the first flat glass. The greenhouse roof and the ballroom's mirrors are made from the same thing later.

## Prices

**The very first part is the same for everybody, and after it all that can come next costs about the same.** So the player takes what they want, and not
what they can pay for first.

- **A price goes by how much glass is in the window already,** not by which pane it is. So all prices go up a step with each part that is bought.
- **The parts of one pane cost 3 : 4 : 5.** More hooks and Big glass cost a fifth more than the others, because they fill the rooms.
- A part takes about 0.7 runs to earn.
- Prices are worked out from bot runs and never typed in by hand. Changing the pace means changing that number.

## Saving

Panes and their parts, which traps are down, and the glass to spend are kept in the browser after every run, by name. Nobody should lose 20 minutes to a closed
tab. The first save format is thrown away without regret if it has to change
before the game is shared.

The save also says how the game went: how long each run took, how long passed before it, and after which run each pane was set. P shows it.
It never leaves the browser, and time with the page hidden isn't counted.

## Build order

1. **A toy of the window:** ten panes, prices that don't matter, and two or three ways for a pane to click home. It answers whether
   choosing and setting a pane feels good, which nothing has tested yet.
2. Earning, the way from broken glass to the window, and the save.
3. The window in the room, with the first three panes. **The owner plays it here,** before the rest is built.
4. The other panes, one at a time, and the giant sheet.

## How it's checked

- **By the owner, three times:** the toy, the first three panes, and all eleven. After the last: did you stop because you were done, or
  because we asked?
- **By the bot:** the pace against the table; that a quick player who often misses, with about half a second between shots, stands idle
  (no bolt ready, and nothing in the hammer's reach) for no more than about a fifth of a run; that each part of the
  hotter fire makes that clearly less; that a quick run and a full one earn about the same a minute, within a tenth; that traps
  take under half of the glass by worth with every pane full; and that neither the fireball nor the piercing bolt is always the better one.
