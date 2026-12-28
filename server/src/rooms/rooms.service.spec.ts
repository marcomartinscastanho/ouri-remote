import { createInitialState, PlayerId } from "@ouri-remote/shared";
import { describe, expect, it } from "vitest";

import type { ConnectedPlayer } from "../matchmaking/matchmaking.types.js";
import { RoomsService } from "./rooms.service.js";

function createPlayer(id: string, socketId: string, name: string): ConnectedPlayer {
  return {
    id,
    socket: { id: socketId } as ConnectedPlayer["socket"],
    name,
    reconnectToken: `token-${id}`,
    reconnectTokenHash: `hash-${id}`,
  };
}

describe("RoomsService", () => {
  function createServiceWithRoom() {
    const service = new RoomsService();
    const player1 = createPlayer("player-1", "socket-1", "Player One");
    const player2 = createPlayer("player-2", "socket-2", "Player Two");
    const roomInfo = service.createRoom(player1, player2);
    const room = service.getRoom(roomInfo.roomId)!;
    return { service, player1, player2, roomInfo, room };
  }

  describe("createRoom", () => {
    it("creates a room with a unique ID", () => {
      const service = new RoomsService();
      const room1 = service.createRoom(createPlayer("a", "socket-a", "A"), createPlayer("b", "socket-b", "B"));
      const room2 = service.createRoom(createPlayer("c", "socket-c", "C"), createPlayer("d", "socket-d", "D"));
      expect(room1.roomId).toBeTruthy();
      expect(room2.roomId).toBeTruthy();
      expect(room1.roomId).not.toBe(room2.roomId);
    });

    it("stores the room with the initial game state", () => {
      const { service, roomInfo, room } = createServiceWithRoom();
      expect(service.getRoom(roomInfo.roomId)).toBe(room);
      expect(room.state).toEqual(createInitialState());
      expect(room.version).toBe(0);
      expect(room.turnDeadline).toBeNull();
    });

    it("stores both players in the correct positions", () => {
      const { room, player1, player2 } = createServiceWithRoom();
      expect(room.players[1]).toMatchObject({
        id: player1.id,
        socket: player1.socket,
        name: player1.name,
        reconnectTokenHash: player1.reconnectTokenHash,
        disconnectedAt: null,
        reconnectDeadline: null,
      });
      expect(room.players[2]).toMatchObject({
        id: player2.id,
        socket: player2.socket,
        name: player2.name,
        reconnectTokenHash: player2.reconnectTokenHash,
        disconnectedAt: null,
        reconnectDeadline: null,
      });
    });

    it("returns public player information without reconnect tokens", () => {
      const { roomInfo } = createServiceWithRoom();
      expect(roomInfo.players[1]).toEqual({
        id: "player-1",
        name: "Player One",
      });
      expect(roomInfo.players[2]).toEqual({
        id: "player-2",
        name: "Player Two",
      });
      expect(roomInfo.players[1]).not.toHaveProperty("reconnectToken");
      expect(roomInfo.players[1]).not.toHaveProperty("reconnectTokenHash");
    });
  });

  describe("getRoom", () => {
    it("returns undefined for an unknown room", () => {
      const service = new RoomsService();
      expect(service.getRoom("unknown-room")).toBeUndefined();
    });
  });

  describe("updateGame", () => {
    it("updates the game state and increments the version", () => {
      const { service, roomInfo, room } = createServiceWithRoom();
      const nextState = {
        ...room.state,
        currentPlayer: 2 as PlayerId,
      };
      const result = service.updateGame(roomInfo.roomId, nextState);
      expect(result).toBe(room);
      expect(room.state).toBe(nextState);
      expect(room.version).toBe(1);
    });

    it("increments the version on every update", () => {
      const { service, roomInfo, room } = createServiceWithRoom();
      service.updateGame(roomInfo.roomId, { ...room.state });
      service.updateGame(roomInfo.roomId, { ...room.state });
      expect(room.version).toBe(2);
    });

    it("returns undefined for an unknown room", () => {
      const service = new RoomsService();
      expect(service.updateGame("unknown-room", createInitialState())).toBeUndefined();
    });
  });

  describe("removeRoom", () => {
    it("removes an existing room", () => {
      const { service, roomInfo } = createServiceWithRoom();
      service.removeRoom(roomInfo.roomId);
      expect(service.getRoom(roomInfo.roomId)).toBeUndefined();
    });

    it("does not throw when removing an unknown room", () => {
      const service = new RoomsService();
      expect(() => service.removeRoom("unknown-room")).not.toThrow();
    });
  });

  describe("isSocketInRoom", () => {
    it("returns true for a socket belonging to a playing room", () => {
      const { service } = createServiceWithRoom();
      expect(service.isSocketInRoom("socket-1")).toBe(true);
      expect(service.isSocketInRoom("socket-2")).toBe(true);
    });

    it("returns false for an unknown socket", () => {
      const { service } = createServiceWithRoom();
      expect(service.isSocketInRoom("unknown-socket")).toBe(false);
    });

    it("returns false when the room is not playing", () => {
      const { service, room } = createServiceWithRoom();
      room.state = {
        ...room.state,
        status: "finished",
      };
      expect(service.isSocketInRoom("socket-1")).toBe(false);
    });

    it("returns false for a disconnected player's socket", () => {
      const { service, room } = createServiceWithRoom();
      room.players[1].socket = null;
      expect(service.isSocketInRoom("socket-1")).toBe(false);
    });
  });

  describe("findRoomBySocketId", () => {
    it("finds a room using player one's socket", () => {
      const { service, roomInfo, room } = createServiceWithRoom();
      expect(service.findRoomBySocketId("socket-1")).toBe(room);
      expect(service.findRoomBySocketId("socket-1")?.id).toBe(roomInfo.roomId);
    });

    it("finds a room using player two's socket", () => {
      const { service, room } = createServiceWithRoom();
      expect(service.findRoomBySocketId("socket-2")).toBe(room);
    });

    it("returns undefined for an unknown socket", () => {
      const { service } = createServiceWithRoom();
      expect(service.findRoomBySocketId("unknown-socket")).toBeUndefined();
    });

    it("does not find a disconnected player's old socket", () => {
      const { service, room } = createServiceWithRoom();
      room.players[1].socket = null;
      expect(service.findRoomBySocketId("socket-1")).toBeUndefined();
    });
  });

  describe("findRoomByReconnectTokenHash", () => {
    it("finds player one by reconnect-token hash", () => {
      const { service, roomInfo, room } = createServiceWithRoom();
      expect(service.findRoomByReconnectTokenHash("hash-player-1")).toEqual({
        room,
        playerNumber: 1,
      });
      expect(room.id).toBe(roomInfo.roomId);
    });

    it("finds player two by reconnect-token hash", () => {
      const { service, room } = createServiceWithRoom();
      expect(service.findRoomByReconnectTokenHash("hash-player-2")).toEqual({
        room,
        playerNumber: 2,
      });
    });

    it("returns undefined for an unknown token hash", () => {
      const { service } = createServiceWithRoom();
      expect(service.findRoomByReconnectTokenHash("unknown-hash")).toBeUndefined();
    });

    it("does not find a player in a finished room", () => {
      const { service, room } = createServiceWithRoom();
      room.state = {
        ...room.state,
        status: "finished",
      };
      expect(service.findRoomByReconnectTokenHash("hash-player-1")).toBeUndefined();
    });

    it("does not find a player in a removed room", () => {
      const { service, roomInfo } = createServiceWithRoom();
      service.removeRoom(roomInfo.roomId);
      expect(service.findRoomByReconnectTokenHash("hash-player-1")).toBeUndefined();
    });
  });
});
