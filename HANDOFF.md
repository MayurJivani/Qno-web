# Handoff

## 2026-12-25 pass (branch `swarm/2026-12-25`)

What changed:

- **Dependencies**: everything on latest. Node 26 LTS in the Dockerfile and the Firebase workflow. TypeScript stays on 6.0.3, since ts-jest 29 and typescript-eslint 8 both cap below 7. Unused `@babel/preset-*` and `ts-node-dev` removed. Build-only packages (`typescript`, `@types/*`, `nodemon`, `ts-node`) moved to backend devDependencies. The Docker build already installs dev deps and then prunes. Jest 30 needed `types` set in tsconfig and the ts-jest config moved out of `globals`. eslint-plugin-react-hooks 7 turns on the React Compiler rules. `eslint.config.js` keeps only the classic two for now.
- **Security**:
  - The server now refuses plays and draws that come out of turn.
  - It refuses cards the player does not hold, and plays the server's copy of the card. Before, a client could play any card it made up.
  - It refuses a play or draw while a drawn card still waits for PLAY or KEEP.
  - A teleport or entanglement pick only counts while one is pending. Before, the player who teleported once could keep stealing cards for the rest of the game.
  - `GET_GAME_STATE` is gone. It sent every room code and player id to any socket.
  - A socket can hold one seat only.
  - A rejoin unseats the old socket.
  - Tests: `backend/src/tests/validation/serverAuthority.test.ts`. Card-effect tests now put their test cards in the hand through `tests/clients/giveCard.ts`.
- **Bugs**: the card with id 0 could not be picked as a teleport target.
- **Performance**: the about-page photos are WebP now. The favicon is 192px. Together they went from 8 MB to 125 KB.
- **Unfinished work**: the deck test now checks the count of every card face on both sides.

Left for the owner:

- UI polish, the 390px and 1280px screenshots, and new features were not done in this pass (out of time).
- This repo has no word or prompt lists, so the word-content step does not apply.
- The local `docker build` passed every build step but failed while exporting the image layer. That is a local containerd error, not the Dockerfile. CI will be the real check.
- The JS bundle is about 510 KB, mostly three.js for the Bloch sphere. Lazy-loading the game route would cut the landing page load.
- Review and merge `swarm/2026-12-25` yourself.
