import { useEffect, useRef, useState } from "react";

import { CLIENT_EVENTS, SERVER_EVENTS, getEligibleMoves } from "@ouri-remote/shared";

import type {
  AutoMovePlayedPayload,
  GameStatePayload,
  MatchFoundPayload,
  ReconnectFailedPayload,
  ReconnectSuccessPayload,
  TurnStartedPayload,
} from "@ouri-remote/shared";

import { GameResult } from "./components/GameResult";
import { GameScreen } from "./components/game/GameScreen";
import { Lobby } from "./components/lobby/Lobby";
import { createGameSocket } from "./network/socket";

import "./App.css";

type LobbyStatus = "idle" | "searching" | "matched" | "error";

function App() {
  const socketRef = useRef<ReturnType<typeof createGameSocket> | null>(null);
  const [connected, setConnected] = useState(false);
  const [name, setName] = useState(() => {
    return localStorage.getItem("ouri-player-name") ?? "";
  });
  const [match, setMatch] = useState<MatchFoundPayload | null>(null);
  const [game, setGame] = useState<GameStatePayload | null>(null);
  const [lobbyStatus, setLobbyStatus] = useState<LobbyStatus>("idle");
  const [lobbyMessage, setLobbyMessage] = useState("Ready to play.");
  const [turnDeadline, setTurnDeadline] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [lastMoveIndices, setLastMoveIndices] = useState<number[]>([]);
  const [gameFeedback, setGameFeedback] = useState("");
  const previousGameRef = useRef<GameStatePayload | null>(null);
  const automaticMoveRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem("ouri-player-name", name);
  }, [name]);

  // Socket connection and event listeners
  useEffect(() => {
    const socket = createGameSocket();
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("SOCKET CONNECTED:", socket.id);
      setConnected(true);
      const reconnectToken = localStorage.getItem("ouri-reconnect-token");
      if (reconnectToken) {
        setLobbyMessage("Restoring your game...");
        socket.emit(CLIENT_EVENTS.RECONNECT, { token: reconnectToken });
      } else {
        setLobbyMessage("Ready to play.");
      }
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setLobbyMessage("Disconnected from the server. Reconnecting...");
      setGameFeedback("Connection lost. The game may have ended.");
    });

    socket.on("connect_error", (error) => {
      console.error("SOCKET CONNECT ERROR:", error.message);
    });

    socket.on(SERVER_EVENTS.QUEUE_JOINED, () => {
      setLobbyStatus("searching");
      setLobbyMessage("Waiting for an opponent...");
    });

    socket.on(SERVER_EVENTS.RECONNECTED, (payload: ReconnectSuccessPayload) => {
      const reconnectToken = localStorage.getItem("ouri-reconnect-token");
      if (!reconnectToken) return;
      const restoredMatch: MatchFoundPayload = {
        room: payload.room,
        yourPlayerId: payload.yourPlayerId,
        yourPlayerNumber: payload.yourPlayerNumber,
        reconnectToken,
      };
      previousGameRef.current = {
        roomId: payload.room.roomId,
        state: payload.state,
        version: payload.version,
      };
      automaticMoveRef.current = null;
      setMatch(restoredMatch);
      setGame({
        roomId: payload.room.roomId,
        state: payload.state,
        version: payload.version,
      });
      setTurnDeadline(payload.turnDeadline);
      setLastMoveIndices([]);
      setGameFeedback("Game restored. Welcome back!");
      setLobbyStatus("matched");
      setLobbyMessage("Game restored.");
    });

    socket.on(SERVER_EVENTS.RECONNECT_FAILED, (payload: ReconnectFailedPayload) => {
      localStorage.removeItem("ouri-reconnect-token");
      setMatch(null);
      setGame(null);
      setTurnDeadline(null);
      setRemainingSeconds(null);
      setLastMoveIndices([]);
      setGameFeedback("");
      previousGameRef.current = null;
      automaticMoveRef.current = null;
      setLobbyStatus("idle");
      setLobbyMessage(payload.message || "Your previous game could not be restored.");
    });

    socket.on(SERVER_EVENTS.MATCH_FOUND, (payload: MatchFoundPayload) => {
      localStorage.setItem("ouri-reconnect-token", payload.reconnectToken);
      console.log("MATCH SOCKET CHECK:", {
        currentSocketId: socket.id,
        yourPlayerId: payload.yourPlayerId,
        matches: socket.id === payload.yourPlayerId,
      });
      previousGameRef.current = null;
      automaticMoveRef.current = null;
      setMatch(payload);
      setGame(null);
      setLastMoveIndices([]);
      setGameFeedback("");
      setLobbyStatus("matched");
      setLobbyMessage("Opponent found!");
    });

    socket.on(SERVER_EVENTS.TURN_STARTED, (payload: TurnStartedPayload) => {
      setTurnDeadline(payload.deadline);
    });

    socket.on(SERVER_EVENTS.AUTO_MOVE_PLAYED, (payload: AutoMovePlayedPayload) => {
      automaticMoveRef.current = payload.playerNumber;
    });

    socket.on(SERVER_EVENTS.MATCHMAKING_ERROR, (payload: { message: string }) => {
      setLobbyStatus("error");
      setLobbyMessage(payload.message);
    });

    socket.on(SERVER_EVENTS.GAME_STATE_UPDATED, (payload: GameStatePayload) => {
      setGame(payload);
      if (payload.state.status === "finished") {
        localStorage.removeItem("ouri-reconnect-token");
      }
    });

    socket.on(SERVER_EVENTS.GAME_MOVE_REJECTED, (payload: { message: string }) => {
      setGameFeedback(payload.message);
    });

    socket.connect();

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Countdown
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

  // Detect board changes, captures and automatic moves
  useEffect(() => {
    if (!game) return;

    const previous = previousGameRef.current;
    previousGameRef.current = game;

    // First received state initializes the comparison.
    if (!previous || previous.version === game.version) return;

    const changedHoles = game.state.board
      .map((pieces, index) => (pieces !== previous.state.board[index] ? index : -1))
      .filter((index) => index !== -1);

    setLastMoveIndices(changedHoles);

    const playerNumber = previous.state.currentPlayer;
    const previousScore = previous.state.players[playerNumber].score;
    const currentScore = game.state.players[playerNumber].score;
    const capturedPieces = currentScore - previousScore;
    const automaticPlayer = automaticMoveRef.current;
    automaticMoveRef.current = null;
    const playerName = match?.room.players[playerNumber].name ?? `Player ${playerNumber}`;

    if (capturedPieces > 0) {
      setGameFeedback(`${playerName} captured ${capturedPieces} piece${capturedPieces === 1 ? "" : "s"}!`);
    } else if (automaticPlayer !== null) {
      setGameFeedback(`${playerName}'s automatic move was played because time ran out.`);
    } else {
      setGameFeedback(`${playerName} played a move.`);
    }
  }, [game, match]);

  useEffect(() => {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };

    if (typeof orientation.lock === "function") {
      orientation.lock("portrait").catch(() => {
        // The browser does not allow orientation locking.
      });
    }
  }, []);

  function findOpponent() {
    const socket = socketRef.current;
    if (!socket || !connected || lobbyStatus === "searching") {
      return;
    }
    setMatch(null);
    setGame(null);
    setLastMoveIndices([]);
    setGameFeedback("");
    previousGameRef.current = null;
    automaticMoveRef.current = null;
    setLobbyStatus("searching");
    setLobbyMessage("Searching for an opponent...");
    socket.emit(CLIENT_EVENTS.JOIN_QUEUE, { name });
  }

  function cancelSearch() {
    const socket = socketRef.current;
    if (!socket || lobbyStatus !== "searching") return;
    socket.emit(CLIENT_EVENTS.LEAVE_QUEUE);

    setLobbyStatus("idle");
    setLobbyMessage("Search cancelled.");
  }

  function playMove(holeIndex: number) {
    const socket = socketRef.current;
    if (!socket || !match || !game) return;
    socket.emit(CLIENT_EVENTS.PLAY_MOVE, {
      roomId: game.roomId,
      holeIndex,
      expectedVersion: game.version,
    });
    console.log("PLAY_MOVE", {
      socketId: socket?.id,
      roomId: game?.roomId,
      holeIndex,
      expectedVersion: game?.version,
      match,
    });
  }

  function leaveGame() {
    const confirmed = window.confirm("Are you sure you want to leave? You will forfeit the game.");
    if (confirmed) {
      localStorage.removeItem("ouri-reconnect-token");
      socketRef.current?.emit(CLIENT_EVENTS.LEAVE_GAME);
    }
  }

  function returnToLobby() {
    setMatch(null);
    setGame(null);
    setLobbyStatus("idle");
    setLobbyMessage("Game finished. Find another opponent!");
    setTurnDeadline(null);
    setRemainingSeconds(null);
    setLastMoveIndices([]);
    setGameFeedback("");
    localStorage.removeItem("ouri-reconnect-token");
    previousGameRef.current = null;
    automaticMoveRef.current = null;
  }

  // Lobby
  if (!match) {
    return (
      <Lobby
        connected={connected}
        name={name}
        status={lobbyStatus}
        message={lobbyMessage}
        onNameChange={setName}
        onFindOpponent={findOpponent}
        onCancelSearch={cancelSearch}
      />
    );
  }

  // Waiting for the initial game state
  if (!game) {
    return (
      <main className="app-loading">
        <div className="app-loading__spinner" />
        <p>Preparing your game...</p>
      </main>
    );
  }

  // Game finished
  if (game.state.status === "finished") {
    const opponentNumber = match.yourPlayerNumber === 1 ? 2 : 1;
    return (
      <main className="app-result">
        <GameResult
          winner={game.state.winner}
          yourPlayerNumber={match.yourPlayerNumber}
          opponentName={match.room.players[opponentNumber].name}
          onReturnToLobby={returnToLobby}
        />
      </main>
    );
  }

  // Active game
  const eligibleMoves = getEligibleMoves(game.state);
  const canPlay = game.state.status === "playing" && game.state.currentPlayer === match.yourPlayerNumber;

  return (
    <GameScreen
      players={{
        1: {
          name: match.room.players[1].name,
          score: game.state.players[1].score,
          isYou: match.yourPlayerNumber === 1,
        },
        2: {
          name: match.room.players[2].name,
          score: game.state.players[2].score,
          isYou: match.yourPlayerNumber === 2,
        },
      }}
      currentPlayer={game.state.currentPlayer}
      canPlay={canPlay}
      board={game.state.board}
      eligibleMoves={eligibleMoves}
      lastMoveIndices={lastMoveIndices}
      remainingSeconds={remainingSeconds}
      feedback={gameFeedback}
      onPlayMove={playMove}
      onLeaveGame={leaveGame}
    />
  );
}

export default App;
