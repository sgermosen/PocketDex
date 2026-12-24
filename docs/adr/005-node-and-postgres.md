# 005 · Node, Fastify and PostgreSQL without an ORM

**Decision.** One stateless Node service with Fastify and hand-written SQL. PostgreSQL in production, embedded PGlite (the same database compiled to WebAssembly) for
development and tests.

**Why.** The server must run the rules engine, which is TypeScript. Money and trades need real transactions and row locks. PGlite gives every developer and test a real
PostgreSQL without a container. No ORM: the few important queries are short, and locking must be visible.

**Not chosen.** C# (it would need a second copy of the rules engine, and the owner is happy to leave it), a serverless back end (WebSockets, vendor lock-in), a document database (no
transactions across players), Redis (not needed until much later; `LISTEN/NOTIFY` is enough).
