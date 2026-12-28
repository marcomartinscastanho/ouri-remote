import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ConnectedPlayer } from "../matchmaking/matchmaking.types.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { GameTimerService } from "./game-timer.service.js";
import { TURN_DURATION_MS } from "./game.constants.js";

describe("GameTimerService", () => {
  let roomsService: RoomsService;
  let timerService: GameTimerService;

  function createRoom() {
    const player1: ConnectedPlayer = {
      id: "player-1",
      name: "Player One",
      socket: { id: "socket-1" } as ConnectedPlayer["socket"],
      reconnectToken: "token-1",
      reconnectTokenHash: "hash-1",
    };
    const player2: ConnectedPlayer = {
      id: "player-2",
      name: "Player Two",
      socket: { id: "socket-2" } as ConnectedPlayer["socket"],
      reconnectToken: "token-2",
      reconnectTokenHash: "hash-2",
    };
    const roomInfo = roomsService.createRoom(player1, player2);
    return roomsService.getRoom(roomInfo.roomId)!;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
    roomsService = new RoomsService();
    timerService = new GameTimerService(roomsService);
  });

  afterEach(() => {
    timerService.clearAll();
    vi.useRealTimers();
  });

  describe("startTurn", () => {
    it("starts a timer and sets the room deadline", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      const deadline = timerService.startTurn(room.id, onTimeout, 10_000);
      expect(deadline).toBe(Date.now() + 10_000);
      expect(room.turnDeadline).toBe(deadline);
    });

    it("uses the default turn duration when none is provided", () => {
      const room = createRoom();
      const deadline = timerService.startTurn(room.id, vi.fn());
      expect(deadline).toBe(Date.now() + TURN_DURATION_MS);
      expect(room.turnDeadline).toBe(deadline);
    });

    it("returns null for an unknown room", () => {
      const result = timerService.startTurn("unknown-room", vi.fn());
      expect(result).toBeNull();
    });

    it("returns null when the game is not playing", () => {
      const room = createRoom();
      room.state = {
        ...room.state,
        status: "finished",
      };
      const result = timerService.startTurn(room.id, vi.fn());
      expect(result).toBeNull();
      expect(room.turnDeadline).toBeNull();
    });

    it("calls the timeout callback when the timer expires", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 5_000);
      vi.advanceTimersByTime(4_999);
      expect(onTimeout).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(onTimeout).toHaveBeenCalledOnce();
      expect(onTimeout).toHaveBeenCalledWith(room.id);
    });

    it("does not call the timeout callback before the deadline", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 5_000);
      vi.advanceTimersByTime(4_000);
      expect(onTimeout).not.toHaveBeenCalled();
    });

    it("replaces an existing timer when starting a new turn", () => {
      const room = createRoom();
      const firstCallback = vi.fn();
      const secondCallback = vi.fn();
      timerService.startTurn(room.id, firstCallback, 5_000);
      vi.advanceTimersByTime(2_000);
      const newDeadline = timerService.startTurn(room.id, secondCallback, 8_000);
      expect(newDeadline).toBe(Date.now() + 8_000);
      expect(room.turnDeadline).toBe(newDeadline);
      vi.advanceTimersByTime(3_000);
      expect(firstCallback).not.toHaveBeenCalled();
      expect(secondCallback).not.toHaveBeenCalled();
      vi.advanceTimersByTime(5_000);
      expect(firstCallback).not.toHaveBeenCalled();
      expect(secondCallback).toHaveBeenCalledOnce();
    });

    it("does not execute a stale timer callback if the deadline changes", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 5_000);
      // Simulate another operation invalidating this timer's deadline.
      room.turnDeadline = Date.now() + 10_000;
      vi.advanceTimersByTime(5_000);
      expect(onTimeout).not.toHaveBeenCalled();
    });

    it("does not execute the callback if the room is removed before timeout", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 5_000);
      roomsService.removeRoom(room.id);
      vi.advanceTimersByTime(5_000);
      expect(onTimeout).not.toHaveBeenCalled();
    });

    it("does not execute the callback if the game finishes before timeout", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 5_000);
      room.state = {
        ...room.state,
        status: "finished",
      };
      vi.advanceTimersByTime(5_000);
      expect(onTimeout).not.toHaveBeenCalled();
    });
  });

  describe("pauseTurn and resumeTurn", () => {
    it("pauses a running timer and preserves its remaining time", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 30_000);
      vi.advanceTimersByTime(10_000);
      const remaining = timerService.pauseTurn(room.id);
      expect(remaining).toBe(20_000);
      expect(room.turnDeadline).toBeNull();
      vi.advanceTimersByTime(30_000);
      expect(onTimeout).not.toHaveBeenCalled();
    });

    it("resumes a paused timer using the remaining time", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 30_000);
      vi.advanceTimersByTime(10_000);
      timerService.pauseTurn(room.id);
      const newDeadline = timerService.resumeTurn(room.id, onTimeout);
      expect(newDeadline).toBe(Date.now() + 20_000);
      expect(room.turnDeadline).toBe(newDeadline);
      vi.advanceTimersByTime(19_999);
      expect(onTimeout).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(onTimeout).toHaveBeenCalledOnce();
    });

    it("returns null when pausing an unknown room", () => {
      expect(timerService.pauseTurn("unknown-room")).toBeNull();
    });

    it("returns null when no timer is running", () => {
      const room = createRoom();
      expect(timerService.pauseTurn(room.id)).toBeNull();
    });

    it("returns null when resuming without a paused timer", () => {
      const room = createRoom();
      expect(timerService.resumeTurn(room.id, vi.fn())).toBeNull();
    });

    it("clears paused time when clearTurn is called", () => {
      const room = createRoom();
      timerService.startTurn(room.id, vi.fn(), 30_000);
      timerService.pauseTurn(room.id);
      timerService.clearTurn(room.id);
      expect(timerService.resumeTurn(room.id, vi.fn())).toBeNull();
    });
  });

  describe("clearTurn", () => {
    it("cancels the timer and clears the room deadline", () => {
      const room = createRoom();
      const onTimeout = vi.fn();
      timerService.startTurn(room.id, onTimeout, 5_000);
      timerService.clearTurn(room.id);
      expect(room.turnDeadline).toBeNull();
      vi.advanceTimersByTime(5_000);
      expect(onTimeout).not.toHaveBeenCalled();
    });

    it("does not throw when clearing an unknown room", () => {
      expect(() => timerService.clearTurn("unknown-room")).not.toThrow();
    });

    it("can be called more than once", () => {
      const room = createRoom();
      timerService.startTurn(room.id, vi.fn(), 5_000);
      expect(() => {
        timerService.clearTurn(room.id);
        timerService.clearTurn(room.id);
      }).not.toThrow();
      expect(room.turnDeadline).toBeNull();
    });
  });

  describe("clearAll", () => {
    it("cancels all active timers", () => {
      const room1 = createRoom();
      const room2 = createRoom();
      const callback1 = vi.fn();
      const callback2 = vi.fn();
      timerService.startTurn(room1.id, callback1, 5_000);
      timerService.startTurn(room2.id, callback2, 5_000);
      timerService.clearAll();
      vi.advanceTimersByTime(5_000);
      expect(callback1).not.toHaveBeenCalled();
      expect(callback2).not.toHaveBeenCalled();
    });
  });
});
