# Systems

The inventory an agent checks before building something new (`CLAUDE.md`, the fit pass): what kind of thing is this, and which
row below already answers that question? Extend or combine that system; add a row only when none fits, and say why in the
issue's "Fits into:" line. Update this file in the change that adds, merges or retires a system.

**Empty: there is no game code yet.** The toys are not systems.

## What counts as a system

All four hold; everything else is a plain import.

1. **Many callers, across packages.** One caller is a function call.
2. **One question, behind a narrow interface.** If the interface keeps widening, it is two systems.
3. **A second implementation is plausible.** An A/B variant, a Null Object, a fast stand-in for tests.
4. **It owns a policy or state**, not a data shape.

## Inventory

| System | Owns (the question it answers) | Where | Pattern | Who asks, how |
|---|---|---|---|---|

## Rules copied by hand

None yet.

## Looked at, and not systems

None yet.
