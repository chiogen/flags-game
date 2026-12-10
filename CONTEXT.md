# CONTEXT.md — FlagQuest development handover

## Status and provenance

This document summarizes the complete project discussion leading up to the move to Codex in VS Code. No repository, source files, package manifests or runtime output were supplied for inspection. Code was provided as chat snippets; the developer may have integrated or modified it locally. Therefore **supplied** means example implementation was delivered, not that it is verified in the repository. **Confirmed** means explicitly stated by the developer. **Pending** means not completed in the conversation. The developer's checkout is the source of truth.

## Discussion history

1. Developer wants a small multiplayer flag guessing game for friends and already has web development experience. Hosting options discussed: Cloudflare Workers/Durable Objects, Hetzner, Railway, Render and self-hosting a Raspberry Pi 5 via Cloudflare Tunnel. No host selected.
2. Flag sources discussed: `hampusborgos/country-flags` (SVG/PNG with original proportions), `flag-icons` (npm, standardized 4:3 and 1:1 variants), REST Countries (extra metadata). Initially recommended local assets and metadata, not runtime API calls. The developer subsequently confirmed installing the npm flag library on the backend; the conversation proceeds with `flag-icons`.
3. Express + TypeScript + Socket.IO starter supplied with health route, CORS, environment variables and development scripts.
4. Lobby models, in-memory lobby service and REST router supplied.
5. Frontend typed HTTP helper, lobby functions, session storage and Socket.IO helper supplied.
6. Developer confirmed Vite + TypeScript + Lit. A dark teal FlagQuest menu, root application component and styles were supplied.
7. Flag service/router, frontend flag service and display component supplied. Opaque per-round flag delivery proposed.
8. Initial game engine, country service, public/private types, typed socket handlers, round flag route and frontend socket functions supplied. The actual lobby/game screen components remain to be built. A game UI mockup was shown, not integrated application code.

## Stack and dependencies

| Area | Package/tool | Status |
|---|---|---|
| Backend runtime | Node.js | Chosen by supplied setup; exact version unknown |
| Backend dependencies | `express`, `socket.io`, `cors`, `dotenv` | Installation commands supplied; installation/version not verified |
| Backend dev dependencies | `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/cors` | Installation commands supplied; not verified |
| Flag assets | `flag-icons` | Installation confirmed by developer; exact version unknown |
| Frontend | Vite, TypeScript, Lit | Confirmed by developer; versions unknown |
| Frontend real-time | `socket.io-client` | Installation instructed; not verified |
| Database / cache | None | In-memory architecture proposed |

Backend starter commands: `npm init -y`, `npm install express socket.io cors dotenv`, `npm install -D typescript tsx @types/node @types/express @types/cors`. Scripts supplied: `dev: tsx watch src/index.ts`, `build: tsc`, `start: node dist/index.js`, `typecheck: tsc --noEmit`. Package `type: module`; TS `ES2022`, `NodeNext`, root `src`, output `dist`, strict, esModuleInterop, forceConsistentCasingInFileNames, skipLibCheck, sourceMap. Backend binds `0.0.0.0` and uses `createServer(app)` for Express and Socket.IO together.

Backend `.env` example: `PORT=3000`, `FRONTEND_URL=http://localhost:5173`. Frontend `.env.development`: `VITE_API_URL=http://localhost:3000/api`, `VITE_SOCKET_URL=http://localhost:3000`. Earlier frontend helper hardcoded localhost; later advice was to replace that with environment variables. Ignore `node_modules/`, `dist/`, `.env`, `*.log`. No actual production environment configuration verified.

## Suggested backend layout

```text
src/
  index.ts
  models/
    lobby.ts
    country.ts
    game.ts
  routes/
    lobby.router.ts
    flag.router.ts
  services/
    lobby.service.ts
    flag.service.ts
    country.service.ts
    game.service.ts
  sockets/
    socket.events.ts
    game.socket.ts
```

Earlier sketches included `data/countries.json` and `data/flags/`; the later design reads the installed package directly and does not require these folders. Do not create duplicate asset stores unless needed.

