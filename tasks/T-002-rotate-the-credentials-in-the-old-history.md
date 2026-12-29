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
The public history of `master` contains a database connection string with a password and a signing key of the old demo. They must be treated as leaked.

## Steps
1. In the Azure portal: delete the old database server or change its password.
2. Revoke the old Windows signing certificate.

The history stays as it is: the shared branch contains the same eight old commits, several accounts work on it at the same time, and whoever has a copy keeps the password anyway. Only a password that no longer
works helps.

## Done when
- [ ] The old password no longer works anywhere
