# 002 · One deterministic rules engine for app and server

**Decision.** `execute(state, command, ctx)` in `packages/core` is the only way to change a player. It is pure: no clock, no network, no hidden randomness.
The app runs it at once and queues the command; the server runs the same function on its own copy, and that result counts.

**Why.** Instant and offline play for the child, a cheat-resistant economy for the server, and rules that can be simulated a million times.

**Consequences.** Clients send intentions, never results. Every random draw comes from a seed in the state; creatures in the world come from the server's seed of
the day. App and server must run compatible versions: `SCHEMA_VERSION` and `migrate()` handle old states. A rule change needs a test, not two implementations.

Everybody on a list of the content has their own dice: `Rng.choose()` and `Rng.order()`, never `pick()` or `shuffle()`. So one more creature, or one that rests, moves nobody else, and an older app or a phone without a network still draws nearly the same as the server.