## Lobby contracts and behavior

```ts
interface Player {
    id: string;
    name: string;
    score: number;
    isReady: boolean;
}
type LobbyStatus = "waiting" | "playing" | "finished";
interface LobbySettings {
    maxPlayers: number;
    rounds: number;
    roundDuration: number; // seconds
}
interface Lobby {
    id: string;
    hostId: string;
    players: Player[];
    status: LobbyStatus;
    settings: LobbySettings;
    createdAt: number; // epoch milliseconds
}
interface LobbyJoinResponse { lobby: Lobby; playerId: string; }
```

`LobbyService` singleton `lobbyService` holds `Map<string, Lobby>`. Supplied methods: `create(name): Lobby`, `get(id): Lobby | undefined`, `getAll(): Lobby[]`, `join(id,name): Player`, `leave(id,playerId): boolean`, `delete(id): boolean`. Codes generated with crypto `randomInt` from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, six characters with collision check; player IDs from `randomUUID`. Lookup uppercases code. Create adds host, score 0, ready false, status waiting, settings 8 players / 10 rounds / 30 seconds. Join rejects unknown, non-waiting or full lobbies. Leave removes player, deletes empty lobby, or transfers host to first remaining player. No public list/delete REST endpoint was supplied despite service methods. Ready flag exists but has no mutation or start requirement yet.

## REST API contracts (supplied design)

Base URL in development: `http://localhost:3000/api`. Mount `lobbyRouter` at `/api/lobbies`, `flagRouter` at `/api/flags` after `express.json()`. Error bodies generally `{ error: string }`.

| Method and path | Request | Success | Errors in supplied code |
|---|---|---|---|
| GET `/api/health` | — | 200 `{status:"ok"}` | — |
| POST `/api/lobbies` | `{name:string}` | 201 `{lobby,playerId}` | 400 missing/blank name |
| GET `/api/lobbies/:id` | — | 200 `Lobby` | 404 not found |
| POST `/api/lobbies/:id/join` | `{name:string}` | 200 `{lobby,playerId}` | 400 invalid name; 404 missing lobby; 409 full/not waiting |
| POST `/api/lobbies/:id/leave` | `{playerId:string}` | 204 no body | 400 invalid ID type; 404 missing lobby/player |
| GET `/api/flags` | — | 200 sorted `string[]` of available two-letter codes | — |
| GET `/api/flags/:code` | — | 200 SVG (`image/svg+xml`), maxAge 7d | 404 unknown/invalid flag |
| GET `/api/lobbies/:id/rounds/:roundId/flag` | — | 200 SVG, `Cache-Control: no-store` | 404 wrong round/no active or reveal round |

Names trimmed; backend initially only checks nonempty string, whereas menu limits nickname to 24 characters. Handle missing/non-object request bodies robustly when hardening. Earlier illustrative route `/api/lobbies/:id/flag?round=...` depended on a hypothetical `currentCountryCode` in lobby; superseded by the round-specific route and separate private game state. Do not implement both unnecessarily.

## Flag and country services

`flag.service.ts`: use `createRequire(import.meta.url)` and `dirname(require.resolve("flag-icons/package.json"))` to locate package root, then `flags/4x3`. `getFlagPath(code)` lowercases, validates `^[a-z]{2}$`, returns path if exists. `getAvailableCodes()` filters filenames with `^[a-z]{2}\.svg$`, strips suffix and sorts. `getRandomCode()` was an early helper; game engine instead uses country service for non-repeating selection. `sendFile` serves SVGs. Verify actual installed package layout/exports and metadata before relying on resolution.

Country model supplied: `code: string`, `name: string`, `capital: string`, `continent: string`, `iso: boolean`, optional `aliases: string[]`. Country service loads `flag-icons/country.json` via `require.resolve`, filters `country.iso` and asset existence, adds aliases. Actual metadata schema/types not verified locally; check them rather than assuming. ISO codes include territories. No curated 195-country pool implemented.

