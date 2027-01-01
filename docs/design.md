# Design

The proposed game, for the owner to argue with. Nothing here is settled until it moves to `docs/decisions.md`; delete it here
when it does. Numbers marked *guess* are starting points to be measured, not promises.

## The game in one page

You run fire along ropes to bring glass crashing down, hammer what survives, and let the room you've built catch the rest. The
broken glass gathers in a heap by the furnace. Spend it, and it becomes panes of a stained-glass window, and every pane changes
how you smash. Four places, each with a rule of its own, four windows, then an ending.

- **Every second:** aim fire up high, or hammer down low.
- **Every run, up to 40 seconds:** clear the room if you can, big one and all, or stop when you like.
- **Every run or two:** spend from the heap on a part of a pane.
- **Every hour or so:** finish a window, and move to a place where your old habits don't work.

You can't lose. A bad run is a smaller heap.

## A run

1. **It starts in under a second.** The furnace door opens, the wall flames catch, and the glass comes down on its ropes. A press skips
   that, and the clock waits for it.
2. **Fire above, hammer below.** A bolt costs heat, which comes back with time and nothing else (`docs/decisions.md`). It is there to stop
   spraying: a few quick shots, then a breath. A new game starts with three (`docs/slice-2.md`).
3. **The big one** hangs among the rest on several ropes, worth more than anything else in the room. Save it for last, or drop it
   early to take out half of what hangs below.
4. **The run ends** when everything is smashed, when the clock runs out, or when you stop it, whichever comes first
   (`docs/decisions.md`). Whatever is still falling counts.

The room is hung once per run, and refilled at most once, by a pane that brings a second helping (`docs/slice-3.md`). So **getting stronger makes runs shorter by itself**: at first the clock ends
them, later a clear room does. Panes that hang more glass make them longer again, for players who like that.

- **Clearing the room** gets a flourish and a small bonus, about 10% (*guess*).
- **Stopping** is one key or button, with no question asked. Nothing smashed is lost. By touch the button wants a
  second tap within two seconds, because on a small screen a stray one lands there.
- A quick run and a full one should earn about the same per minute. A bot plays both ways, and a gap over 10% is a bug.

## Between runs

About five seconds, or as long as you like. The door is shut, the light is low, and large words say how the run ended
(`docs/slice-2.md`, under Between two runs).

- **Start again:** one press on the brass plate, or Space.
- **The heap** grows by itself beside the furnace, and is never lost.
- **Fill a part of a pane:** the ones you can afford glimmer. Point at one to read its name and what the next part gives. One click buys it.
- **Move a trap,** if you feel like it.

## The window is the upgrade tree

Any pane touching one you've begun can be begun next, so the window grows outward along a path you choose.

- **Large panes** change what you see or do. About four in ten.
- **Small panes** fill the space between: more glass hanging, hotter fire, richer jars. Never the only thing on offer.
- **You see the shape of what's coming.** Unset panes show a faint symbol; the ones next in reach show their name and price.
- **Nothing is missable.** Finishing a window means setting every pane.

**There is no menu box.** The view moves in until the window fills the screen, and the window is the menu. Panes you can afford
glow as if lit from behind. A large pane carries its picture in lead and colour: a hammer, spikes, a flame. Its name, one line and
its price show on a small brass plate on the sill. Setting it throws its colour across the floor.

**Shapes, not sizes.** Upgrades that hit several things differ in shape, so each changes what you aim for. You can own both of a
pair and wear one, swapping between runs:

| | One | Or the other |
|---|---|---|
| Fire | **Fireball:** a circle, for ropes bunched together | **Piercing bolt:** a line, for ropes in a row |

## The four places

You keep everything you've earned. **Each place changes one basic rule of smashing**, so the same tools are good for something
different, and an upgrade you'd half forgotten becomes the one you need.

