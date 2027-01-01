# Decisions

**North star: smashing glass that feels so good you finish the game.** One core loop that keeps changing, for four to six
hours of real play, with a proper ending. Not an idle game: nothing progresses while you are away. What is only proposed,
or still open, is in `docs/design.md`.

## Words used here

- **Run:** one round of bringing glass down and smashing it.
- **Heap:** the glass to spend, beside the furnace, kept between runs.
- **Pane:** one piece of the stained-glass window, and one upgrade in three parts.
- **Trap:** anything the player places in the room that breaks or moves glass.
- **The big one:** the giant piece in each run.

## One core loop, not two games

Everything serves one loop: burn it down, smash it, let the heap grow, spend it on the window.

- **Rejected:** joining two of the first toys into one game. Each half would get half the time, and neither gets deep.

## Glass hangs out of reach

The glass hangs near the ceiling and the player stands on the floor, so it has to be brought down before the hammer can hit
it. Whatever can be reached can be broken, with no exceptions.

- **Rejected:** a rule that hanging glass can't be broken. It felt contrived.

## Fire above, hammer below

In the upper part of the room the pointer aims fire at the ropes; in the lower part it is the hammer. No mode button. Fire warms
glass and never breaks it, as in any glassworks.

- **Rejected:** arrows for the ropes. An arrow would shatter glass, which needs another made-up rule. Arrows are a trap.

## The bolt first, the streak later

The game starts with the bolt, one press for one rope or knot. Late in the game the player also gets a streak, drawn by hand as in
`toys/ropes`: the biggest upgrade there is.

**The streak is added and the bolt is never taken away.** Going from one to the other must be easy in the middle of a run. The first way to
try is that a click is still a bolt, and pressing and dragging draws the streak, so there is nothing to switch. If that misfires in
play, it gets a toggle on one key and one button.

- **Rejected:** the streak replacing the bolt. That is a swap and not an upgrade.
- **Rejected:** starting with the streak. Lines drawn at random did nearly as well as chosen ones in the bot's rooms, so there was
  little left to choose and nothing as big to look forward to.

## The play area is for things you can hit

Anything in the play area looks like something the player or the glass can touch, so only such things go there. The furnace, the
count of bolts left, the mark for the hammer's reach and all other fittings stay out of it: at the sides, on the floor at the back,
or on the back wall, as long as they plainly read as background.

## Burning ropes are for looks

A rope parts the moment it is hit. Its ends then burn, but fire never spreads and never delays a fall.

## The ropes are small puzzles

Two ropes on one piece, pieces tied together, pulleys: which rope brings down the most is the choice. Swinging is wanted.

## A run ends when the room is clear, time is up, or the player stops

Whichever comes first. The clock is a limit, never something to upgrade: many players prefer short runs, because they feel
better or earn more. What was smashed always counts.

**The furnace is the clock.** Bolts come out of it and its fire burns down through the run, so no fire means no bolts. It must be
obvious when it is about to go out.

- **Rejected:** bringing down the big one ends the run. An exit the player would have to learn.
- **Rejected:** a timer on screen, and the row of candles that counted shots. The room shows both.

## Shots come back with time, and not from breaking glass

A new game has few shots and a slow fire, and the panes for more shots and a hotter fire have to be worth something.

- **Rejected:** broken glass giving part of a shot back. A player who broke anything hardly ever waited, so those panes did nothing.

## The game always shows where you are

The furnace door is the sign. Open and bright is a run; shut and dim is between runs. Glass comes down from the dark when a run begins, and
large words say how it ended. One brass plate leads on. A few words, each said once, stand beside the thing they are about.

- **Rejected:** a row of buttons that look the same, and one room replaced by the next in a single frame. Nobody could tell that a run was
  over, or what came next.

## The player chooses the upgrade

The choice matters, so the game shows that there is one and leaves it there. The player goes to the window when they want to, and all panes
that can come next look equal.

- **Rejected:** taking the player to the window after a run, a second button for it, and naming the next pane. It led them by the nose.

## A tall room and a long drop

A fall alone breaks thin glass, so the first cut pays with nothing unlocked. The fall stays fast but long: about a second
in the air, as in `toys/ropes`. More time comes from height, never from slowing the glass.

## Breaking glass is the point

Pieces explode when they break. Hammering cracked glass that lies on the floor is as satisfying as the drop, so traps must
leave some for the player.

## One rule for breaking, and glass breaks glass too

Anything can break glass if it hits hard enough: a fall, the hammer, a trap, a blast, other glass. Every piece has a toughness. A hit above it shatters the piece; a weaker one cracks it and throws it the way it was hit, into
whatever still hangs. Glass that hits glass does this to both. Tough glass is the same rule with a bigger number, so it smashes
through more. It is chaos to enjoy, not a feature to teach. Numbers: `docs/slice-1.md`.

- **Rejected:** a special case for thick glass, as in `toys/ropes`.

## Cracks grow from where the glass was hit

They run outward, fork, and splinter off in places, as in `toys/ice`, and the glass then breaks along them.