`countryService.getAll()` returns array copy; `getRandomCountries(amount)` validates integer 1..pool length, Fisher–Yates shuffles with crypto `randomInt`, then slices. `isCorrectGuess(country,guess)` compares normalized exact canonical name or alias. Normalization: NFD, remove Unicode marks, lowercase, remove everything except Unicode letters and numbers. No fuzzy matching or complete multilingual dictionary yet.

Supplied aliases: de Deutschland; gb UK/Great Britain/Britain; us USA/United States/America; cz Czech Republic/Czechia; kr South Korea; kp North Korea; nl Netherlands/Holland; tr Turkey/Türkiye; ci Ivory Coast; va Vatican City; ae UAE; vn Vietnam/Viet Nam. These are starter aliases, not an exhaustive acceptance policy.

## Game models and state

```ts
type GamePhase = "round" | "reveal" | "finished";
// Private backend types
interface RoundAnswer { playerId: string; answeredAt: number; points: number; }
interface GameRound {
    id: string; country: Country; startedAt: number; endsAt: number;
    answers: RoundAnswer[];
}
interface Game {
    lobbyId: string; phase: GamePhase; countries: Country[];
    currentRoundIndex: number; currentRound: GameRound | null;
    nextRoundAt: number | null;
}
// Public DTOs
interface PublicRound {
    id: string; number: number; startedAt: number; endsAt: number;
    answeredPlayerIds: string[];
}
interface PublicGame {
    lobbyId: string; phase: GamePhase; totalRounds: number;
    currentRound: PublicRound | null; players: Player[];
    revealedCountry: { code: string; name: string } | null;
    nextRoundAt: number | null;
}
interface GuessResult { correct: boolean; points: number; }
```

All timestamps are epoch milliseconds. Public round numbers are one-based; private index is zero-based. `players` are shallow copies sorted descending by score. `revealedCountry` only populated in reveal phase; no private country sequence or answers in public state. Finished state clears current round and nextRoundAt, keeps final scores. Lobby itself never receives the private country code.

## Game service lifecycle (supplied)

`gameService` singleton extends typed Node `EventEmitter<{updated: [game: PublicGame]}>`; holds games and one timeout per lobby in maps. Public methods: `start(lobbyId,playerId): PublicGame`, `submitGuess(lobbyId,playerId,roundId,guess): GuessResult`, `getPublicState(lobbyId): PublicGame | undefined`, `getRoundFlagPath(lobbyId,roundId): string | undefined`, `dispose(lobbyId): void`. Private helpers: startNextRound, endRound, finishGame, calculatePoints, broadcast, setTimer, clearTimer.

- Start: find lobby, require host, waiting status and no existing game. Round duration must be integer 5..300 seconds; country service validates round count. Reset scores, choose distinct countries, set lobby playing, initialize round index -1, start first round.
- New round: clear timer, ensure lobby/game exist, increment index, finish if exhausted. Generate UUID, set startedAt/endsAt, clear answers and reveal timestamp, schedule end, emit public snapshot.
- Guess: validate lobby/game/phase/current round ID/deadline/membership; reject duplicate correct answers; require nonblank string <=100 characters. Wrong answer returns `{correct:false,points:0}` without broadcast. Correct guess updates score and answers then broadcasts or ends early when everyone in current lobby answered.
- Scoring: `Math.round(100 + 900 * clamp((endsAt - answeredAt)/(endsAt - startedAt),0,1))`. At/after deadline rejects; no points. No penalties for wrong answers in supplied design.
- End: guard round ID and phase against stale callbacks, clear timer, set reveal, `nextRoundAt=Date.now()+5000`, schedule next round and broadcast. After last reveal, finish and set lobby status finished.
- Flag route accepts current round UUID during active/reveal phase; rejects finished or stale round. Cache disabled; lastModified disabled in sendFile options. No authorization yet for flag route.
- `dispose` clears timer and game map entry. Not wired to lobby deletion yet; finished game remains in memory. No rematch/reset implemented.

## Socket.IO contracts and integration

