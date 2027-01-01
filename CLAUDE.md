# Glassworks

A short, active incremental game for the browser: burn the ropes, smash the glass that falls, melt it, and build a
stained-glass window. The game is in `src/` and `bot/`, and is being built one slice at a time. `toys/` holds earlier playable toys.
Read `README.md`, then `docs/decisions.md` (settled) and `docs/design.md` (the proposed game), before designing
anything. What is built: `docs/slice-1.md` and `docs/slice-2.md`. What is being built now: `docs/slice-3.md`. How code is built and shipped: `docs/engineering.md`. The inventory of systems: `docs/systems.md`.
The queue is this repo's issues; a change that finishes one says `Closes #n`.
**Load the `agentic-engineering` skill before changing game code**, and `game-design` before a design or feel change.

## How sessions run here

Two at a time: one designs and reviews, one builds, and each hands off to its successor. Measured on 2027-01-01 with the session costs of the
`fanout-craft` skill; measure again after about ten more sessions, and drop what didn't help.

- **Start with `bash tools/start.sh`,** then the handoff. It prints what is open and where to read on. Read a section of a doc, not the whole.
- **What happened goes into the issue. A message is for a decision, a blocker, or something ready to review,** and holds all there is at that point. It doesn't
  repeat the issue, and a message that needs no answer isn't sent. What the owner says about the other session's work is always passed on, word for word.
- **Hand off when a piece of work is done:** a pane merged, a page with the owner. Not when the context is full. A session that would only wait hands off or ends.
- Turned down: moving the shared scripts for frames and merging into the repo. Sessions find and use them where they are.

## The same in every repo

- **A new kind of thing starts with a fit pass, not a design** (a system, new data, a new schedule): what is it an instance
  of, what in `docs/systems.md` already does that, and which known pattern solves it? Extend or combine; build new only when
  nothing fits, and say why. Its issue has a "Fits into:" line. Tweaks need none.
- **Never raise a held count or loosen a check to get a change through**: fix the cause, or report it.
- **A refactor, port or move lands first and changes nothing**; a change in behaviour is its own commit after it.
- **Run the tests your change touches plus the structural gates**; CI runs the rest. A skipped test is not a pass.
- **A test is kept only where the break would be silent or can't be undone.** Any other test you write is throwaway: see it
  fail without the change, then delete it. A fixed bug's case joins the rule's one test, or there is none. A rule's tests go
  when the rule does. Ask of a slow test whether to keep it; never split it to fit. A removal says why (`docs/engineering.md`).
- **Behaviour keys on fields, never on words in text.**
- **Logs carry ids and counts, never people's content.**
- **A secret comes from the environment or the secret store**, never from a file in git or a command line; print that it is
  set, never its value.
- **Small files, each doing one thing**; the limits are in `docs/engineering.md`.
- `npm run check` runs everything CI does: types, gates, tests and the build.

## Only here

- **No game code before its slice of the design is agreed.** The owner argues over it first. Slices 1 to 3 are agreed; toys that answer a
  question are always fine.
- **A look is judged on a real frame of running code**, never on generated or painted pictures.
- **Sound is judged by a person listening.** An agent can check levels and timing, and never reports a sound as good.
- **This repo is public.** No paid assets, personal details or machine paths.
