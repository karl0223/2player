# DuoPlay – Play Together, Anywhere

DuoPlay is a real-time online arcade for two players. Pick one of 40 games, then choose **2 Players** to create a private room and send the invitation link to a friend anywhere in the world, or **Vs AI** to play the computer straight away at Easy, Medium or Hard. No accounts are needed.

```
https://your-app.onrender.com/room/X7K92P
```

- **40 multiplayer games in 5 categories**: Strategy & Board, Casual & Quick, Arcade & Action (real-time), Puzzle & Math, and Classic & Party. The home page groups the games by category and has category filters and search.
- **Single-player vs AI in every game**: each game has its own computer opponent (minimax with alpha-beta, nim-sum, probability-density Battleship hunting, Knuth-style Mastermind, expectimax 2048, ball-trajectory prediction and more) with Easy, Medium and Hard levels. The AI plays fair: it sees exactly what a human in its seat would see and its moves go through the same server validation.
- **Random matchmaking**: "Find a random player" on any game puts you in that game's queue and pairs you with the next real person searching for the same game. Both confirm on a Match Found screen, then a 3-second countdown starts the game. No bots, ever.
- **Live player counts**: the header shows how many people are on the site right now, and every game card and mode screen shows how many are on that game, all from real server presence data.
- **Step-by-step tutorials**: every game has a "How to play" walkthrough on its mode screen and inside the match.
- **Real-time arcade games**: Pong, Air Hockey, Snake Duel, Tank Battle, Mini Battle Arena, Brick Breaker Duel and Mini Racing Duel are simulated on the server about 30 times a second. Players send only their controls (joystick, buttons, swipes or keyboard).
- **Server-authoritative**: the server checks every move, controls the turns and decides the winner. Clients only send what they intend to do.
- **Private information stays private**: hidden boards, hands, codes and sealed picks never reach the opposing player. This covers Battleship, Mastermind, Codebreaker, Who Is It?, Color Clash, Blackjack, Sudoku Race, Number Battle, both Rock Paper Scissors games, and the server's dice and shuffle state.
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
│       ├── games/          One board component per game (UI only, loaded on demand)
│       │   └── arcade/     Canvas renderer, joystick and touch controls for real-time games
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
│   ├── game-rules/         Pure rule modules – one per game (+ optional real-time tick)
│   ├── ai/                 Computer opponents – one per game, plus shared search helpers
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
| `MATCHMAKING_TIMEOUT_MINUTES` | `5` | How long a random-match search runs before giving up |
| `MATCH_READY_SECONDS` | `30` | Time matched players have to press Ready |
| `MATCH_DISCONNECT_GRACE_SECONDS` | `8` | How long a matched player may be disconnected before the match is cancelled |
| `PRESENCE_TTL_SECONDS` | `75` | A browser stops counting as online after this long without a heartbeat |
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

### Real-time games

Arcade modules add an optional `realtime` block to the same game interface:

```ts
realtime: {
  inputSchema: ZodSchema;                        // e.g. { mx, my, fire } or { x }
  applyInput(state, player, input): void;        // store the player's latest controls
  tick(state, dtMs): boolean;                    // advance the physics; true = send a frame
}
```

- **Loop:** the server runs a 30 Hz loop for every live match and sends each player a `game_tick` frame.
- **Controls:** clients send their controls with `game_input`. These messages are tiny, may be dropped without harm, and have their own rate limit.
- **Disconnects:** if either player goes offline, the match pauses. A short countdown runs when it resumes.
- **Saving:** live matches are saved to the database every few seconds.
- **Chance:** games with dice, decks or generated boards use a seeded random generator that is part of the saved game state. It never appears in what clients receive, so nobody can predict the next card or roll.

### Single-player vs AI

Choosing a game opens `/play/:gameType`, where the player picks **2 Players** or **Vs AI**. The difficulty picker appears only after choosing Vs AI.

- **Rooms:** an AI room is an ordinary room whose second seat is a bot (`isBot`, always online, with an unguessable token so nobody can take the seat). The match starts as soon as the room is created, so there is no waiting room.
- **Bot runner** (`server/src/rooms/BotRunner.ts`): after every state change it asks the game's AI for a delay, shows "AI is thinking…", then calls `choose()` with `liveView(room, aiSeat)`, the same filtered view a human in that seat receives. The move goes through `rooms.move()`, so the AI cannot make an illegal move or see hidden information. Real-time games call `control()` every frame before the physics step.
- **AIs** live in `shared/ai/games/*.ts` and implement `GameAI` (`delay`, `choose`, and optionally `observe`, `control`, `comment`). Search-based AIs run under a time budget (about 40, 120 and 450 ms for Easy, Medium and Hard) so they never block the event loop. In pure-luck games (Dots Race, War) and Truth or Dare, the level makes no difference, and the mode screen says so.
- **Results and stats:** match records carry `mode`, `difficulty` and `durationMs`. The results screen shows both scores, the winner, the level and the duration, with Play Again, Change Difficulty and Return to Game Menu. Each browser keeps its own AI win/loss/draw record per game and level (in `localStorage`), separate from the multiplayer history.

