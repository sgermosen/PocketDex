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
verify: git log --oneline -1
---

## Goal
The public history of `master` contains a database connection string with a password and a signing key of the old demo. They must be treated as leaked.

## Steps
1. In the Azure portal: delete the old database server or change its password.
2. Revoke the old Windows signing certificate.
3. Optional: remove both from the history with `git filter-repo` and force-push `master` (coordinate with everybody who has a clone).

## Done when
- [ ] The old password no longer works anywhere
