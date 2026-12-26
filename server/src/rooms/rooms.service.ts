import { Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";

import { GameRoomInfo, PlayerInfo } from "@ouri-remote/shared";
import { ConnectedPlayer } from "../matchmaking/matchmaking.types.js";

export interface ActiveRoom {
  id: string;
  players: {
    1: ConnectedPlayer;
    2: ConnectedPlayer;
  };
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

  private toPlayerInfo(player: ConnectedPlayer): PlayerInfo {
    return {
      id: player.id,
      name: player.name,
    };
  }
}