### Live presence and random matchmaking

Both run inside the existing Socket.IO server, so no extra service is needed.

**Counting rules** (`server/src/presence/PresenceTracker.ts`):
- **What counts as a player:** one *player* is one browser. Each browser keeps an anonymous random id in `localStorage`, and all its tabs share it, so five tabs still count once. Guests need nothing more. If accounts are added later, the account id can replace the browser id.
- **Who is online:** a browser is online while at least one of its tabs is connected **and** has sent a heartbeat (every 20 s) within the last 75 s. Closing a tab removes it immediately. A sleeping laptop or frozen phone tab drops out when its heartbeats stop.
- **Background tabs:** a tab that is only browsing stops sending heartbeats while hidden. Tabs that are searching for a match or seated in a room keep counting.
- **Per-game counts:** each game counts the unique browsers that are viewing its mode screen or playing it. A browser counts once per game.
- **Anti-inflation:** sockets that never identify themselves aren't counted, and one IP address can add at most 12 browsers, so scripted ids can't inflate the numbers.
- **Updates:** counts are pushed to everyone at most once per second, and only when they change.

**Matchmaking rules** (`server/src/matchmaking/Matchmaker.ts` and `server/src/socket/index.ts`):
- **Queues:** there is one first-come-first-served queue per game, and players are only ever matched within the same game.
- **One search per browser:** each browser can have one search at a time, even across tabs, and is never matched with itself. A player who is already in a live match, or on a Match Found screen, can't search.
- **No duplicate matches:** queue operations are synchronous on Node's single thread, so a ticket is removed in the same step that pairs it, even when requests arrive at the same moment.
- **Leaving the queue:** cancelling or closing the tab removes a search immediately. A search expires after `MATCHMAKING_TIMEOUT_MINUTES` (default 5).
- **Match Found:** the server creates a private room and seats both players. Each has `MATCH_READY_SECONDS` (default 30) to press Ready, and then a 3 s countdown starts the game. Countdown times are sent as "milliseconds remaining", so phones with a wrong clock still show the right number.
- **If it falls through:** if someone declines, doesn't ready up in time, or disconnects for more than `MATCH_DISCONNECT_GRACE_SECONDS` (default 8), the other player goes straight back into the queue with their original place.
- **Single server:** like rooms, presence and queues live in the server's memory, which suits a single Render instance. Running several instances would need a shared store such as Redis.

### Socket events

