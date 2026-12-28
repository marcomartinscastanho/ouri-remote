import { Injectable } from "@nestjs/common";
import { createHash, randomBytes, randomUUID } from "crypto";
import type { Socket } from "socket.io";

import type { ConnectedPlayer, RoomPlayer } from "../matchmaking/matchmaking.types.js";
import { RoomsService, type ActiveRoom } from "../rooms/rooms.service.js";
import { RECONNECT_GRACE_PERIOD_MS } from "./game.constants.js";

export interface RestoredPlayerSession {
  room: ActiveRoom;
  playerNumber: 1 | 2;
  player: RoomPlayer;
  previousSocket: Socket | null;
}

@Injectable()
export class GameSessionService {
  private reconnectTimers = new Map<string, NodeJS.Timeout>();

  constructor(private readonly roomsService: RoomsService) {}

  createPlayer(socket: Socket, suppliedName?: string): ConnectedPlayer {
    const name = this.normalizeName(suppliedName, socket.id);
    const reconnectToken = randomBytes(32).toString("hex");
    return {
      id: randomUUID(),
      socket,
      name,
      reconnectToken,
      reconnectTokenHash: this.hashReconnectToken(reconnectToken),
    };
  }

  createRoom(player1: ConnectedPlayer, player2: ConnectedPlayer) {
    return this.roomsService.createRoom(player1, player2);
  }

  restorePlayer(token: string, socket: Socket): RestoredPlayerSession | null {
    if (!token || typeof token !== "string") {
      return null;
    }
    const tokenHash = this.hashReconnectToken(token);
    const result = this.roomsService.findRoomByReconnectTokenHash(tokenHash);
    if (!result) {
      return null;
    }
    const { room, playerNumber } = result;
    const player = room.players[playerNumber];
    const previousSocket = player.socket;
    player.socket = socket;
    player.disconnectedAt = null;
    player.reconnectDeadline = null;
    return {
      room,
      playerNumber,
      player,
      previousSocket,
    };
  }

  startReconnectGraceTimer(
    roomId: string,
    playerNumber: 1 | 2,
    onExpired: (roomId: string, playerNumber: 1 | 2) => void,
  ): void {
    const key = `${roomId}:${playerNumber}`;
    this.clearReconnectGraceTimer(roomId, playerNumber);
    const timer = setTimeout(() => {
      this.reconnectTimers.delete(key);
      onExpired(roomId, playerNumber);
    }, RECONNECT_GRACE_PERIOD_MS);
    this.reconnectTimers.set(key, timer);
  }

  clearReconnectGraceTimer(roomId: string, playerNumber: 1 | 2): void {
    const key = `${roomId}:${playerNumber}`;
    const timer = this.reconnectTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.reconnectTimers.delete(key);
    }
  }

  clearAllReconnectGraceTimers(): void {
    for (const timer of this.reconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.reconnectTimers.clear();
  }

  private normalizeName(suppliedName: string | undefined, socketId: string): string {
    const normalized = suppliedName?.trim().slice(0, 20);
    return normalized || `Player-${socketId.slice(0, 5)}`;
  }

  private hashReconnectToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
