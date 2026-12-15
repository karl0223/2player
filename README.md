# DuoPlay – Play Together, Anywhere

DuoPlay is a real-time online arcade for two players. Pick one of 10 classic games and create a private room. Then send the invitation link to a friend anywhere in the world. No accounts are needed.

```
https://your-app.onrender.com/room/X7K92P
```

- **10 multiplayer games**: Tic-Tac-Toe, Dots and Boxes, SOS, Connect 4, Gomoku, Nim, Paper Soccer, Battleship, Rock Paper Scissors (best of 3/5/10) and Mastermind
- **Server-authoritative**: the server checks every move, controls the turns and decides the winner. Clients only send what they intend to do.
- **Private information stays private**: Battleship fleets, Mastermind codes and Rock Paper Scissors picks never reach the opposing player.
- **Guest identities with reconnection**: you can refresh the page, close the tab or lose Wi-Fi, and you rejoin the same seat in the same match.
- **Persistent**: rooms, players, match state and history are stored in PostgreSQL, so matches survive a server restart.
- **In-room chat**: text chat with quick replies (on desktop it sits next to the board; on phones it opens from a floating button with an unread badge). History is kept with the room and returns after a reconnect.
- **Mobile-first**: works on phones from 320px wide, with a sticky Create button, boards sized to fit the screen, and safe-area support.
- **One service on Render**: Express serves the React build, the API and Socket.IO from a single domain.

---

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | React 19, Vite 7, TypeScript, Tailwind CSS 4, React Router 7, Lucide icons, Socket.IO client |
| Backend  | Node.js (≥ 20.19), Express 5, Socket.IO 4, Zod, Helmet, express-rate-limit |
| Database | PostgreSQL + Prisma ORM 6 |
| Tests    | Vitest (game rules, room manager and real Socket.IO integration tests) |
| Deploy   | Render web service + Render PostgreSQL (`render.yaml` Blueprint) |

## Project structure

```
duoplay/
├── client/                 React app (Vite root)
│   ├── index.html
│   ├── public/
│   └── src/
│       ├── components/     Buttons, badges, modals, invite panel…
│       ├── contexts/       Socket, sound (WebAudio), toasts
│       ├── games/          One board component per game (UI only)
│       ├── hooks/          useRoom – join/resume/sync/actions
│       ├── pages/          Home, Room (name entry, waiting room, game screen)
│       ├── services/       socket.io client, REST, session token storage
│       └── utils/
├── server/src/
│   ├── socket/             Socket.IO event handlers (validation, auth, rate limit)
│   ├── rooms/              RoomManager – authoritative room & match state
│   ├── games/              Server-side move pipeline (schema → turn → rules)
│   ├── middleware/         Rate limiters
│   ├── services/           Secure room codes & session tokens
│   ├── database/           Store interface, Prisma (PostgreSQL) store, memory store
│   ├── utils/              Validation schemas, sanitising, logger
│   ├── app.ts              Express app (Helmet, CORS, API, static files)
│   ├── server.ts           HTTP + Socket.IO composition, cleanup job
│   └── index.ts            Entry point, graceful shutdown
├── shared/
│   ├── types/              Shared TypeScript types & socket event contracts
│   ├── game-rules/         Pure rule modules – one per game
│   └── constants/          Game catalogue, limits, colours
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── tests/                  Vitest suites
├── render.yaml             Render Blueprint
└── .env.example
```

Every game is a pure module in `shared/game-rules/` that implements the same interface:

```ts
interface GameModule<State, View, Move> {
  moveSchema: ZodSchema<Move>;               // strict move validation
  create(options, starter): State;           // new match
  applyMove(state, player, move): Result;    // pure – never mutates
  view(state, viewer): View;                 // per-player projection with secrets removed
  summary(state): string;                    // history text
}
```

The React boards in `client/src/games/` only draw the view and send moves. The server runs the rules and stores the results.

---

## Run locally

### 1. Install

```bash
npm install
cp .env.example .env
```

`npm install` also runs `prisma generate`.

### 2a. Quick start (no database)

Leave `DATABASE_URL` empty in `.env`, then run:

```bash
npm run dev
```

- Client (Vite): http://localhost:5173
- Server (Express + Socket.IO): http://localhost:3000. Vite forwards `/api` and `/socket.io` to it.

Without a database, rooms are kept in memory and are lost when the server restarts.

To try multiplayer on one machine, open the invitation link in a **different browser or a private window**. Each browser profile gets its own guest identity.

### 2b. With PostgreSQL

Start a database, for example with Docker:

```bash
docker run --name duoplay-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=duoplay -p 5432:5432 -d postgres:16
```