```ts
type SocketResponse<T> =
    | { success: true; data: T }
    | { success: false; error: string };
type Acknowledge<T> = (response: SocketResponse<T>) => void;
interface ClientToServerEvents {
    "lobby:subscribe": (lobbyId: string, playerId: string, ack: Acknowledge<Lobby>) => void;
    "game:start": (ack: Acknowledge<PublicGame>) => void;
    "game:guess": (roundId: string, guess: string, ack: Acknowledge<GuessResult>) => void;
    "game:state": (ack: Acknowledge<PublicGame>) => void;
}
interface ServerToClientEvents {
    "lobby:updated": (lobby: Lobby) => void;
    "game:updated": (game: PublicGame) => void;
}
interface InterServerEvents {}
interface SocketData { lobbyId?: string; playerId?: string; }
```

Server initialization uses `Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(server, {cors:{origin:frontendUrl}})`. `registerGameSockets(io)` replaces the original basic connection listener. Game service `updated` events broadcast `game:updated` to room `game.lobbyId`.

Subscription checks runtime ID types and lobby membership; leaves previous room, joins canonical lobby ID room, stores lobby/player ID in socket.data, acknowledges lobby, emits lobby update to room, and emits existing public game to subscriber. Start/guess handlers require stored IDs and delegate to service. State handler returns current game or error. Handlers ignore missing ack functions and return error messages on exceptions. Disconnect only logs; no removal or recovery logic. `game:start`/`game:guess` do not require IDs in every payload. Wrong guess is a successful ack carrying `correct:false`, not an API error.

Earlier brainstormed events (`lobby:create`, `lobby:join`, `lobby:leave`, `round:start`, `round:guess`, `round:result`, `game:finished`) were not the final supplied socket contract. Creation/join/leave are REST; round transitions represented by `game:updated`. Settings/ready events remain pending. REST mutations do not yet emit lobby updates; subscription emits a snapshot, which only partially covers joins. No separate lobby update on start/finish in supplied game handler; UI can derive transitions from game snapshots, but synchronize lobby state explicitly if needed.

## Suggested frontend layout and modules

```text
src/
  main.ts
  app.ts
  style.css
  models/
    lobby.ts
    game.ts
    socket.events.ts
  services/
    api.service.ts
    lobby.service.ts
    session.service.ts
    socket.service.ts
    flag.service.ts
    game.service.ts
  components/
    game-menu/
      game-menu.ts
      game-menu.styles.ts
    # FlagDisplay example supplied; exact file location unspecified
    # game-lobby and game-round/game screen still pending
index.html
```

- `api.service.ts`: generic `apiRequest<T>(path, options={})`, uses fetch, merges Headers, sets JSON Content-Type when body present, parses `{error}` or statusText for `ApiError(message,status)`, handles 204 as undefined, casts JSON result to T. Initial base URL hardcoded; update to Vite variable. Runtime response validation not yet implemented.
- `lobby.service.ts`: `createLobby(name): Promise<LobbyJoinResponse>`, `getLobby(lobbyId): Promise<Lobby>`, `joinLobby(lobbyId,name): Promise<LobbyJoinResponse>`, `leaveLobby(lobbyId,playerId): Promise<void>`. Encodes path segments, sends matching REST bodies.
- `session.service.ts`: `PlayerSession {lobbyId,playerId}`, `saveSession`, `getSession`, `clearSession` using `sessionStorage` key `flag-game-session`. Invalid JSON clears session. Separate tabs useful for local multiplayer testing; storage is not authentication. Example refresh recovery fetches lobby, checks player exists, clears session on missing player or 404; not integrated in app.
- `socket.service.ts`: first supplied untyped socket with `autoConnect:false`, `connectSocket()` and `disconnectSocket()`. Later typed socket uses `Socket<ServerToClientEvents,ClientToServerEvents>` with `VITE_SOCKET_URL`; preserve useful lifecycle helpers if already present. No automatic resubscribe yet.
- `flag.service.ts`: `getFlagUrl(code)` using lowercased encoded code, `getAvailableFlags(): Promise<string[]>`, `getRoundFlagUrl(lobbyId,roundId)` using `/lobbies/:id/rounds/:roundId/flag`. Use directly as image src, no manual fetch required. Earlier query-string variant superseded.
- `game.service.ts`: `subscribeToLobby(lobbyId,playerId): Promise<Lobby>` connects if needed, emits typed ack; `startGame(): Promise<PublicGame>`, `submitGuess(roundId,guess): Promise<GuessResult>`, `getGameState(): Promise<PublicGame>`, `onGameUpdated(callback): () => void` returns listener cleanup. All requests use `socket.timeout(5000).emitWithAck`, unwrap success or throw Error. Subscribe/reconnect race handling not completed. No `onLobbyUpdated` helper supplied yet.

