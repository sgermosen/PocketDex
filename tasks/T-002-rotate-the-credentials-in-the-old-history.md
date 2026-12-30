---
id: T-002
title: Rotate the credentials in the old history
phase: 1
tier: human
size: S
area: ops
status: open
needs: []
files: [README.md]
verify: psql "<the old connection string>" -c 'select 1'  # must fail
---

## Goal
The public history of `master` contained a database connection string with a password until 30 December 2026, and it still contains a signing key of the old demo. Both must be treated as leaked.

## Steps
1. In the Azure portal: delete the old database server or change its password.
2. Revoke the old Windows signing certificate.

The owner had the password taken out of the history of all branches on 30 December 2026: [AGENTS.md](../AGENTS.md#first-is-your-copy-from-before-30-december-2026) says what that means for a copy from before.
Whoever has such a copy keeps the password anyway. Only a password that no longer works helps.

## Done when
- [ ] The old password no longer works anywhere