Set the connection string in `.env`:

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/duoplay
```

Apply the migrations and start the app:

```bash
npm run db:migrate
npm run dev
```

### Play with a friend on another network during development

Your friend can't reach `localhost`. Either deploy to Render (see below) or run a production build and expose it with a tunnel such as `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`.

### Production build locally

```bash
npm run build      # prisma generate + vite build + bundle the server
npm start          # serves everything on http://localhost:3000
```

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Server (tsx watch) and Vite dev server together |
| `npm run build` | `prisma generate`, client build to `dist/client`, server bundle to `dist/server` |
| `npm start` | Start the production server |
| `npm run start:render` | `prisma migrate deploy`, then start (used on Render) |
| `npm run db:migrate` | Apply migrations (`prisma migrate deploy`) |
| `npm run db:migrate:dev` | Create a new migration after editing `schema.prisma` |
| `npm run db:studio` | Open Prisma Studio |
| `npm test` | Run the full test suite |
| `npm run typecheck` | Type-check the client and the server |

---

## Deploy on Render

### Option A: Blueprint (recommended)

1. Push this project to a GitHub or GitLab repository.
2. In the Render dashboard, choose **New → Blueprint** and select the repository.
3. Render reads `render.yaml` and creates:
   - **duoplay-db**: a PostgreSQL database
   - **duoplay**: a Node web service with `DATABASE_URL` linked to the database and a generated `SESSION_SECRET`
4. Click **Apply**. Render then runs these steps:
   - Build: `npm ci --include=dev && npm run build`
   - Start: `npm run start:render`, which runs `prisma migrate deploy` and then starts Express
   - Health check: `GET /api/health`
5. Open `https://<your-service>.onrender.com`, create a room and share the link.

### Option B: manual setup

1. **New → PostgreSQL**: create a database and copy its *Internal Database URL*.
2. **New → Web Service**: connect the repository and use these settings:
   - Runtime: **Node**
   - Build command: `npm ci --include=dev && npm run build`
   - Start command: `npm run start:render`
   - Health check path: `/api/health`
   - Environment:
     - `NODE_ENV=production`
     - `NODE_VERSION=22`
     - `DATABASE_URL=<internal database URL>`
     - `SESSION_SECRET=<32+ random characters>`

### Notes for Render

- **WebSockets** work on Render web services without any extra setup. The client connects to the same origin, so no CORS or URL configuration is needed. Render's public URL (`RENDER_EXTERNAL_URL`) is also allowed automatically.
- **`PORT`** is provided by Render, and the server reads `process.env.PORT`.
- **Free plan cold starts**: a free web service goes to sleep after a period of inactivity. Matches are stored in PostgreSQL, so after a wake-up or restart both players reconnect to the same match automatically.
- **Free PostgreSQL databases expire after 30 days** on Render. For long-term use, choose a paid database plan in `render.yaml`.
- **Graceful shutdown**: on `SIGTERM` (during deploys) the server notifies clients, writes all pending room state and closes cleanly.
- **Single instance**: room state is kept in memory and written to PostgreSQL. Run **one** instance of the web service. Running several would need the Socket.IO Redis adapter and sticky sessions.

---

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | *(empty)* | PostgreSQL URL. If empty, the server uses in-memory storage (development only). |
| `SESSION_SECRET` | dev value | HMAC key used to hash guest session tokens. **Required in production.** |
| `PORT` | `3000` | HTTP port |
| `NODE_ENV` | `development` | `production` enables production behaviour |
| `CORS_ORIGINS` | *(empty)* | Extra comma-separated origins allowed to call the API and socket |
| `ROOM_TTL_HOURS` | `24` | A room expires after this many hours without activity |
| `CLEANUP_INTERVAL_MINUTES` | `10` | How often expired rooms are removed |
| `ROOM_CREATE_LIMIT` | `30` | Rooms one IP may create per 10 minutes |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` or `silent` |

---

## How multiplayer works

```
Player 1 ─┐                         ┌──────────────────────────────┐
          ├── WebSocket (Socket.IO) │ Express + Socket.IO          │
Player 2 ─┘    same origin          │  ├─ zod validation           │
                                    │  ├─ seat authentication      │
                                    │  ├─ RoomManager (authority)  │──► PostgreSQL (Prisma)
                                    │  └─ per-player views         │    rooms · players · matches
                                    └──────────────────────────────┘