| | Workshop | Greenhouse | Ballroom | Ship |
|---|---|---|---|---|
| **The twist** | None: glass falls and breaks | **The floor is soft,** soil and a pond. A fall breaks nothing | **Everything hangs in balance.** Each piece has a partner over a pulley: when one drops, the other shoots up and smashes | **A storm.** The ship rolls, and all the glass swings with it |
| **So you think about** | Which rope brings down the most | What glass hits on the way down | What flies up when something comes down, and a heavy piece against a light one | When to fire: catch the swing and throw glass across the room |
| **Tools that shine** | Hammer | Spikes, pegs, saw; the hammer, for what floats | Fireball, piercing bolt, anything set high | Trampoline, crossbow, anything on the walls |
| **Glass** | Bottles, bulbs, jars, flasks | Panes, cloches, terrariums, watering cans | Goblets on trays, mirrors, decanters, baubles | Lenses, floats, storm lamps, glass bricks |
| **New traps** | Pegs, spikes, crossbow | Fan, trampoline, saw on a rail | Swinging hammer, spring fist, rolling press | Tesla coil, pendulum blade |
| **What's inside** | Steel balls, and oil in lamps that fire lights | Fireflies, a bell | Hourglass sand, quicksilver | Lightning |
| **The big ones** | A giant still, a giant sheet of window glass, a rack of flasks | An aquarium, the roof itself, pane by pane | A chandelier, a grandfather clock, a glass piano | A huge lens in its crate, ring by ring |
| **Look** | Brick, embers, night | Wet green, morning mist | Gold, candles, dust | A tall ship's stern: black timber, rain, lightning far off |
| **Panes** | 20 | 24 | 26 | 24 |

Each place has shapes, sizes and colours of glass of its own, so it looks new before anything falls. New glass is thicker and worth more, which is what keeps a full set of traps from clearing a new place at once. Every place has
room for every trap. The last run of the game uses all three twists together.

The soft floor and the storm have been played in `toys/twists`, and each makes you play differently. The soft floor is still the
risky one: it takes away the smash on landing, so what replaces it must feel as good, a heavy splash for a start. The balance has
not been built, but it grows out of the rope puzzles the owner likes most.

**Mirrors** are glass to smash, in the ballroom. Break one and it is seven strikes of bad luck, for the glass: the next seven
pieces break at the slightest touch.

Steel balls, which you throw at hanging glass for five seconds, can turn up anywhere once found, and stay rare.
Prince Rupert's drops hide in the ballroom: the hammer does nothing until it finds the tail. Nothing explains them.

## When new things arrive

Something that changes play should come every five to eight minutes. Runs average about 45 seconds from start to start.

| Place | Panes | Runs per pane | Time |
|---|---|---|---|
| Workshop | 20 | 3.2 | 48 min |
| Greenhouse | 24 | 3.8 | 68 min |
| Ballroom | 26 | 4.2 | 82 min |
| Ship | 24 | 4.5 | 81 min |

That is about 4.7 hours for a brisk player and nearer 6 for a relaxed one (*guess*, until people play it).

**The workshop in order,** as the pattern for the rest. A brisk player's path; others will differ.

| About | Something new |
|---|---|
| 0 min | Three bolts, a small hammer, three small pieces in plain glass. The first shot must already be a joy |
| 1 to 20 min | The first eleven panes, in parts (`docs/slice-2.md`): more glass after the first run, then in the order the player likes |
| after that | The panes of slice 3, in parts (`docs/slice-3.md`) |
| 48 min | The last pane. The slow pour, the sun, the music |

## What things cost

**One currency: glass, by weight.** Colour is only for beauty. The heap is what there is to spend (`docs/decisions.md`).

- Small glass is worth 3, thick glass 15 (*guess*). Glass broken by a trap or in a chain is worth more than the same piece
  hammered on the floor.
- **Prices are worked out, not invented.** A pane costs *the runs we want it to take* times *what a run earns at that point*, taken
  from the table above and from bot runs. Changing the pacing means changing the table.
- Earnings should rise about 12% per pane (*guess*). That takes a run from about 9 glass at the start to a few hundred thousand by the
  end, so numbers stay readable.
- In each new place, earnings dip for the first few runs, then pass the old place's best.

## Taking over from the hand

The room does more as you go, but never everything:

