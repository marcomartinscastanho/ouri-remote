import { io } from "socket.io-client";

export function createGameSocket() {
  return io("http://localhost:3001", {
    autoConnect: false,
    transports: ["websocket"],
  });
}