```

1. **Create**: `create_room` starts a room with a random 6-character code from an unambiguous alphabet (`crypto.randomInt`). The creator becomes Player 1 and receives a 256-bit guest session token. The server stores only an HMAC-SHA256 hash of the token.
2. **Join**: opening `/room/CODE` shows the game and the host's name (`GET /api/rooms/:code`). Players enter their name, and `join_room` gives them seat 2 and their own token. A third person gets a "room full" screen.
3. **Ready**: Player 2 is ready when they join. Player 1 clicks *Ready*, and the match starts (`game_started`).
4. **Play**: clients send `make_move { roomCode, move, version }`. The server:
   - takes the player's seat from the socket's authenticated session, never from the payload
   - checks the move against the game's strict Zod schema (extra fields such as `winner` are rejected)
   - checks the turn, and checks `version` for turn-based phases to drop stale or double-clicked moves
   - runs the game's pure rules, then calculates winners and scores
   - sends each player **their own** view (`game_updated`, `turn_changed`, `game_finished`)
5. **Reconnect**: the token is saved in the browser per room. After a refresh or a dropped connection, `join_room { token }` puts the player back in their seat. The opponent sees *player_disconnected* and *player_connected* notices while the match is held.
6. **Rematch, change game and leave**: the host can restart or switch games at any time. Player 2 can ask for a rematch after a match. If Player 2 leaves during a match, they forfeit and their seat opens up. If the host leaves, the room closes.
7. **Expiry**: rooms with no activity for `ROOM_TTL_HOURS` are removed from memory and the database by a cleanup job.

### Socket events

| Client → server | Server → client |
|-----------------|-----------------|
| `create_room`, `join_room`, `player_ready`, `make_move`, `restart_game`, `change_game`, `rename`, `send_chat`, `leave_room`, `request_game_state` | `room_created`, `room_joined`, `room_updated`, `player_connected`, `player_disconnected`, `player_left`, `game_started`, `game_updated`, `turn_changed`, `game_finished`, `game_restarted`, `chat_message`, `room_closed`, `room_error` |

Every client event answers through an acknowledgement callback: `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

### Security

- Server-side game validation, with turn order and winners calculated only on the server
- Zod validation on every socket payload and API parameter
- Rate limiting: 120 HTTP requests per minute per IP, a token bucket for each socket, a stricter limit for chat messages, and a limit on room creation per IP
- Secure random room codes and guest tokens. Tokens are compared in constant time and stored only as HMACs.
- Helmet headers, including a strict Content Security Policy
- A CORS allow-list
- Player names are normalised and stripped of control, bidi and `<>` characters, and React escapes all output
- No secret game data in broadcasts: each socket gets a per-player `view()`, which the tests check
- All secrets come from environment variables

---

## Games and rules

| Game | Rules implemented |
|------|-------------------|
| **Tic-Tac-Toe** | 3×3. Player 1 is X and Player 2 is O. Win and draw detection, with the winning line highlighted. |
| **Dots and Boxes** | 3×3, 4×4 or 6×6 boxes. Closing a box scores a point and gives another turn. Boxes take the owner's colour. Highest score wins. |
| **SOS** | 5×5, 6×6 or 8×8. Place S or O. Each S-O-S in any direction scores, and scoring gives another turn. Highest score at a full board wins. |
| **Connect 4** | 7 columns × 6 rows with gravity. Horizontal, vertical and diagonal four-in-a-row. A full board is a draw. |
| **Gomoku** | 15×15. The starter plays black. Five or more in a row wins. |
| **Nim** | Piles of 3, 5 and 7. Take one or more from a single pile. Taking the last object wins. |
| **Paper Soccer** | 8×10 field with goals 2 wide. Move along unused lines to neighbouring points. Landing on a used point or the edge bounces, so the same player moves again. Goals and own goals count, and a player who cannot move loses. Player 2's view is flipped so each player attacks upwards. |
| **Battleship** | Private 10×10 grids with a classic fleet (5, 4, 3, 3, 2). Place ships by hand or at random. Shows hits, misses and sinks. You win when the whole enemy fleet is sunk. Enemy ships are shown only when they sink or at game end. |
| **Rock Paper Scissors** | Picks are made at the same time and hidden until both players have chosen. Best of 3, 5 or 10, where the first to win a majority takes the match. Draw rounds don't count. |
| **Mastermind** | 6 colours, a 4-peg code and 10 attempts, with exact and partial feedback. The codemaker's secret is hidden from the codebreaker. Roles swap every rematch. |

The starting player alternates every match.

---

## Tests

```bash
npm test
```

78 tests in 12 suites:

- **`tests/games/*.test.ts`**: each of the 10 games is tested on its own for wins, draws, invalid moves, turn order and immutability. Hidden-information views are tested for Battleship, Mastermind and Rock Paper Scissors.
- **`tests/roomManager.test.ts`**: room creation, unique codes, joining, capacity, token authentication, reconnection, turn validation, stale and duplicate moves, history, rematches, host-only actions, forfeits, expiry, restoring after a restart, and per-viewer snapshots.
- **`tests/socket.test.ts`**: a real server with Socket.IO clients. Covers the HTTP API, security headers, create and join, input validation and sanitising, full rooms, impersonation attempts, synchronised state, double-click moves, simultaneous RPS picks, secret privacy across every payload, disconnects and token reconnection, restart and change-game permissions, host leave, rate limiting, and chat (delivery, text cleanup, outsiders blocked, spam limits, history after reconnecting, and chat never invalidating a move).

The integration tests use the in-memory store, so they don't need a database.

## Troubleshooting

- **"Client build not found"**: run `npm run build` before `npm start`, or use `npm run dev`.
- **Prisma "Environment variable not found: DATABASE_URL"** when running migrations: set it in `.env`. The app itself runs without it in development.
- **Players are logged out after a deploy**: make sure `SESSION_SECRET` stays the same between deploys. The Blueprint generates it once.
- **Both tabs show the same player**: a browser profile shares one guest identity per room. Use a private window or another browser for the second player.
