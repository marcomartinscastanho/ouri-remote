import type { Socket } from "socket.io";

export interface ConnectedPlayer {
  /** Stable identity for this player, independent of their socket connection. */
  id: string;
  socket: Socket;
  name: string;
  /** Raw token is temporary and only used to send it to the player. */
  reconnectToken: string;
  /** Only the hash is retained in the room. */
  reconnectTokenHash: string;
}

export interface WaitingPlayer extends ConnectedPlayer {
  queuedAt: number;
}

export interface RoomPlayer {
  id: string;
  socket: Socket | null;
  name: string;
  reconnectTokenHash: string;
  disconnectedAt: number | null;
  reconnectDeadline: number | null;
}
