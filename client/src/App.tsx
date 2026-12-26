import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";

import { CLIENT_EVENTS, type MatchFoundPayload, SERVER_EVENTS } from "@ouri-remote/shared";

import { createGameSocket } from "./network/socket";

function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Connecting...");
  const [match, setMatch] = useState<MatchFoundPayload | null>(null);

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

    newSocket.connect();
    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  function findOpponent() {
    if (!socket || !connected) return;

    setMatch(null);

    socket.emit(CLIENT_EVENTS.JOIN_QUEUE, { name });
    setStatus("Searching for an opponent...");
  }

  function cancelSearch() {
    if (!socket) return;

    socket.emit(CLIENT_EVENTS.LEAVE_QUEUE);
    setStatus("Search cancelled.");
  }

  return (
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Strategy Game</h1>
      <p>
        Server: <strong>{connected ? "Connected" : "Disconnected"}</strong>
      </p>
      {!match && (
        <>
          <div>
            <label htmlFor="player-name">Your name (optional)</label>
            <br />
            <input
              id="player-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={20}
              placeholder="Leave blank for a random name"
            />
          </div>
          <p>
            <button onClick={findOpponent} disabled={!connected}>
              Find opponent
            </button>
            <button onClick={cancelSearch} disabled={!connected}>
              Cancel
            </button>
          </p>
        </>
      )}
      <p>{status}</p>
      {match && (
        <section>
          <h2>Match found!</h2>
          <p>Room: {match.room.roomId}</p>
          <p>You are Player {match.yourPlayerNumber}</p>

          <h3>Players</h3>
          <p>Player 1: {match.room.players[1].name}</p>
          <p>Player 2: {match.room.players[2].name}</p>
        </section>
      )}
    </main>
  );
}

export default App;
