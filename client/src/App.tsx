import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";

import { CLIENT_EVENTS, SERVER_EVENTS, getEligibleMoves } from "@ouri-remote/shared";

import type { GameStatePayload, MatchFoundPayload } from "@ouri-remote/shared";

import { createGameSocket } from "./network/socket";

function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Connecting...");
  const [match, setMatch] = useState<MatchFoundPayload | null>(null);
  const [game, setGame] = useState<GameStatePayload | null>(null);

  useEffect(() => {
    const newSocket = createGameSocket();

    newSocket.on("connect", () => {
      setConnected(true);
      setStatus("Connected. Ready to play.");
    });

    newSocket.on("disconnect", () => {
      setConnected(false);
      setStatus("Disconnected from server.");
    });

    newSocket.on(SERVER_EVENTS.QUEUE_JOINED, () => {
      setStatus("Waiting for an opponent...");
    });

    newSocket.on(SERVER_EVENTS.MATCH_FOUND, (payload: MatchFoundPayload) => {
      setMatch(payload);
      setStatus("Opponent found!");
    });

    newSocket.on(SERVER_EVENTS.GAME_STATE_UPDATED, (payload: GameStatePayload) => {
      setGame(payload);
    });

    newSocket.on(SERVER_EVENTS.GAME_MOVE_REJECTED, (payload: { message: string }) => {
      setStatus(payload.message);
    });

    newSocket.connect();
    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  function findOpponent() {
    if (!socket || !connected) return;

    setMatch(null);
    setGame(null);

    socket.emit(CLIENT_EVENTS.JOIN_QUEUE, { name });
    setStatus("Searching for an opponent...");
  }

  function playMove(holeIndex: number) {
    if (!socket || !match || !game) return;

    socket.emit(CLIENT_EVENTS.PLAY_MOVE, {
      roomId: game.roomId,
      holeIndex,
      expectedVersion: game.version,
    });
  }

  const eligibleMoves = game ? getEligibleMoves(game.state) : [];

  const canPlay =
    !!match && !!game && game.state.status === "playing" && game.state.currentPlayer === match.yourPlayerNumber;

  return (
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Strategy Game</h1>

      <p>
        Server: <strong>{connected ? "Connected" : "Disconnected"}</strong>
      </p>

      {!match && (
        <>
          <label htmlFor="player-name">Your name (optional)</label>
          <br />

          <input
            id="player-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={20}
            placeholder="Your name"
          />

          <p>
            <button onClick={findOpponent} disabled={!connected}>
              Find opponent
            </button>
          </p>
        </>
      )}

      <p>{status}</p>

      {match && game && (
        <>
          <h2>Game room</h2>

          <p>You are Player {match.yourPlayerNumber}</p>

          <p>
            Player 1: {match.room.players[1].name}
            {" — "}
            Score: {game.state.players[1].score}
          </p>

          <p>
            Player 2: {match.room.players[2].name}
            {" — "}
            Score: {game.state.players[2].score}
          </p>

          <h3>
            {game.state.status === "finished"
              ? `Player ${game.state.winner} wins!`
              : canPlay
                ? "Your turn"
                : `Player ${game.state.currentPlayer}'s turn`}
          </h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(6, 60px)",
              gap: "8px",
              marginTop: "24px",
            }}
          >
            {game.state.board.map((pieces, index) => {
              const eligible = canPlay && eligibleMoves.includes(index);

              return (
                <button
                  key={index}
                  onClick={() => playMove(index)}
                  disabled={!eligible}
                  style={{
                    height: "60px",
                    borderRadius: "50%",
                    border: eligible ? "3px solid green" : "1px solid #999",
                    background: eligible ? "#d9f7d9" : "#eee",
                    cursor: eligible ? "pointer" : "default",
                    fontSize: "18px",
                  }}
                >
                  {pieces || ""}
                </button>
              );
            })}
          </div>

          <p>Game version: {game.version}</p>
        </>
      )}
    </main>
  );
}

export default App;
