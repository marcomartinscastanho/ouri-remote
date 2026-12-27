import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";

import { CLIENT_EVENTS, SERVER_EVENTS, getEligibleMoves } from "@ouri-remote/shared";

import type {
  AutoMovePlayedPayload,
  GameStatePayload,
  MatchFoundPayload,
  TurnStartedPayload,
} from "@ouri-remote/shared";

import { PlayerPanel } from "./components/PlayerPanel";
import { TurnTimer } from "./components/TurnTimer";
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
  const [turnDeadline, setTurnDeadline] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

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

    newSocket.on(SERVER_EVENTS.TURN_STARTED, (payload: TurnStartedPayload) => {
      setTurnDeadline(payload.deadline);
    });

    newSocket.on(SERVER_EVENTS.AUTO_MOVE_PLAYED, (payload: AutoMovePlayedPayload) => {
      setStatus(`Player ${payload.playerNumber} ran out of time. An automatic move was played.`);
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!turnDeadline) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRemainingSeconds(null);
      return;
    }

    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setRemainingSeconds(remaining);
    };

    updateCountdown();

    const interval = window.setInterval(updateCountdown, 250);
    return () => window.clearInterval(interval);
  }, [turnDeadline]);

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

          <div
            style={{
              display: "flex",
              gap: "12px",
              marginTop: "16px",
              marginBottom: "20px",
            }}
          >
            <PlayerPanel
              playerNumber={1}
              name={match.room.players[1].name}
              score={game.state.players[1].score}
              isCurrentTurn={game.state.currentPlayer === 1}
              isYou={match.yourPlayerNumber === 1}
            />

            <PlayerPanel
              playerNumber={2}
              name={match.room.players[2].name}
              score={game.state.players[2].score}
              isCurrentTurn={game.state.currentPlayer === 2}
              isYou={match.yourPlayerNumber === 2}
            />
          </div>

          <h3 style={{ textAlign: "center" }}>
            {game.state.status === "finished"
              ? game.state.winner === match.yourPlayerNumber
                ? "You won!"
                : "You lost!"
              : canPlay
                ? "Your turn — choose a hole"
                : `Waiting for ${match.room.players[game.state.currentPlayer].name}...`}
          </h3>
          {game.state.status === "playing" && <TurnTimer remainingSeconds={remainingSeconds} />}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 60px)",
              gap: "8px",
              marginTop: "24px",
            }}
          >
            {[0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6].map((index) => {
              const pieces = game.state.board[index];
              const eligible = canPlay && eligibleMoves.includes(index);

              return (
                <button
                  key={index}
                  onClick={() => playMove(index)}
                  disabled={!eligible}
                  style={{
                    height: "60px",
                    width: "60px",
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
          <button
            onClick={() => {
              const confirmed = window.confirm("Are you sure you want to leave? You will forfeit the game.");
              if (confirmed) {
                socket?.emit(CLIENT_EVENTS.LEAVE_GAME);
              }
            }}
          >
            Leave game
          </button>
        </>
      )}
    </main>
  );
}

export default App;
