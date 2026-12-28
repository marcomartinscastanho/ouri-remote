import { Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";

import { createInitialState, type GameRoomInfo, type GameState, type PlayerInfo } from "@ouri-remote/shared";

import type { ConnectedPlayer, RoomPlayer } from "../matchmaking/matchmaking.types.js";

export interface ActiveRoom {
  id: string;
  players: {
    1: RoomPlayer;
    2: RoomPlayer;
  };
  state: GameState;
  version: number;
  turnDeadline: number | null;
}

@Injectable()
export class RoomsService {
  private rooms = new Map<string, ActiveRoom>();

  createRoom(player1: ConnectedPlayer, player2: ConnectedPlayer): GameRoomInfo {
    const roomId = randomUUID();
    const room: ActiveRoom = {
      id: roomId,
      players: {
        1: this.toRoomPlayer(player1),
        2: this.toRoomPlayer(player2),
      },
      state: createInitialState(),
      version: 0,
      turnDeadline: null,
    };
    this.rooms.set(roomId, room);
    return {
      roomId,
      players: {
        1: this.toPlayerInfo(room.players[1]),
        2: this.toPlayerInfo(room.players[2]),
      },
    };
  }

  getRoom(roomId: string): ActiveRoom | undefined {
    return this.rooms.get(roomId);
  }

  removeRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }

  updateGame(roomId: string, state: GameState): ActiveRoom | undefined {
    const room = this.rooms.get(roomId);
    if (!room) return undefined;
    room.state = state;
    room.version++;
    return room;
  }

  isSocketInRoom(socketId: string): boolean {
    return [...this.rooms.values()].some(
      (room) =>
        room.state.status === "playing" &&
        (room.players[1].socket?.id === socketId || room.players[2].socket?.id === socketId),
    );
  }

  findRoomBySocketId(socketId: string): ActiveRoom | undefined {
    return [...this.rooms.values()].find(
      (room) => room.players[1].socket?.id === socketId || room.players[2].socket?.id === socketId,
    );
  }

  findRoomByReconnectTokenHash(tokenHash: string): { room: ActiveRoom; playerNumber: 1 | 2 } | undefined {
    for (const room of this.rooms.values()) {
      if (room.state.status !== "playing") continue;
      if (room.players[1].reconnectTokenHash === tokenHash) {
        return { room, playerNumber: 1 };
      }
      if (room.players[2].reconnectTokenHash === tokenHash) {
        return { room, playerNumber: 2 };
      }
    }
    return undefined;
  }

  private toRoomPlayer(player: ConnectedPlayer): RoomPlayer {
    return {
      id: player.id,
      socket: player.socket,
      name: player.name,
      reconnectTokenHash: player.reconnectTokenHash,
      disconnectedAt: null,
      reconnectDeadline: null,
    };
  }

  private toPlayerInfo(player: RoomPlayer): PlayerInfo {
    return {
      id: player.id,
      name: player.name,
    };
  }
}
