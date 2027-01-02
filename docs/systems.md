# Systems

The inventory an agent checks before building something new (`CLAUDE.md`, the fit pass): what kind of thing is this, and which
row below already answers that question? Extend or combine that system; add a row only when none fits, and say why in the
issue's "Fits into:" line. Update this file in the change that adds, merges or retires a system.

A row is planned until the inventory at the end names its code. The toys are not systems.

## The idea: six bases, and everything else is built from them

A tool, trap, object, power-up, place or upgrade is **data that uses these six**, never a system of its own.

| Base | The question it answers | What it knows |
|---|---|---|
| **Hanging** | What holds this up, and what lets it go? | Supports (rope, chain, tie, pulley, glass joint), and what frees each kind |
| **Moving** | Which way is it pushed, and what does it land on? | Forces (gravity, push, sway, time) and surfaces (hard, soft, springy, water) |
| **Breaking** | How hard was the hit, and what does it do to this glass? | Toughness of each part; crack, break off here, pop, fly |
| **Acting** | What happened, where, and to what? | One sentence: **when, in what shape, do what** |
| **Paying** | What was that worth, and when is the next shot ready? | Weight, chains, heat, the pile |
| **Unlocking** | What can I have next? | Panes, neighbours, prices |

### Acting is one sentence

- **When:** the player clicks, holds or drags; glass crosses, lands or touches; something breaks; a clock ticks; always.
- **Shape:** point, circle, ring, line, sweep, cone, everywhere, or a hop from piece to piece.
- **Do:** free a support, hit glass, push it, or put a *change* on something.

The three are independent, so any combination is allowed, and an empty one is an idea for free.

### A change alters a base, for as long as it lasts

| Lasts | What it is | Example |
|---|---|---|
| For good | a pane | the hammer reaches higher |
| While you are there | a place's twist | the floor is soft |
| A few seconds | what was inside | time runs slow |

Changes stack in a fixed order, and each names the one value it alters. Nothing asks which place or power-up is active: it reads
the value.

The values a pane can alter are the kit, in `src/data/kit.ts`. A run is started with one and carries it in the world.

### Every idea so far, sorted

| Idea | Base | As data |
|---|---|---|
| Bolt, piercing bolt, fireball, jumping fire, streak | Acting | click or drag; point, line, circle, hop, drawn line; frees rope |
| Hammer, shockwave | Acting | click or hold; circle, ring; hits glass, within reach |
| Crossbow | Acting | glass crosses its line; line; hits |
| Saw, pendulum blade, tesla coil | Acting | always or on a clock; circle, sweep, hop; hits |
| Fan, spring fist | Acting | always, or glass crosses; cone, line; pushes |
| Pegs | Moving, Acting | a hard surface; glass touches it; circle; hits |
| Spikes, trampoline, rolling press | Moving | surfaces: very hard, springy, moving |
| Swinging hammer | Moving | a heavy hard surface on a support |
| Oil lamp | Acting | fire lights it; circle; frees rope |
| A bell, lightning, fireflies | Acting | it breaks; everywhere, hop, a few points; hits, or frees rope |
| Hourglass, quicksilver, steel marbles | a change | time slows; the hammer hits twice; fire hits glass instead of rope |
| More hooks, hotter fire | a change | how much hangs; heat |
| Drifting panes, rolling floats, popping bulbs | Moving, Breaking | shape, drag and toughness of an object |
| Prince Rupert's drop | Breaking | one part very tough, the tail fragile; when it breaks, circle, hits hard |
| Counterweights, tied pieces, the big one | Hanging | several supports; what freeing one does to the rest |
| Soft floor, pond | a change to Moving | the floor's surface |
| Storm | a change to Moving | a sideways force that swings back and forth |
| Everything in balance | a change to Hanging | supports come in pairs over pulleys |
| Smashing a mirror | a change to Breaking | the next seven pieces break at a touch |

**A trap is a real surface at the height it is drawn.** Glass breaks or sticks at the points of the spikes, where the player sees
it touch. In `toys/twists` with the soft floor, glass seemed to pass through them.

