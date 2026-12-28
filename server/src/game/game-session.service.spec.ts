import { createHash } from "crypto";
import type { Socket } from "socket.io";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RoomPlayer } from "../matchmaking/matchmaking.types.js";
import type { ActiveRoom, RoomsService } from "../rooms/rooms.service.js";
import { GameSessionService } from "./game-session.service.js";

describe("GameSessionService", () => {
  let service: GameSessionService;
  let roomsService: {
    createRoom: ReturnType<typeof vi.fn>;
    findRoomByReconnectTokenHash: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    roomsService = {
      createRoom: vi.fn(),
      findRoomByReconnectTokenHash: vi.fn(),
    };
    service = new GameSessionService(roomsService as unknown as RoomsService);
  });

  function createSocket(id: string): Socket {
    return { id } as Socket;
  }

  function createRoomPlayer(id: string, socket: Socket | null, tokenHash: string): RoomPlayer {
    return {
      id,
      socket,
      name: `Player ${id}`,
      reconnectTokenHash: tokenHash,
      disconnectedAt: Date.now(),
      reconnectDeadline: Date.now() + 60_000,
    };
  }

  describe("createPlayer", () => {
    it("creates a player with a unique ID and reconnect token", () => {
      const socket = createSocket("socket-123");
      const player = service.createPlayer(socket, "Marco");
      expect(player.id).toBeTruthy();
      expect(player.socket).toBe(socket);
      expect(player.name).toBe("Marco");
      expect(player.reconnectToken).toMatch(/^[a-f0-9]{64}$/);
      expect(player.reconnectTokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(player.reconnectTokenHash).toBe(createHash("sha256").update(player.reconnectToken).digest("hex"));
    });

    it("generates different IDs and tokens for different players", () => {
      const playerA = service.createPlayer(createSocket("socket-a"), "A");
      const playerB = service.createPlayer(createSocket("socket-b"), "B");
      expect(playerA.id).not.toBe(playerB.id);
      expect(playerA.reconnectToken).not.toBe(playerB.reconnectToken);
      expect(playerA.reconnectTokenHash).not.toBe(playerB.reconnectTokenHash);
    });

    it("trims whitespace from the player name", () => {
      const player = service.createPlayer(createSocket("socket-123"), "  Marco  ");
      expect(player.name).toBe("Marco");
    });

    it("limits the player name to 20 characters", () => {
      const player = service.createPlayer(createSocket("socket-123"), "A".repeat(30));
      expect(player.name).toBe("A".repeat(20));
    });

    it("uses a fallback name when no name is supplied", () => {
      const player = service.createPlayer(createSocket("abcde-123"));
      expect(player.name).toBe("Player-abcde");
    });

    it("uses a fallback name when the supplied name is empty", () => {
      const player = service.createPlayer(createSocket("abcde-123"), "   ");
      expect(player.name).toBe("Player-abcde");
    });
  });

  describe("createRoom", () => {
    it("delegates room creation to RoomsService", () => {
      const player1 = service.createPlayer(createSocket("socket-1"), "A");
      const player2 = service.createPlayer(createSocket("socket-2"), "B");
      const expectedRoom = { roomId: "room-123" };
      roomsService.createRoom.mockReturnValue(expectedRoom);
      const result = service.createRoom(player1, player2);
      expect(roomsService.createRoom).toHaveBeenCalledWith(player1, player2);
      expect(result).toBe(expectedRoom);
    });
  });

  describe("restorePlayer", () => {
    it("returns null for an empty token", () => {
      expect(service.restorePlayer("", createSocket("new-socket"))).toBeNull();
      expect(roomsService.findRoomByReconnectTokenHash).not.toHaveBeenCalled();
    });

    it("returns null for a non-string token", () => {
      expect(service.restorePlayer(null as unknown as string, createSocket("new-socket"))).toBeNull();
      expect(roomsService.findRoomByReconnectTokenHash).not.toHaveBeenCalled();
    });

    it("returns null when the token does not match a room", () => {
      roomsService.findRoomByReconnectTokenHash.mockReturnValue(undefined);
      const result = service.restorePlayer("invalid-token", createSocket("new-socket"));
      expect(result).toBeNull();
      expect(roomsService.findRoomByReconnectTokenHash).toHaveBeenCalledWith(
        createHash("sha256").update("invalid-token").digest("hex"),
      );
    });

    it("restores a player and replaces their previous socket", () => {
      const oldSocket = createSocket("old-socket");
      const newSocket = createSocket("new-socket");
      const token = "valid-reconnect-token";
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const player1 = createRoomPlayer("player-1", oldSocket, tokenHash);
      const player2 = createRoomPlayer("player-2", createSocket("other-socket"), "other-hash");
      const room = {
        players: {
          1: player1,
          2: player2,
        },
      } as ActiveRoom;
      roomsService.findRoomByReconnectTokenHash.mockReturnValue({
        room,
        playerNumber: 1,
      });
      const result = service.restorePlayer(token, newSocket);
      expect(result).not.toBeNull();
      expect(result?.room).toBe(room);
      expect(result?.playerNumber).toBe(1);
      expect(result?.player).toBe(player1);
      expect(result?.previousSocket).toBe(oldSocket);
      expect(player1.socket).toBe(newSocket);
      expect(player1.disconnectedAt).toBeNull();
      expect(player1.reconnectDeadline).toBeNull();
    });

    it("restores player two correctly", () => {
      const newSocket = createSocket("new-socket");
      const token = "player-two-token";
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const player1 = createRoomPlayer("player-1", null, "other-hash");
      const player2 = createRoomPlayer("player-2", null, tokenHash);
      const room = {
        players: {
          1: player1,
          2: player2,
        },
      } as ActiveRoom;
      roomsService.findRoomByReconnectTokenHash.mockReturnValue({
        room,
        playerNumber: 2,
      });
      const result = service.restorePlayer(token, newSocket);
      expect(result?.playerNumber).toBe(2);
      expect(result?.player).toBe(player2);
      expect(result?.previousSocket).toBeNull();
      expect(player2.socket).toBe(newSocket);
    });
  });

  describe("reconnection grace timer", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      service.clearAllReconnectGraceTimers();
      vi.useRealTimers();
    });

    it("calls the expiry callback after 60 seconds", () => {
      const onExpired = vi.fn();
      service.startReconnectGraceTimer("room-1", 1, onExpired);
      vi.advanceTimersByTime(59_999);
      expect(onExpired).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(onExpired).toHaveBeenCalledOnce();
      expect(onExpired).toHaveBeenCalledWith("room-1", 1);
    });

    it("cancels the grace timer when the player reconnects", () => {
      const onExpired = vi.fn();
      service.startReconnectGraceTimer("room-1", 1, onExpired);
      service.clearReconnectGraceTimer("room-1", 1);
      vi.advanceTimersByTime(60_000);
      expect(onExpired).not.toHaveBeenCalled();
    });

    it("replaces an existing grace timer for the same player", () => {
      const onExpired = vi.fn();
      service.startReconnectGraceTimer("room-1", 1, onExpired);
      vi.advanceTimersByTime(30_000);
      service.startReconnectGraceTimer("room-1", 1, onExpired);
      vi.advanceTimersByTime(30_000);
      expect(onExpired).not.toHaveBeenCalled();
      vi.advanceTimersByTime(30_000);
      expect(onExpired).toHaveBeenCalledOnce();
    });

    it("keeps separate timers for different players", () => {
      const onExpired = vi.fn();
      service.startReconnectGraceTimer("room-1", 1, onExpired);
      service.startReconnectGraceTimer("room-1", 2, onExpired);
      service.clearReconnectGraceTimer("room-1", 1);
      vi.advanceTimersByTime(60_000);
      expect(onExpired).toHaveBeenCalledOnce();
      expect(onExpired).toHaveBeenCalledWith("room-1", 2);
    });

    it("clears all grace timers", () => {
      const onExpired = vi.fn();
      service.startReconnectGraceTimer("room-1", 1, onExpired);
      service.startReconnectGraceTimer("room-2", 2, onExpired);
      service.clearAllReconnectGraceTimers();
      vi.advanceTimersByTime(60_000);
      expect(onExpired).not.toHaveBeenCalled();
    });
  });
});