- **Rejected:** the even cells of `toys/ropes`. They look like a game effect.

## Glass cracks like real glass, then bursts

Thin and middle glass goes in two beats. First long cracks run away from the hit and it parts along them, with a
bottle's foot left whole. A blink later the long pieces burst into small bits, and a few splinters survive. It does so after a hard blow and
when it shatters on the floor. Thick glass still goes in big chunks.

Every flying piece keeps the curve and the thickness of the glass it came from.

- **Rejected:** only the real way. The cracks looked better, but the end was tamer than an explosion of small pieces.

## Height decides whether glass survives the fall

Thin glass always shatters on landing, whole thick glass never does, and the glass between them shatters from high up and only cracks
from low down. The player can see which it will be, and the hammer always has something left to do.

## The heap is the money

When a run ends, the broken glass flies to a heap beside the furnace and stays there. It is the glass to spend: buying sends its price from the heap into
the fire, and hot pieces fly from there into the window. The player sees the heap grow, and sees it go.

- **Rejected:** sweeping the pile into the furnace by hand. It had to be explained, and came after every run.
- **Rejected:** the furnace burning all of it after each run. A heap that is gone as soon as it is there looks odd, and nothing is left to look at.

## A game starts small

Three small pieces and three shots. More glass, bigger glass and new kinds of it are what the panes bring, so a full room is earned.

- **Rejected:** thick jars and the giant still from the first run. There was nothing left to grow into.

## A pane fills in parts

Three parts, each dearer than the one before, and each works at once. So nearly every run buys something, and the player chooses between something new and
more of what they like.

- **Rejected:** one press for a whole pane. It was bought once, and there was nothing more to do with it.

## It stays fresh: shapes, sizes and colours come as you play

Most panes bring a colour of glass, a new shape or a new way to hang into the rooms. Each new place has shapes, sizes and colours of its
own.

## A small silly story, and nobody in it

A mage has broken their spouse's window and raids other centuries for glass to mend it. Signs, notes, things left lying about and the glass itself tell it.
It ends with the milk that was forgotten. What belongs to it is in `docs/design.md`.

- **Rejected:** a serious story that gives a reason for everything.
- **Rejected:** drawn people. Handwriting and a hat are enough, and funnier.

## Automation takes over what the hand was doing

Upgrades hand the player's work to the room: spikes on the floor, arrows across the screen, pegs that go off when glass touches them. A trap
works by itself, run after run; the player never loads, aims or triggers it. Some upgrades hit several targets at once, for
combos.

## All sorts of glass

Many kinds of object and many more colours than the toy's four, not variations on a bottle. Some hold something that acts as a one-off power-up when they break; one
of those lets the player hit hanging glass for a moment.

## The big one is different every time

Each run has a giant piece on several ropes that lurches as each rope goes. It is made of parts that snap off, swing and smash
things on their own. The first is a giant glass still.

- **Rejected:** a chandelier first. It belongs to the ballroom. A giant bottle was the other choice, and has no parts to lose.

## A few base systems, and everything else built on them

The core ideas are six base systems: hanging, moving, breaking, acting, paying and unlocking (`docs/systems.md`). Tools, traps,
objects, power-ups and places are made from them, so a twist is a change to a base and never a special case.

## A new place twists the rules, and takes nothing away

A new place adds or changes a mechanic; it is never only new scenery. The player keeps everything earned.

- **Rejected:** choosing three traps to bring along. It made a place harder by taking toys away.

## No server

The game is static files, and saves live in the browser: it is played alone, and nothing happens while the player is away. A
save can be downloaded as a file, because browsers sometimes delete stored data and a save does not follow the game to a new web
address. So the address is settled before the game is shared widely: `glassworks.yggdrasil.pub`.

- **Rejected:** accounts, sync and leaderboards. They are the only things that would need a database or an API.

## The window is the one in the room

The panes go into the big round window in the back wall. The player looks at it in every run, so it fills with colour where they can
see it.

**It is the same window in every place,** in the same spot on the screen. Its frame may be of other stuff, and its size or shape a little different. So the
player always knows it, and a trip is seamless: the room changes, and the window stays.

- **Rejected:** a separate window above the room, which the view tilts up to.
- **Rejected:** a window of its own kind for each place, such as the stern windows of the ship. It would break the trip in two.

## A pane fills with pieces of glass

One press sends a bunch of hot glass flying from the furnace into the part of the pane that was bought, all at once. The pieces cool to its colour on the way, land
with small clinks that climb a scale, and fit together exactly. The last one of the third part snaps home like a wooden piece, the lines between them close,
and the pane rings its own note on a low, soft glass bell that nothing else in the game uses. What was smashed becomes the window. As built in `toys/window`.

- **Rejected:** a whole pane fitted like a jigsaw piece or turned like a key. Good, but it doesn't show where the glass came from.
- **Rejected:** a pane that slides into place, and lead that closes round it.
- **Rejected:** holding a button to pour each pane. Repetitive by the tenth.
