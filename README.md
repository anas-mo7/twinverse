# TWINVERSE

A two-player 3D world, still being built. Stage 1.

This build is not private yet. The entry code is checked on the device, not on a
server, and the realtime relay is a public broker, so anyone who has the code and
the link can reach the world, the chat and the edits. Real accounts and a private
data path are the first job of stage 2; until they land, treat this as a demo.

- `index.html`, `assets/` — the built game, served by GitHub Pages.
- `app/` — the source (Vite + React + TypeScript + three.js / react-three-fiber).

Stage 1 has: a two-person entry code (not an account system), one handcrafted island, voxel building and mining
on a 1x1 grid, both characters, presence, and in-game text
chat with a speech bubble over the speaker's head.

Controls: a tap on a block face fills the cell in front of it (a translucent ghost
shows where it will land, red when the cell is taken or would sit inside his body).
Press and hold to break: cracks build up on the block over its own mining time and
it shatters into chips. A single tap never deletes a block. The nine-slot bar at the
bottom is the hotbar (1-9 on a keyboard); the bag at its end opens the inventory,
where a tap puts a block into the selected slot.

Not built yet: accounts and a cloud database, the eight adventure worlds, combat,
voice, push notifications, crafting, avatar customization.
