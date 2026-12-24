# 004 · Models and music are made from code

**Decision.** Creatures, props, clothes, icons, music and sounds are generated at build time from small text recipes by our own tools
(`packages/creature-factory`, `packages/sound-factory`).

**Why.** 368 characters in one consistent "designer toy" style, each a few kilobytes of JSON that can be reviewed, changed and extended by anyone, including small
language models. No licences to track, no asset store look, no binary files in git. The output is standard GLB, WebP and AAC.

**Consequences.** A human artist can later replace any single model: put a GLB with the same clip names into the pack. The build needs a headless browser and ffmpeg.
