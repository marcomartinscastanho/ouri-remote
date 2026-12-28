import { Injectable } from "@nestjs/common";
import { RoomsService } from "../rooms/rooms.service.js";
import { TURN_DURATION_MS } from "./game.constants.js";

@Injectable()
export class GameTimerService {
  private timers = new Map<string, NodeJS.Timeout>();
  private pausedRemaining = new Map<string, number>();

  constructor(private readonly roomsService: RoomsService) {}

  startTurn(roomId: string, onTimeout: (roomId: string) => void, duration = TURN_DURATION_MS): number | null {
    const room = this.roomsService.getRoom(roomId);
    if (!room || room.state.status !== "playing") {
      return null;
    }
    this.pausedRemaining.delete(roomId);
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

  pauseTurn(roomId: string): number | null {
    const room = this.roomsService.getRoom(roomId);
    const timer = this.timers.get(roomId);
    if (!room || !timer || room.turnDeadline === null) {
      return null;
    }
    const remaining = Math.max(0, room.turnDeadline - Date.now());
    clearTimeout(timer);
    this.timers.delete(roomId);
    room.turnDeadline = null;
    this.pausedRemaining.set(roomId, remaining);
    return remaining;
  }

  resumeTurn(roomId: string, onTimeout: (roomId: string) => void): number | null {
    const remaining = this.pausedRemaining.get(roomId);
    if (remaining === undefined) {
      return null;
    }
    this.pausedRemaining.delete(roomId);
    return this.startTurn(roomId, onTimeout, remaining);
  }

  clearTurn(roomId: string): void {
    const timer = this.timers.get(roomId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(roomId);
    }
    this.pausedRemaining.delete(roomId);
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
    this.pausedRemaining.clear();
  }
}