### Lit components

`game-menu` (`GameMenu`): uses reactive `playerName`, `lobbyCode`, `loading: "create" | "join" | null`, `error: string | null`; `static properties`, `declare` fields, constructor defaults. Loads nickname from `localStorage` key `playerName`. Name input max 24; code input max 6, uppercases and strips nonalphanumeric; join enabled when name nonempty and code matches `[A-Z0-9]{6}`, no request in flight. Create/join call lobby service, save session and nickname, dispatch `CustomEvent<LobbyJoinResponse>("lobby-entered", {detail:result,bubbles:true,composed:true})`. Shows loading/errors, disables duplicate requests, Enter joins if code nonempty otherwise creates. Custom element and HTMLElement event/tag types declared. Separate `game-menu.styles.ts` uses Lit `css`.

Visual design: dark navy gradient (#0b111c, #101827, #20334b), panel #182334, border #334155, teal #5eead4, text #e5edf8, muted #94a3b8. Flag emoji hero, FlagQuest heading, nickname, create button, join code and button, footer. Responsive panel, focus indicators, reduced-motion support. Name and palette chosen by assistant, not explicitly approved by developer.

`game-app` (`GameApp`): reactive `screen: "menu" | "lobby" | "game"`, `lobby: Lobby | null`, `playerId: string | null`. Handles `lobby-entered`, stores lobby/player ID, switches to lobby. Supplied lobby and game views are placeholders only; no socket integration. `main.ts` imports app and global CSS, HTML mounts `<game-app>`. Global CSS resets body margin, dark color scheme and min-height 100dvh.

`flag-display` (`FlagDisplay`): reactive `code` property initialized to empty, renders `<img src=${getFlagUrl(this.code)} alt="Country flag">`, max-width 400px, 4:3 aspect ratio, contain, rounded corners. For actual guessing use round URL rather than country code. Avoid exposing answer in alt text before reveal.

Game screen UI mockup only: round number/total, countdown and progress bar, centered flag, guess input and submit, correct/incorrect feedback, leaderboard with answered status and scores. No production Lit game screen code delivered. Use `endsAt` to compute `Math.max(0, Math.ceil((endsAt-Date.now())/1000))`, update locally about every 100ms, use `nextRoundAt` for reveal countdown. Clock skew affects display only; backend authoritative. Clean up interval/listeners in disconnectedCallback. Register listeners before subscribing to avoid missing immediate state emissions.

## Current implementation status

| Feature | Conversation status |
|---|---|
| Vite/TS/Lit frontend stack | Confirmed |
| Backend flag-icons installation | Confirmed |
| Express/Socket.IO scaffold and health endpoint | Supplied, unverified locally |
| Lobby CRUD subset and host transfer | Supplied, unverified locally |
| Frontend REST/session helpers | Supplied, unverified locally |
| Main menu and root shell | Supplied, unverified locally |
| Local flags and country loader | Supplied, unverified locally |
| Random non-repeating rounds, timers, scoring, answer matching, reveal, finish | Supplied, unverified locally |
| Public DTOs and typed socket events/handlers | Supplied, unverified locally |
| Frontend game socket service and round flag URL | Supplied, unverified locally |
| Live game snapshots/scoreboard data | Supplied backend, frontend mockup only |
| Actual lobby view, game screen, final results view | Pending |
| Secure sessions, reconnection, cleanup, rate limits, tests | Pending |
| Rematch, settings/ready handling, filters | Pending |
| Hosting/deployment | Undecided |

## Outstanding tasks and risks

- **Identity/authorization:** public UUIDs are visible in lobby/game responses and used as credentials. Anyone with them could impersonate a player/host or leave on another's behalf. Add private session token issuance on create/join, secure storage, server verification on subscribe and REST mutations, membership rechecks and appropriate expiry. This changes contracts; update both sides together. No account registration needed for initial private game.
- **Lifecycle:** wire lobby mutations to broadcasts; handle leaves during rounds, all remaining players already correct, empty lobbies, stale room memberships, deleted lobbies and finished game cleanup. Decide reconnect grace, resume, host departure and rematch behavior. Avoid orphaned timers/state. Do not silently remove players on temporary disconnect.
- **Validation/rate limits:** validate request bodies, code/name lengths, settings, runtime socket payloads; limit guess frequency to deter brute force. No current throttling. Verify Express/Node/socket versions and package layout against actual code.
- **Answer secrecy:** no private country code in pre-reveal DTOs or URLs; inspect SVG metadata, cache headers/ETag, and network responses. Opaque round URLs do not stop asset-content matching against public flags. Current flag route is unauthenticated. Decide access policy; if requiring credentials, account for img requests not supporting arbitrary Authorization headers directly.
- **State sync:** subscribe when entering lobby, re-subscribe on reconnect, handle initial state/reload, errors/ack timeouts, old rounds and out-of-order state. Keep the root app as source of UI state rather than tying socket subscriptions to transient views. Add explicit lobby update listener and leave behavior.
- **Game rules:** readiness and settings exist as fields only; no controls or enforcement yet. Rematch/reset absent. Score system, 5-second reveal, default settings and country pool are proposed defaults. Consider curated sovereign-country pool, territory toggle, region/difficulty, alias expansions, multiple choice, capitals mode only after core is playable.
- **Testing:** no tests or successful compilation were reported. Check TypeScript backend/frontend builds, runtime flag metadata, REST endpoints, socket contracts, timers, membership, scoring and stale events. Test two or more browser tabs, refresh/disconnect/reconnect, host/non-host starts, wrong and repeated guesses, deadline, reveal and final results.

## Suggested next development steps

1. Inspect actual repository and reconcile all supplied designs with existing code; identify missing files and verify dependencies, scripts and environment. Compile/typecheck both projects, fix real incompatibilities first.
2. Stabilize shared DTOs and socket/REST contracts. Add private session credentials before exposing the service publicly, ideally before wiring more client behavior. Add validation and membership checks.
3. Implement lobby state synchronization and a Lit waiting-room component: lobby code/copy, player list/host indicator, leave, host start; optional ready/settings controls only when corresponding backend operations exist.
4. Wire `game-app` to session restoration, socket subscription, lobby/game broadcasts, reconnect and screen transitions. Handle listener cleanup and loading/error states.
5. Implement Lit game screen and finished scoreboard, driven by `PublicGame`, opaque flag URL, local countdown, guess acknowledgements, reveal and final state. Guard duplicate/pending submissions and stale round feedback.
6. Add lifecycle cleanup, rate limiting, tests and a rematch flow if requested. Verify with multiple clients.
7. Select hosting and deployment configuration once core works; keep single-process state assumptions explicit. Docker/Caddy/Tunnel or managed Node hosting are options, not decisions. Add deployment documentation and environment examples.

## Reference resources discussed

- `https://github.com/hampusborgos/country-flags` — alternative original-proportion SVG/PNG assets.
- `https://github.com/lipis/flag-icons` — installed asset library.
- `https://restcountries.com/` — potential extra metadata source, not a runtime dependency.
- `https://developers.cloudflare.com/durable-objects/` — alternative serverless architecture discussed before Express selection.

Do not treat earlier hosting price estimates as current requirements. No host, domain, repository name, exact package versions, production URLs, license choice or test framework was confirmed.
