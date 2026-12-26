import { Socket } from "socket.io";

export interface ConnectedPlayer {
  id: string;
  socket: Socket;
  name: string;
}

export interface WaitingPlayer extends ConnectedPlayer {
  queuedAt: number;
}