| Client → server | Server → client |
|-----------------|-----------------|
| `create_room` (with `mode` and `difficulty`), `presence_hello`, `presence_heartbeat`, `find_match`, `cancel_match`, `decline_match`, `join_room`, `player_ready`, `make_move`, `game_input`, `restart_game`, `change_game`, `set_ai_difficulty`, `rename`, `send_chat`, `leave_room`, `request_game_state` | `room_created`, `room_joined`, `room_updated`, `player_connected`, `player_disconnected`, `player_left`, `game_started`, `game_updated`, `turn_changed`, `game_finished`, `game_tick`, `game_restarted`, `chat_message`, `room_closed`, `room_error` |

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
| **Reversi** | Standard 8×8 Othello. A player with no legal move is skipped. The game ends when neither player can move, and the most discs wins. |
| **Checkers** | American rules. Captures are mandatory, multi-jumps continue, and pieces are crowned on the far row. A player with no legal moves loses. 80 moves without progress is a draw. |
| **Chinese Checkers** | Two players on the full 121-hole star. Marbles step to the next hole or chain hops. You win by filling the opposite triangle, and a blocking rule stops a rival from spoiling it. |
| **Nine Men's Morris** | Place, move and fly phases. A mill removes an enemy piece, and pieces in mills are protected. A player with fewer than 3 pieces or no moves loses. |
| **Backgammon** | Full movement rules: the bar, hitting, bearing off, and using as many dice as possible (the larger die if only one can be played). Wins can be gammons and backgammons. |
| **Mini Shogi** | 5×5 Gogo shogi with promotions and drops. Two unpromoted pawns can't share a file, and a pawn can't be dropped to give checkmate. Moves that leave your king in check aren't allowed. Checkmate wins. |
| **Mancala** | Kalah with 6 pits and 4 seeds each. Ending in your store gives an extra turn, and ending in an empty pit on your side captures. |
| **Dots Race** | Players roll a die and race along a 40-dot trail with boosts and slides. Landing on your rival bumps them back 3, and a 6 rolls again. You must land exactly on 40. |
| **Hangman Duel** | Players take turns guessing letters. Each hit scores a point and keeps your turn, and finishing or solving the word earns a bonus. Three words, and the secret word is hidden from both players. |
| **Ultimate Tic-Tac-Toe** | Classic rules: where you play sends your rival to that board, and three claimed boards in a row wins. |
| **Who Is It?** | 24 drawn characters. The server answers every question truthfully and flips characters down automatically. A wrong guess loses. |
| **Codebreaker Duel** | Bulls and cows with 4 different digits. Both codes are secret. The second player gets one more turn to equalise. |
| **Memory Match Duel** | 12 pairs. A match scores and gives another go. Face-down cards are never sent to either player. |
| **Pong, Air Hockey, Brick Breaker** | Real-time paddle games played vertically, with your side always at the bottom. Drag or use the arrow keys. |
| **Snake Duel, Tank Battle, Mini Battle Arena, Mini Racing Duel** | Real-time arena games with swipe and D-pad, a joystick with buttons, or WASD/arrows and Space. |
| **Make 24** | Exact fraction arithmetic and a safe expression parser. Every deal is guaranteed to have a solution. First to 5. |
| **Word Search Duel** | A 10×10 grid with 8 themed words placed in any direction. Players race to claim them. |
| **Sudoku Race** | Generated puzzles with exactly one solution. Each player's grid is private, and 3 mistakes knock you out. |
| **2048 Duel** | Both players start from the same position, with a 3-minute server-side timer. Reaching 2048 wins instantly. |
| **Number Battle** | A secret-bid card game (GOPS-style) with prizes 1–9. Tied rounds carry the prize forward. |
| **Color Clash** | A 108-card UNO-style deck. Skip and Reverse give you another turn, and +2 and +4 make your rival draw. Wild +4 is only allowed when you have no card of the current colour. |
| **War** | Both players flip together. Ties trigger war, and the player with more cards after 40 battles wins. |
| **Blackjack Duel** | Head-to-head 21. Your first card is hidden from your rival, and a natural blackjack beats 21. First to 3. |
| **Truth or Dare Duel** | Family-friendly prompts. The opponent judges whether you completed the challenge. First to 5. |
| **Rock Paper Scissors Lizard Spock** | All 10 winning combinations, with sealed picks. Best of 3, 5 or 10. |

The starting player alternates every match.

---

## Tests

```bash
npm test
```

332 tests in 18 suites:

- **`tests/games/*.test.ts`**: every game's rules are tested on their own for wins, draws, invalid moves, turn order and hidden information. Arcade games are tested by running their simulations with scripted controls.
- **`tests/expansion.test.ts`**: checks that the catalogue has 40 games, starts a match of every game over a real socket and confirms the random-number state is never sent, and tests real-time frames, controls, outsider input and pausing on disconnect. Hidden-information views are tested for Battleship, Mastermind and Rock Paper Scissors.
- **`tests/roomManager.test.ts`**: room creation, unique codes, joining, capacity, token authentication, reconnection, turn validation, stale and duplicate moves, history, rematches, host-only actions, forfeits, expiry, restoring after a restart, and per-viewer snapshots.
- **`tests/ai.test.ts`**: every one of the 40 games has an AI. Each game is played AI-vs-AI at every level to check it makes only legal moves and finishes; stronger levels must beat weaker ones (Hard never loses Tic-Tac-Toe; Hard beats Easy in Connect 4, Reversi, Checkers, Gomoku, Nim, Battleship and more); and the AI never receives hidden information.
- **`tests/aiRooms.test.ts`**: single-player rooms over a real socket: instant start, bot replies, a full match to the end with mode, difficulty and duration recorded, changing difficulty, the bot seat can't be taken, and the bot drives a real-time game.
- **`tests/socket.test.ts`**: a real server with Socket.IO clients. Covers the HTTP API, security headers, create and join, input validation and sanitising, full rooms, impersonation attempts, synchronised state, double-click moves, simultaneous RPS picks, secret privacy across every payload, disconnects and token reconnection, restart and change-game permissions, host leave, rate limiting, and chat (delivery, text cleanup, outsiders blocked, spam limits, history after reconnecting, and chat never invalidating a move).

The integration tests use the in-memory store, so they don't need a database.

## Troubleshooting

- **"Client build not found"**: run `npm run build` before `npm start`, or use `npm run dev`.
- **Prisma "Environment variable not found: DATABASE_URL"** when running migrations: set it in `.env`. The app itself runs without it in development.
- **Players are logged out after a deploy**: make sure `SESSION_SECRET` stays the same between deploys. The Blueprint generates it once.
- **Both tabs show the same player**: a browser profile shares one guest identity per room. Use a private window or another browser for the second player.
