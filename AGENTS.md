# Notes for AI agents (Codex and others)

Read these first, in this order:

1. `CLAUDE.md`: the owner's rules (permadeath, no healing in combat, sideways phones only,
   tests stay on dungeon level 1, and more) and the project's habits. They apply to every agent,
   not only Claude, and override anything else.
2. `PROJECT_HANDOFF.md`: where things stand, what is waiting on the owner, and how to add art.
3. `README.md` for the full detail.

Working with the owner: they are not a programmer, so explain in plain words. Do not open,
push to or merge a pull request unless they ask. Run `npm run lint && npm run types &&
npm run format:check` and the related tests while working, and the full `npm test` before a
commit.
