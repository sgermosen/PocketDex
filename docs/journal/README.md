# Journal

One page per working session. It answers what no command can measure: **why is it like this, what was tried, and why is that not finished?**
What is there and what is missing is measured by `npm run status`; what is left to do stands in [`tasks/`](../../tasks/README.md).

1. **Start:** `node tools/tasks.mjs take T-030 --by 2026-12-29-a` opens your page from [TEMPLATE.md](TEMPLATE.md): the date of today and the first letter that is free. This name is
   your signature on tasks as well, and `take` says when it belongs to somebody else already. First line: what this session is about, and from which page you took over.
2. **Write while you work.** A decision goes in at the moment when you make it, because nobody knows which moment is the last one.
3. **Only your own page.** If an older page was wrong, say so in yours and link to it.
4. **No people.** No names, mail addresses, account names or links to conversations: this repository is public.
5. A decision that is expensive to change also becomes a record in [docs/adr](../adr/README.md).

The newest page is the one with the latest date and letter. Its section *Next* is printed by `npm run status`, and the tasks that it names come first in `npm run tasks -- next`. So write
numbers of tasks there, in the order in which they should be done.
