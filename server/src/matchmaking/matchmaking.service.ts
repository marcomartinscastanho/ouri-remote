import { Injectable } from "@nestjs/common";
import { ConnectedPlayer } from "./matchmaking.types.js";

@Injectable()
export class MatchmakingService {
  private waitingPlayers: ConnectedPlayer[] = [];

  addPlayer(player: ConnectedPlayer): ConnectedPlayer | null {
    // Don't allow the same player to enter the queue twice.
    if (this.waitingPlayers.some((p) => p.id === player.id)) {
      return null;
    }
    const opponent = this.waitingPlayers.shift();
    if (!opponent) {
      this.waitingPlayers.push(player);
      return null;
    }
    return opponent;
  }

  removePlayer(playerId: string): void {
    this.waitingPlayers = this.waitingPlayers.filter((player) => player.id !== playerId);
  }

  getQueuePosition(playerId: string): number {
    const index = this.waitingPlayers.findIndex((player) => player.id === playerId);
    return index === -1 ? 0 : index + 1;
  }
}