The furnace drawing the glass in, the pour and the ending are scenes between runs, not part of these six.

**Tried and left out:** fire that bounces off mirrors. It was the only idea that needed lines to bend, and it added little when a
line can be drawn anywhere.

**When something new doesn't fit,** change the idea until it does. Widen a base only when several ideas need the same thing.

## What counts as a system

All four hold; everything else is a plain import.

1. **Many callers, across packages.** One caller is a function call.
2. **One question, behind a narrow interface.** If the interface keeps widening, it is two systems.
3. **A second implementation is plausible.** An A/B variant, a Null Object, a fast stand-in for tests.
4. **It owns a policy or state**, not a data shape.

## Inventory

Filled in as code lands. The six bases above are the plan.

| System | Owns (the question it answers) | Where | Pattern | Who asks, how |
|---|---|---|---|---|
| Hanging | What holds this up, and what lets it go? Ropes, iron chains and fine wire (which fire doesn't part), knots, rings, racks, wheels, hooks and glass joints. `coming.ts` takes a room that hangs up out of sight, from where it falls in, and for that time nothing can be harmed. `helping.ts` hangs the second helping during the run, a bit in every step, brings it in once the room is cleared in time, and keeps a press that comes before it is caught. It also hangs the rooms: `sets.ts` has the set pieces, `puzzle-room.ts` picks and places them, `widths.ts` says which fit side by side, `turns.ts` says whose room it is: each new kind of glass (`NEW_GLASS`) and the plain workshop take one in every round, and `leads` in the world has the name. Once three are begun, each of their rooms has one of the others as its guest, which brings its pieces but no way to hang: cups, crystal or one anvil, where there is a place for it; `place-pegs.ts` finds room for the pegs, `place-spikes.ts` lays the strip of spikes under a thick piece, `place-fizz.ts` puts corked bottles in the place of small pieces, `bottle-rack.ts` hangs three in a wooden rack, `place-milk.ts` makes a plain bottle the milk in a room that is already made, never two rooms running, `place-rockets.ts` puts the rockets in one of its plain bottles, which it deals for them, `place-crystal.ts` hangs crystal far apart in the place of plain glass and gives pale glass beside it a colour, never two rooms running, `place-anvil.ts` hangs the anvils over a row of glass where it can, for which their room is hung from a set piece with a `tower`, `place-cups.ts` deals teacups to places for thin glass, `plank.ts` has the two ways to hang china (`china` in `sets.ts` says how much of it the kit must have), and `place-flakes.ts` hangs snowflakes on wire beside what hangs, clear of glass and pegs, in a room that is already made. What is in a kind of glass is its `liquid` in `src/data/glass.ts`, which no rule reads. A kind with `own` comes in that colour only, and one that is `placed` is never dealt. A set piece marked `big` is the big one: a room has one of them or none, drawn apart from the room's own dice. A set piece or a kind of glass with `after` turns up once that many panes are set, and the first room after that pane has it. Some jars hold steel balls once that pane is set, and then every first room after a pane has one. The second helping hangs no rockets and no anvil | `src/rules/hanging/`, numbers in `src/data/rooms.ts` | Constraint rows, solved with the contacts | The step solves them; acting calls `part` and `undo`. A joint snaps by itself in the step when it is jerked, save one that a break can run along to an arm, and those of glass that `snaps` |
| Breaking | How hard was the hit, and what does it do to this glass? | `src/rules/breaking/` | One rule, numbers in data. Each class has its way of going (`WAYS`). A kind can shed a part at its first crack, come apart into others, let out what stands whole inside it (`holds`), run on into what is joined to it, or stand a number of blows, which spikes use up only when they hit hard. A kind that `goesOff`, as snowflakes do, breaks at a touch and goes off with a bang. The bang is in `blast.ts` and pegs have it too: it hits all glass near it, and the snowflakes it sets off go one by one. Once the rest of a room is gone, its snowflakes go off by themselves. A kind that `rings`, which is crystal, sends out a ring as it breaks (`ring.ts`, numbers in `src/data/crystal.ts`): that breaks all other crystal as it gets there, one piece at a time, and once the kit has `hums`, thin glass close by. A part that is `notGlass` is never cracked, broken, aimed at, waited for or taken to the heap. Glass that `snaps` breaks only on the floor, on spikes or under the hammer while it is joined to more: any other blow that would crack it takes the nearest joint, and nothing else does. Flat glass (`flat`) has a mesh in a frame, `held.ts`: `flat.ts` breaks it where it is hit, by `src/data/flat.ts`, and `plates.ts` moves and bursts what comes out of it. `src/draw/flat/` draws it, and adds only looks. What meets it asks the mesh, in `src/rules/moving/flat.ts`. As it swings or falls, its iron frame hits what it runs into as any glass does. Emptied, its frame is a rack | Contacts (a steel ball's too), wheels and tools call `hit`. A broken jar of balls calls `spill`, and a broken bottle of rockets `launch`. Drawing builds a sheet of cracks from a piece's marks: a `StripSheet` for the kinds in `STRIPS`, which go in two beats (`src/draw/beats.ts`), and a `CrackSheet` for the rest |
| Light | What light falls here, and what is mirrored here? | `src/draw/shaders/library.ts`, numbers in `src/data/light.ts` | One shared block that every program reads | Every material calls `lightOn` and `shineOn`; glass also mirrors the same lights. What stands in a piece of glass is drawn with `inside`, a step of `Stage.begin`, into the picture the glass bends, and nowhere else |
| Moving | Which way is it pushed, and what does it land on? | `src/rules/moving/`; a peg that is touched goes off in `pegs.ts`, with its numbers in `src/data/pegs.ts` and the kit; the strip of spikes is one more surface, in `spikes.ts`, which also raises and sinks it; a thrown steel ball is a weight with an outline, and `balls.ts` says what it meets and when it is gone; a kind that `smashes`, which is the anvil, goes through all glass and breaks it, tears a plank of china from the nearer of its ropes, and lands dead (`smash.ts`, numbers in `src/data/anvil.ts`), and once the kit has `thuds` it sends the shockwave's ring along the floor; `stand.ts` takes china along with the board it stands on, and lets it slide off in turn once that leans (numbers in `src/data/china.ts`) | Fixed step over plain data. A bang is a hit by the one breaking rule | The loop and the bot call `step` in `src/rules/step.ts` |
| Acting | What happened, where, and to what? The bolt, the fireball, the drawn streak, the steel balls and the hammer: what a press would take, and what it does | `src/rules/acting/` | One file a tool, numbers in data, plain state in the world | A press goes to `step`, which picks the tool by where it is, by whether there are balls to throw (`world.steel.left`, in steps) and by `world.fire`, and so do the places a stroke is drawn to, and where the hammer is held down. How hard the hammer's own blow is, and how fast it throws what survives, is in the kit: a hit by the one breaking rule still. The page lights what `catches` and `ropesOf` return, and draws each bolt at `headOf`. A corked bottle goes off in place of cracking, and `fizz.ts` pushes it about until it bursts (numbers in `src/data/fizz.ts`). A piercing bolt goes on past its target in `pierce.ts`, by the line rule it shares with the streak (`line.ts`), and `goesOn` says where to. An oil lamp is something fire can take, like a rope or a knot (`lamps.ts`), and goes off as a fireball does. Rockets (`rockets.ts`, numbers in `src/data/rockets.ts`) take no press: each picks a piece that hangs, flies there and hits it, and leaves alone what came down after it had left. The crossbow (`crossbow.ts`, numbers in `src/data/crossbow.ts`) takes none either: it waits until a rope has parted, shoots at loose glass that falls past it, and its bolt parts every rope it crosses, by the line rule. While there are balls to throw, `src/draw/steel.ts` stands a row of them in the burners' places, which sink one by one with the time that is left |
| Unlocking | What can I have next? The panes, which touch, what is paid for one, which traps are taken down, and which of the panes that are `worn` in one place is worn | `src/rules/unlocking/`, the panes and their prices in `src/data/panes.ts` | Pure functions over the save | `Game` calls `setPane` (a press on a pane) and `turnPane` (a press on a sign beside the sound button, at the window), and hangs each room with `kitFrom` the save. `src/app/visit.ts` takes the player to the window; `src/draw/window/` draws it and says when each piece lands, and `src/sound/panes.ts` plays that |
| Paying | What was that worth, and when is the next shot ready? Heat, the chain count, and what a run has earned | `src/rules/paying/`, numbers in `src/data/bolt.ts`, `src/data/worth.ts` and the kit | A few numbers in the world | Acting calls `spend`, breaking calls `payFor` and `worthOf`, and the chain count goes out on `shattered` |
| The run | Has it begun, is the fire still lit, and is it over? The clock, the count, and what ends it | `src/rules/run.ts`, numbers in `src/data/run.ts` | A few fields in the world | The step calls `takePress` and `tend`; the page calls `stop`; `fireAt` says how bright the furnace is for the light and the roar |
| The loop | Which scene is the player in, and what comes next? Before the first run, on the way in, in a run, or after one. When the furnace door opens and shuts, when the glass and the pegs come and go, and when the clock may start | `src/app/loop.ts`; `guide.ts` says when the words come, `words.ts` puts them on the page, and `signs.ts` has the buttons and the counts | One object with a phase and its seconds. It draws nothing and changes no rule | The page calls `goIn`, `skip`, `end` and `advance` and gives it two things to do: hang the next room, and start the clock. Drawing and sound read `door`, `up`, `pegs` and `flames` |
| The look | Which room of the house is this, and how does it turn into the next? The walls, the furniture, and the new glass that brings them. Only for looks | The table is in `src/data/looks.ts`, the walls in `src/data/walls.ts`, the furniture in `src/data/furniture.ts`. `src/rules/hanging/looks.ts` picks by the name of the new glass that leads the room, and `src/app/looks.ts` makes the change | A row of data for each look. The change goes by one number, how much light the lamps give: the room is painted again while that is 0 | The loop asks for the look as it opens the next room, and the glass waits as long as it says. The page calls `advance` and `draw` every frame, and `fetch` with the looks that the panes can bring |
| The heap | Where is the glass there is to spend, and how does it get there and go? Only for looks: the save has the amount | `src/draw/draught.ts` takes the broken glass from the floor to it after a run, `src/draw/heap.ts` keeps its shards and lets a price slide into the fire; numbers in `src/data/pile.ts` | Shards kept from the innermost to the outermost, painted once and lit every frame, as the pile on the floor is | The page calls `begin` when a run is over, `leave` and `arrive` around the next room, and `heap.advance` with the glass to spend every frame |
| Spills | What has run out of glass with a liquid in it, and where does it lie? Only for looks, and gone before the next room hangs | `src/draw/spills.ts` says where it all is, `src/draw/wet.ts` and `src/draw/shaders/wet.ts` draw it | Ellipses that overlap as one: on the floor and walls by their order, in the air by adding up | It hears `shattered` and sees which glass is `cracked`; the page calls `advance` every frame, and `clear` when the next room hangs. Each `Liquid` lies and flies by itself, in its own colour, and the `snow` in one flies and lies as flakes (`src/draw/globe-snow.ts`). What is still in glass is drawn with `inside` |
| The save | What is kept between visits, and can it still be read? | `src/rules/paying/saved.ts` reads it, `src/app/keep.ts` puts it in the browser | Plain fields, by name. A field a save lacks gets what a new game has | The page calls `load` once, and `save` every frame once a run is over. `Game` says what to keep. `src/app/stopwatch.ts` times the runs for it, and `pace.ts` writes them out for P |
| Sound | What is heard when that happens? Buffers synthesised once, and a few voices built live | `src/sound/` | Listens to the rules' events; its numbers sit beside each sound | The page calls `wake`, `hear`, `frame`, `shardsLanded`, `spilt` and `balls` |

## Rules copied by hand

None yet.

## Looked at, and not systems

None yet.
