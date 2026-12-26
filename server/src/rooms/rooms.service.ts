import { Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";

import { createInitialState, GameRoomInfo, GameState, PlayerInfo } from "@ouri-remote/shared";
import { ConnectedPlayer } from "../matchmaking/matchmaking.types.js";
export interface ActiveRoom {
  id: string;
  players: {
    1: ConnectedPlayer;
    2: ConnectedPlayer;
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
        1: player1,
        2: player2,
      },
      state: createInitialState(),
      version: 0,
      turnDeadline: null,
    };
    this.rooms.set(roomId, room);
    return {
      roomId,
      players: {
        1: this.toPlayerInfo(player1),
        2: this.toPlayerInfo(player2),
      },
    };
  }

  getRoom(roomId: string): ActiveRoom | undefined {
    return this.rooms.get(roomId);
  }

  removeRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }

  private toPlayerInfo(player: ConnectedPlayer): PlayerInfo {
    return {
      id: player.id,
      name: player.name,
    };
  }

  updateGame(roomId: string, state: GameState): ActiveRoom | undefined {
    const room = this.rooms.get(roomId);
    if (!room) return undefined;
    room.state = state;
    room.version++;
    return room;
  }

  isPlayerInRoom(playerId: string): boolean {
    return [...this.rooms.values()].some(
      (room) => room.state.status === "playing" && (room.players[1].id === playerId || room.players[2].id === playerId),
    );
  }

  findRoomByPlayerId(playerId: string): ActiveRoom | undefined {
    return [...this.rooms.values()].find((room) => room.players[1].id === playerId || room.players[2].id === playerId);
  }
}
