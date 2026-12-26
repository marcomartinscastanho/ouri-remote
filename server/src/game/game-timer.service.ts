import { Injectable } from "@nestjs/common";
import { RoomsService } from "../rooms/rooms.service.js";
import { TURN_DURATION_MS } from "./game.constants.js";

@Injectable()
export class GameTimerService {
  private timers = new Map<string, NodeJS.Timeout>();

  constructor(private readonly roomsService: RoomsService) {}

  startTurn(roomId: string, onTimeout: (roomId: string) => void, duration = TURN_DURATION_MS): number | null {
    const room = this.roomsService.getRoom(roomId);
    if (!room || room.state.status !== "playing") {
      return null;
    }

    this.clearTurn(roomId);

    const deadline = Date.now() + duration;
    room.turnDeadline = deadline;

    const timer = setTimeout(() => {
      this.timers.delete(roomId);
      const currentRoom = this.roomsService.getRoom(roomId);
      // Guard against stale timers.
      if (!currentRoom || currentRoom.state.status !== "playing" || currentRoom.turnDeadline !== deadline) {
        return;
      }
      onTimeout(roomId);
    }, duration);

    this.timers.set(roomId, timer);
    return deadline;
  }

  clearTurn(roomId: string): void {
    const timer = this.timers.get(roomId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(roomId);
    }

    const room = this.roomsService.getRoom(roomId);
    if (room) {
      room.turnDeadline = null;
    }
  }

  clearAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}
