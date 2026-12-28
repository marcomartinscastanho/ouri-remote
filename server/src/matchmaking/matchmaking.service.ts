import { Injectable } from "@nestjs/common";
import type { ConnectedPlayer } from "./matchmaking.types.js";

export type MatchmakingResult =
  | { status: "queued"; position: number }
  | { status: "matched"; opponent: ConnectedPlayer }
  | { status: "already-queued" };

@Injectable()
export class MatchmakingService {
  private waitingPlayers: ConnectedPlayer[] = [];

  addPlayer(player: ConnectedPlayer): MatchmakingResult {
    const existingIndex = this.waitingPlayers.findIndex((p) => p.id === player.id);
    if (existingIndex !== -1) {
      return { status: "already-queued" };
    }
    const opponent = this.waitingPlayers.shift();
    if (opponent) {
      return {
        status: "matched",
        opponent,
      };
    }

    this.waitingPlayers.push(player);
    return {
      status: "queued",
      position: this.waitingPlayers.length,
    };
  }

  removePlayer(playerId: string): boolean {
    const previousLength = this.waitingPlayers.length;
    this.waitingPlayers = this.waitingPlayers.filter((player) => player.id !== playerId);
    return this.waitingPlayers.length !== previousLength;
  }

  removePlayerBySocketId(socketId: string): boolean {
    const player = this.waitingPlayers.find((candidate) => candidate.socket.id === socketId);
    return player ? this.removePlayer(player.id) : false;
  }

  isQueued(playerId: string): boolean {
    return this.waitingPlayers.some((player) => player.id === playerId);
  }

  isSocketQueued(socketId: string): boolean {
    return this.waitingPlayers.some((player) => player.socket.id === socketId);
  }
}
