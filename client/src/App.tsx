import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import { createGameSocket } from "./network/socket";

function App() {
  const [connected, setConnected] = useState(false);
  const [socketId, setSocketId] = useState<string | null>(null);

  useEffect(() => {
    const socket: Socket = createGameSocket();
    socket.on("connect", () => {
      setConnected(true);
      console.log("Connected to game server");
    });
    socket.on("disconnect", () => {
      setConnected(false);
      setSocketId(null);
    });
    socket.on("connection:ready", (data: { socketId: string }) => {
      setSocketId(data.socketId);
    });
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Strategy Game</h1>
      <p>
        Server status: <strong>{connected ? "Connected" : "Disconnected"}</strong>
      </p>
      {socketId && <p>Connection ID: {socketId}</p>}
    </main>
  );
}

export default App;
