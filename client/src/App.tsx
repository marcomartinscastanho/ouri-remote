import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";

import { CLIENT_EVENTS, SERVER_EVENTS, getEligibleMoves } from "@ouri-remote/shared";

import type { GameStatePayload, MatchFoundPayload } from "@ouri-remote/shared";

import { createGameSocket } from "./network/socket";

type LobbyStatus = "idle" | "searching" | "matched" | "error";

function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Connecting...");
  const [match, setMatch] = useState<MatchFoundPayload | null>(null);
  const [game, setGame] = useState<GameStatePayload | null>(null);
  const [lobbyStatus, setLobbyStatus] = useState<LobbyStatus>("idle");
  const [lobbyMessage, setLobbyMessage] = useState("Ready to play.");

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
      setLobbyStatus("searching");
      setLobbyMessage("Waiting for an opponent...");
    });

    newSocket.on(SERVER_EVENTS.MATCH_FOUND, (payload: MatchFoundPayload) => {
      setMatch(payload);
      setLobbyStatus("matched");
      setLobbyMessage("Opponent found!");
    });

    newSocket.on(SERVER_EVENTS.MATCHMAKING_ERROR, (payload: { message: string }) => {
      setLobbyStatus("idle");
      setLobbyMessage(payload.message);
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
    if (!socket || !connected || lobbyStatus !== "idle") {
      return;
    }
    setMatch(null);
    setGame(null);
    setLobbyStatus("searching");
    setLobbyMessage("Searching for an opponent...");
    socket.emit(CLIENT_EVENTS.JOIN_QUEUE, { name });
  }

  function cancelSearch() {
    if (!socket || lobbyStatus !== "searching") {
      return;
    }
    socket.emit(CLIENT_EVENTS.LEAVE_QUEUE);
    setLobbyStatus("idle");
    setLobbyMessage("Search cancelled.");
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
          <input
            id="player-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={20}
            disabled={lobbyStatus === "searching"}
            placeholder="Your name"
          />
          {lobbyStatus === "idle" && (
            <button onClick={findOpponent} disabled={!connected}>
              Find opponent
            </button>
          )}
          {lobbyStatus === "searching" && <button onClick={cancelSearch}>Cancel search</button>}
        </>
      )}
      <p>{lobbyMessage}</p>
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
