# AGENTS.md — FlagQuest

## Purpose and scope

Build a small browser-based multiplayer country flag guessing game for the developer and friends over the internet. Prefer a simple, maintainable implementation over infrastructure or framework complexity. FlagQuest is the working title, not a confirmed final product name.

## Repository truth and workflow

- Inspect the actual repository, package manifests, lockfiles, configuration and source before editing. `CONTEXT.md` records conversation-derived designs and supplied snippets, not a verified checkout.
- Preserve existing working code and adapt the proposed structure to the repository. Do not assume every previously suggested snippet was copied or compiled.
- Distinguish observed implementation, intended behavior and proposed improvements. Do not invent dependencies, hosting choices, or completed features.
- Make focused changes, keep backend and frontend contracts aligned, and run the available typecheck/build/tests after changes. Report checks that could not be run.
- Do not introduce a database, account system, global state library or routing framework without a demonstrated need. Avoid unrelated refactors.

## Technology stack

- Backend: Node.js, TypeScript, Express, Socket.IO, native Node HTTP server; proposed CORS and dotenv configuration.
- Frontend: Vite, TypeScript, Lit web components; native `fetch` for REST and Socket.IO client for real-time events.
- Flag assets: `flag-icons` installed on the backend (user confirmed). Use its local SVG files and country metadata; avoid external runtime API dependencies.
- Development environment: VS Code / Codex; developer uses Linux. Do not assume a particular deployment host or repository layout.

## Architecture

- Keep REST routes thin; put business logic in services and types in models. Socket handlers adapt transport to the game/lobby services rather than implementing rules themselves.
- Use singleton lobby and game services in a single backend process, with in-memory `Map` storage initially. All active state is lost on restart; multi-instance deployment is not supported by this design without additional coordination.
- Keep private game state (country sequence, current answer) separate from public DTOs. Explicitly construct public game snapshots; never serialize private game objects to clients.
- REST: create, retrieve, join and leave lobbies; serve flag assets. Socket.IO: room subscriptions, live lobby/game state, game start, guesses and state recovery. Use lobby ID as the room name.
- Server owns game deadlines, score, country selection, permissions and transitions. Client displays state and submits intents. Use absolute millisecond timestamps instead of broadcasting timer ticks.
- Frontend: root `game-app` manages screen state (`menu`, `lobby`, `game`); child Lit components render screens. Services handle HTTP, socket and session concerns. Use custom events to communicate upward.
- Share TypeScript contract types between frontend and backend when practical; otherwise keep their public definitions synchronized. Do not include private game types in client-facing contracts unnecessarily.

## Coding conventions

- Strict TypeScript; explicit interfaces and typed service boundaries. Use camelCase for variables, methods and properties; PascalCase for types/classes; uppercase constants for fixed configuration.
- Suggested backend ESM configuration: `type: module`, `target: ES2022`, `module` and `moduleResolution: NodeNext`. Use `.js` suffixes in backend relative imports written in TypeScript. Frontend uses normal Vite imports (extensionless in supplied examples).
- Follow existing formatting; examples used four-space indentation, double quotes, semicolons and named exports. Prefer `import type` for type-only dependencies.
- Suggested filenames: `*.service.ts`, `*.router.ts`, models under `models/`, socket adapters under `sockets/`.
- Lit: use `static properties` with `declare` fields initialized in the constructor, as in the supplied menu. This avoids class-field shadowing of reactive accessors and decorator configuration. Keep styles in separate files where useful; clean up socket listeners and timers on disconnect.
- Validate untrusted runtime inputs even when TypeScript types exist. Return consistent REST `{ error: string }` responses and typed socket acknowledgement unions.
- Use environment variables for server port, allowed frontend origin, frontend API and socket URLs. Do not commit secrets or `.env` files containing secrets.

## Established initial design defaults

These are assistant-proposed defaults for the first playable version; preserve them unless the developer changes the design or the repository already differs.

- Private six-character lobby codes using `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, case-insensitive lookup. UUID player identifiers. Host transfers to first remaining player when leaving; empty lobby is deleted.
- Lobby settings: 8 maximum players, 10 rounds, 30 seconds per round. Lobby states: `waiting`, `playing`, `finished`.
- Only host starts; all players see the same flag; free-text guesses, multiple attempts until correct or deadline. A player earns points only once per round.
- Random country selection without replacement. Normalize case, accents, punctuation and spaces; support aliases. Start with ISO-coded flags that have a local asset; this may include territories, not just sovereign states.
- Score: correct guess earns `round(100 + 900 * clamp((endsAt - answeredAt) / (endsAt - startedAt), 0, 1))`; incorrect or expired answers earn zero. End early when all current players have answered correctly.
- Round phases: `round`, `reveal`, `finished`; reveal for 5 seconds before the next round or final scoreboard. Validate round ID and deadline on server.
- Use `flag-icons/flags/4x3/` for the initial version, despite standardized proportions; do not silently switch to another asset collection. Public flag-by-code endpoints are for decoration/results; in-game requests use opaque round UUIDs and no-store caching.
- UI working aesthetic: dark navy surfaces, teal accent, responsive layouts; menu supports remembered nickname, create/join actions, loading/error states, uppercase code and keyboard input. This aesthetic and name are provisional.

## Security and correctness requirements for future development

- Before public deployment, replace public player-ID-based authorization with private random session credentials, separate from public IDs. Verify ownership and membership for REST mutations, socket subscriptions, host operations and guesses. CORS is not authentication.
- Keep answers out of all pre-reveal game payloads, flag URLs and identifying SVG metadata. Opaque URLs only deter casual inspection; public flag assets permit content matching. Do not claim strong anti-cheat guarantees.
- Add reasonable input length limits, request/guess rate limits, lobby expiration and cleanup. Dispose game timers/state when a lobby is deleted. Decide disconnect grace and reconnect policy before removing disconnected players automatically.
- Ensure lobby updates reach subscribed clients on REST changes, including departure/host transfer. Remove stale socket memberships and revalidate authorization after departure. Restore room subscription on reconnect and recover current game state.
- Do not trust client timestamps or scores. Guard stale round events, duplicate correct guesses and timer races. Keep UI updates consistent when acknowledgements and broadcasts arrive in different orders.
- Maintain useful error feedback, accessible inputs/focus states, mobile responsiveness and reduced-motion behavior.
- Tests should cover lifecycle, authorization, valid/invalid guesses, no repeats, timing boundaries, early end, final state, disconnect/leave cleanup and public-state answer secrecy.

## Deployment

Hosting was discussed but not selected. Options: Raspberry Pi 5 + Docker + Cloudflare Tunnel, Hetzner VPS, Railway, Render, or Cloudflare Workers + Durable Objects. The selected Express/Socket.IO design fits a conventional long-running Node server; Workers/Durable Objects would require an architecture adaptation. Keep deployment portable. If self-hosting, isolate the public game from other home services. Do not assume a domain, Docker setup, or hosting account exists.

See `CONTEXT.md` for detailed contracts, proposed files, implementation status and next steps.