- **Early:** the player finishes most pieces by hand.
- **Middle:** traps catch the small glass, and the hand is for thick glass and combos.
- **Late:** one good shot sets off the whole room. The next place then brings glass the traps can't handle.

The best a room can do unaided stays under half of what a player earns with it, so it never plays itself.

A new trap places itself in a good spot. Moving it is worth a little and never needed.

## How it should feel

- **Breaking comes first.** A crack you can just catch, then a burst scaled to the piece. Big pieces break where they're hit and
  the rest hangs on; small ones pop.
- **Frequent moments are quick; rare ones go all out.** A pane sets in a second and never blocks play. A window's last pane gets
  the full slow pour.
- **The click:** a pane snaps into place (`docs/decisions.md`), then rings its own note. The window becomes a chord. The opening
  chord and the singing glass from `toys/window` were close seconds for the ring: try the chord for a window's last pane.
- **Chains climb a scale,** a note for every break within about a second of the last. A very long chain ends with the furnace
  roaring and the pile jumping.
- **Sound:** ambience always, its own for each place. No music during a run. Between runs, a few notes that grow with the
  window. One full piece when it is finished. Everything drops quiet just before the big one falls.

## The story

Small, silly, and told by the rooms. **The player is a mage who has broken their spouse's window,** and raids other centuries for glass to mend it before
the spouse is home. A note on the wall says: "Back at six. Please get milk."

**How it starts.** The title screen is the mage's home: the round window whole and lit by the sun, the note beside it, the furnace cold. "Light the fire" does
just that, with a bang. The blast shatters the window, and then three more are heard to go, out of sight, the last one after a pause. Somebody has written
"window" above "milk" on the note. The hole where the window was begins to turn, and pulls everything in. That takes about six seconds, a press skips it, and
only a new game has it.

**Going from place to place.** Every place has the same round window. A finished one lights up and turns, and the room is pulled into it. The window itself
stays where it is on the screen, empty again, and the next place comes out around it. It is always the same effect, about a second and a half, without a
white flash. With reduced motion one room fades into the other, and the window stands still.

- **The milk:** every place hangs a bottle of milk among the glass. It breaks like the rest and goes splat, and nothing ever remarks on it.
- **The clock** on the wall says eight minutes to six at the start, and a few minutes later in each place.
- **Signs** of a few words: "Please don't tap the glass" in the greenhouse, "Fragile. This way up" on a crate that hangs upside down in the ship. In
  later places there are notices with a bad drawing of a pointed hat and a hammer.
- **Who hangs all the glass** is never explained. In one place a note in a stranger's hand asks: "Who keeps hanging these?"
- **Glass from the wrong time** turns up in the workshop as panes are begun: a lava lamp, a soda bottle, a light bulb, a snow globe.

Nothing explains a joke, stops play or has to be noticed. All of it is background, and comes as the panes do. **No people are drawn.** The mage is a hat
left on a chair, and the spouse is handwriting.

## The ending

The big payoff comes first, and the joke last.

1. **The window.** The last pane of the last window gets the full slow pour. All four windows light up, the sun comes through them, and each rings its
   chord.
2. **The last run.** The mage is back home, the windows are whole, and glass from every century has come along. It has to go before the spouse is there. No clock, every
   upgrade and every twist at once, and glass as far up as you can see. It is the biggest smash in the game, and it ends when the player has had enough or
   nothing is left.
3. **Quiet.** The clock strikes six. A door opens out of sight, its light falls across the floor, and a speech bubble
   comes in from the edge: "Where's the milk?" It is the only one in the game.

Then the credits, and the places stay open to play in as you like. So does the last run.

## Screens, saving and devices

- **Main menu:** the dark workshop with the furnace door shut, the name over it, and one brass plate: "Light the fire", or "Go on" with a
  save. Settings and Credits stand smaller under it, and there is no "New game": starting over is in the settings. It is one press from there to a run, and the menu is never in the way between runs.
