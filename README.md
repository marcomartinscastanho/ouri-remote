# Ouri Remote

A real-time, two-player online strategy board game inspired by Ouri (Mancala).

Players are matched online and take turns sowing pieces across a shared board. The game is designed to work in the browser, with a lightweight server managing matchmaking, game state, turn timers, and reconnection.

## Features

- Two-player online matchmaking.
- Real-time game updates using Socket.IO.
- Server-authoritative game logic.
- Turn timer with automatic random moves when time expires.
- Move validation and game-state versioning.
- Reconnection support after a page reload or temporary disconnection.
- A 60-second reconnection grace period.
- Immediate forfeit when a player deliberately leaves.
- Responsive interface for desktop and mobile.
- Player name persistence in the browser.

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Backend | NestJS, TypeScript |
| Real-time communication | Socket.IO |
| Shared game logic and types | TypeScript |
| Testing | Vitest |
| Package management | npm workspaces |
| Data storage | In-memory (no database) |
| Authentication | None |

## Project Structure

```text
project/
├── client/                 # React frontend
├── server/                 # NestJS backend and Socket.IO gateway
├── shared/                 # Shared game engine, types and network events
├── package.json            # Root workspace configuration
└── tsconfig.base.json      # Shared TypeScript configuration
```

## Requirements

- Node.js
- npm

## Installation

Clone the repository and install dependencies from the project root:

```bash
npm install
```

## Running Locally

Start the backend:

```bash
npm run dev:server
```

Start the frontend in a separate terminal:

```bash
npm run dev:client
```

The frontend currently connects to the backend at:

```text
http://localhost:3001
```

This URL is intended for local development and will be made configurable for deployment.

## Building

Build all workspace packages from the project root:

```bash
npm run build
```

The build order is:

1. Shared package
2. Backend
3. Frontend

## Game Rules

- The board contains 12 holes, with 6 holes per player.
- Each hole starts with 4 pieces, for a total of 48 pieces.
- Players select a non-empty hole on their own side and sow its pieces one at a time.
- The starting hole is skipped during subsequent circuits.
- Captures occur on the opponent's side when the final piece lands in a hole containing 2 or 3 pieces.
- Captures may continue backwards through consecutive eligible holes on the opponent's side.
- The first player to score 25 pieces wins.

Move eligibility also follows additional rules enforced by the shared game logic.

## Matchmaking and Reconnection

Matchmaking uses an in-memory FIFO queue.

When a match is created, each player receives a reconnection token. The browser stores this token in `localStorage`, allowing the player to restore their session after a reload or temporary disconnection.

- Reconnection grace period: 60 seconds.
- If the disconnected player reconnects in time, their game is restored.
- If the grace period expires, the disconnected player forfeits.
- A deliberate departure causes an immediate forfeit.

**Important:** Rooms and player sessions are stored in server memory. Restarting or redeploying the backend destroys active matches and invalidates their reconnection sessions.

## Testing

The backend uses Vitest.

Run the backend tests:

```bash
npm test -w server
```

Individual test files can be run with:

```bash
npm test -w server -- game.gateway.spec.ts
```

## Deployment

Deployment configuration is not yet finalized.

The backend requires a hosting environment that supports a persistent Node.js process and WebSocket connections. The frontend can be deployed as a static site.

The current implementation uses in-memory game sessions, so active games will not survive backend restarts or redeployments.

## Development Notes

- The `shared` package is used by both frontend and backend.
- Vite resolves the shared package directly from its TypeScript source.
- The backend uses the compiled shared package.
- Relative TypeScript imports in the shared and backend packages use `.js` extensions for Node.js module resolution.
- Socket lifecycle management in `App.tsx` uses an empty dependency array so the socket remains stable throughout the app lifecycle.

## License

Not yet specified.