- **Settings:** opened from the menu and from the room, where the run stands still meanwhile. An overall volume and one each for glass
  and ambience, and for music once there is some, text size, shake of the picture, reduced motion, "Keep swinging" for the hammer, and a lighter
  picture for a slow or hot computer, which the player ticks. Ambience is called Furnace while that is all there is to hear of it. The save file and
  Start over are here too. Starting over and loading a save ask once, and say what will be lost. Every change is felt at once and kept. All but
  "Keep swinging" are kept apart from the save, so that loading one leaves them alone.
- **An end:** the game finishes (see The ending) with the credits, and back to the menu. Until the last places are built, the
  finished workshop window is the end of what there is, and the game says so.
- **Teaching:** no lesson to sit through. A few words stand beside a thing the first time it matters, and go for good once the player has
  done it (`docs/slice-2.md`).
- **Saves** live in the browser, after every run, with a file you can download and load. Panes are saved by name, so an update that
  moves or reprices one never breaks a save; a removed pane pays back its glass.
- **Desktop first.** Touch works in landscape with the same two halves. Nothing needs hover.
- **Colour never carries meaning alone:** what's inside a bottle has its own shape and movement.

## How it's built

TypeScript and WebGL 2 with no engine: the look already runs this way at about 5 ms of graphics time a frame on the target
laptop. The rules are a separate part that never touches drawing or sound, so a bot can play whole games. No server. They rest on
six base systems, with every tool, trap and place as data on top (`docs/systems.md`).

Build in slices, and stop to play after each one. The first three are specified in `docs/slice-1.md`, `docs/slice-2.md` and
`docs/slice-3.md`:

| Slice | Holds | The question it answers |
|---|---|---|
| 1 | Bolt, hammer, heat, clock, breaking, one big one, and the toy's sound | Is a run fun with nothing unlocked? |
| 2 | Earning, the heap, the window, the first eleven workshop panes | Do you want one more run? |
| 3 | The whole workshop, a main menu and settings, sound chosen by ear to replace the toy's, a save file | Would you play an hour? |
| 4 | Greenhouse, then the ballroom, then the ship and the ending | Does each place feel new? |

## What could go wrong

| Worry | What would show it |
|---|---|
| It gets samey | A player stops before the first window. Ask when, not whether |
| Aiming high and hammering low is too much at once | New players ignore one half for whole runs |
| Stopping early is always best, or never | The bot's glass per minute, quick runs against full ones |
| Hunting the last bottle is a chore | Players stop with one or two pieces left. The first answer is to keep loose glass on top of the pile and lit |
| One upgrade shape always wins | Players never swap |
| The room plays itself | The bot earns over half a player's glass with its hands off |
| A twist annoys instead of surprising | Players like the last place better than the new one |
| Old traps make a new place too easy | The first runs there clear the room before the clock |

## Open questions

- Is glass landing in water as satisfying as glass smashing on stone? Does the balance work? Answer both before those places are
  built.
- Traps that place themselves: right, or should placing be the player's?
- Would a room taller than the screen, with the view following the glass, feel better? Aiming gets harder. A toy could answer it.
- Does choosing a pane feel good? `toys/window` tests setting one, with nothing to pay. The first three panes in slice 2 will show the rest.
- Which clicks and breaks sound right? Chosen by ear in slice 3.
- Do the four windows show pictures, and of what?
- Where is it released: its own site, itch.io, Steam?

## What the toys taught

- `toys/ropes`: dropping and breaking glass is very satisfying. Glass fell too fast to hammer in the air, so it now has thick
  pieces that bounce, plus spikes, a trampoline and a crossbow. The crossbow must wait for a target: on a timer, about 16% of
  its arrows hit; waiting, 75 of 84 did. Not yet judged by the owner.
- `toys/twists`: soft floor, mirrors and storm as switches. Each does something of its own, but bouncing fire off mirrors has
  little point when a line can be drawn anywhere, so that is out; smashing them stays. A storm needs a ship, since buildings don't
  rock. The hammer must grow with the room. Glass broken without the hammer, played by
  a bot, by careful cuts (random cuts): no twist 52% (32%), soft floor 51% (21%), mirrors 46% (29%), storm 64% (34%). In the
  storm the same cut breaks 2.2 pieces at the best moment of the swing and 1.1 at the worst.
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
