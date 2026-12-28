import { SERVER_EVENTS, type PlayMovePayload } from "@ouri-remote/shared";
import type { Server, Socket } from "socket.io";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GameSessionService } from "../game/game-session.service.js";
import { GameTimerService } from "../game/game-timer.service.js";
import { GameService } from "../game/game.service.js";
import { MatchmakingService } from "../matchmaking/matchmaking.service.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { GameGateway } from "./game.gateway.js";

describe("GameGateway", () => {
  let gateway: GameGateway;
  let matchmakingService: MatchmakingService;
  let roomsService: RoomsService;
  let gameService: GameService;
  let gameTimerService: GameTimerService;
  let gameSessionService: GameSessionService;
  let roomEmit: ReturnType<typeof vi.fn>;
  let serverTo: ReturnType<typeof vi.fn>;

  function createSocket(id: string) {
    return {
      id,
      emit: vi.fn(),
      join: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn(),
    } as unknown as Socket;
  }

  function createRoom() {
    const socket1 = createSocket("socket-1");
    const socket2 = createSocket("socket-2");
    const player1 = gameSessionService.createPlayer(socket1, "Player One");
    const player2 = gameSessionService.createPlayer(socket2, "Player Two");
    const roomInfo = gameSessionService.createRoom(player1, player2);
    const room = roomsService.getRoom(roomInfo.roomId)!;
    return {
      socket1,
      socket2,
      player1,
      player2,
      roomInfo,
      room,
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    matchmakingService = new MatchmakingService();
    roomsService = new RoomsService();
    gameService = new GameService();
    gameTimerService = new GameTimerService(roomsService);
    gameSessionService = new GameSessionService(roomsService);
    gateway = new GameGateway(matchmakingService, roomsService, gameService, gameTimerService, gameSessionService);
    roomEmit = vi.fn();
    serverTo = vi.fn().mockReturnValue({
      emit: roomEmit,
    });
    gateway.server = {
      to: serverTo,
    } as unknown as Server;
  });

  afterEach(() => {
    gameTimerService.clearAll();
    gameSessionService.clearAllReconnectGraceTimers();
    vi.useRealTimers();
  });

  describe("handleConnection", () => {
    it("notifies a newly connected player that they are ready", () => {
      const socket = createSocket("socket-1");
      gateway.handleConnection(socket);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.PLAYER_READY, { playerId: socket.id });
    });
  });

  describe("handleJoinQueue", () => {
    it("adds the first player to the matchmaking queue", async () => {
      const socket = createSocket("socket-1");
      await gateway.handleJoinQueue({ name: "Player One" }, socket);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.QUEUE_JOINED, { position: 1 });
    });

    it("matches two players and sends each their own reconnect token", async () => {
      const socket1 = createSocket("socket-1");
      const socket2 = createSocket("socket-2");
      await gateway.handleJoinQueue({ name: "Player One" }, socket1);
      await gateway.handleJoinQueue({ name: "Player Two" }, socket2);
      expect(socket1.emit).toHaveBeenCalledWith(
        SERVER_EVENTS.MATCH_FOUND,
        expect.objectContaining({
          yourPlayerNumber: 1,
          yourPlayerId: expect.any(String),
          reconnectToken: expect.any(String),
        }),
      );
      expect(socket2.emit).toHaveBeenCalledWith(
        SERVER_EVENTS.MATCH_FOUND,
        expect.objectContaining({
          yourPlayerNumber: 2,
          yourPlayerId: expect.any(String),
          reconnectToken: expect.any(String),
        }),
      );
      expect(socket1.join).toHaveBeenCalledOnce();
      expect(socket2.join).toHaveBeenCalledOnce();
      expect(serverTo).toHaveBeenCalledWith(expect.any(String));
      expect(roomEmit).toHaveBeenCalledWith(
        SERVER_EVENTS.GAME_STATE_UPDATED,
        expect.objectContaining({
          version: 0,
          state: expect.any(Object),
        }),
      );
      expect(roomEmit).toHaveBeenCalledWith(
        SERVER_EVENTS.TURN_STARTED,
        expect.objectContaining({
          playerNumber: 1,
          deadline: expect.any(Number),
        }),
      );
    });

    it("rejects a player who is already in a game", async () => {
      const { socket1 } = createRoom();
      await gateway.handleJoinQueue({ name: "Another Name" }, socket1);
      expect(socket1.emit).toHaveBeenCalledWith(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "You are already in a game.",
      });
    });

    it("should not allow the same socket to join the queue twice", async () => {
      const socket = createSocket("socket-1");
      await gateway.handleJoinQueue({ name: "Player One" }, socket);
      await gateway.handleJoinQueue({ name: "Player One" }, socket);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "You are already searching for an opponent.",
      });
      expect(socket.emit).not.toHaveBeenCalledWith(SERVER_EVENTS.MATCH_FOUND, expect.anything());
    });
  });

  describe("handleLeaveQueue", () => {
    it("removes a waiting player from the queue", async () => {
      const socket = createSocket("socket-1");
      await gateway.handleJoinQueue({ name: "Player One" }, socket);
      gateway.handleLeaveQueue(socket);
      expect(matchmakingService.isQueued("unknown")).toBe(false);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.MATCHMAKING_ERROR, { message: "Search cancelled." });
    });

    it("does not emit cancellation when the player was not queued", () => {
      const socket = createSocket("socket-1");
      gateway.handleLeaveQueue(socket);
      expect(socket.emit).not.toHaveBeenCalled();
    });
  });

  describe("handlePlayMove", () => {
    it("rejects a move for an unknown room", () => {
      const socket = createSocket("socket-1");
      const payload: PlayMovePayload = {
        roomId: "unknown-room",
        holeIndex: 0,
        expectedVersion: 0,
      };
      gateway.handlePlayMove(payload, socket);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.GAME_MOVE_REJECTED, { message: "Game room not found." });
    });

    it("rejects a socket that does not belong to the room", () => {
      const { roomInfo } = createRoom();
      const outsider = createSocket("outsider");
      gateway.handlePlayMove(
        {
          roomId: roomInfo.roomId,
          holeIndex: 0,
          expectedVersion: 0,
        },
        outsider,
      );
      expect(outsider.emit).toHaveBeenCalledWith(SERVER_EVENTS.GAME_MOVE_REJECTED, {
        message: "You are not a player in this game.",
      });
    });

    it("rejects a move with an outdated game version", () => {
      const { socket1, roomInfo } = createRoom();
      gateway.handlePlayMove(
        {
          roomId: roomInfo.roomId,
          holeIndex: 0,
          expectedVersion: 99,
        },
        socket1,
      );
      expect(socket1.emit).toHaveBeenCalledWith(SERVER_EVENTS.GAME_MOVE_REJECTED, {
        message: "Game state is outdated. Please wait for an update.",
      });
    });

    it("rejects an invalid move", () => {
      const { socket2, roomInfo } = createRoom();
      gateway.handlePlayMove(
        {
          roomId: roomInfo.roomId,
          holeIndex: 0,
          expectedVersion: 0,
        },
        socket2,
      );
      expect(socket2.emit).toHaveBeenCalledWith(SERVER_EVENTS.GAME_MOVE_REJECTED, { message: "Invalid move." });
    });

    it("applies a valid move and broadcasts the updated state", () => {
      const { socket1, roomInfo, room } = createRoom();
      gateway.handlePlayMove(
        {
          roomId: roomInfo.roomId,
          holeIndex: 0,
          expectedVersion: 0,
        },
        socket1,
      );
      expect(room.version).toBe(1);
      expect(roomEmit).toHaveBeenCalledWith(
        SERVER_EVENTS.GAME_STATE_UPDATED,
        expect.objectContaining({
          roomId: room.id,
          version: 1,
          state: room.state,
        }),
      );
      expect(roomEmit).toHaveBeenCalledWith(
        SERVER_EVENTS.TURN_STARTED,
        expect.objectContaining({
          playerNumber: room.state.currentPlayer,
        }),
      );
    });
  });

  describe("handleReconnect", () => {
    it("rejects an empty reconnect token", async () => {
      const socket = createSocket("new-socket");
      await gateway.handleReconnect({ token: "" }, socket);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.RECONNECT_FAILED, { message: "Invalid reconnect token." });
    });

    it("rejects an unknown reconnect token", async () => {
      const socket = createSocket("new-socket");
      await gateway.handleReconnect({ token: "invalid-token" }, socket);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.RECONNECT_FAILED, {
        message: "Your previous game could not be restored.",
      });
    });

    it("restores a disconnected player and sends the current game state", async () => {
      const { player1, room } = createRoom();
      const token = player1.reconnectToken;
      const newSocket = createSocket("new-socket");
      room.players[1].socket = null;
      room.players[1].disconnectedAt = Date.now();
      await gateway.handleReconnect({ token }, newSocket);
      expect(room.players[1].socket).toBe(newSocket);
      expect(room.players[1].disconnectedAt).toBeNull();
      expect(newSocket.join).toHaveBeenCalledWith(room.id);
      expect(newSocket.emit).toHaveBeenCalledWith(
        SERVER_EVENTS.RECONNECTED,
        expect.objectContaining({
          yourPlayerId: player1.id,
          yourPlayerNumber: 1,
          version: room.version,
          state: room.state,
        }),
      );
      expect(roomEmit).toHaveBeenCalledWith(SERVER_EVENTS.PLAYER_RECONNECTED, { playerNumber: 1 });
    });

    it("disconnects the previous socket when replacing it", async () => {
      const { player1, socket1 } = createRoom();
      const newSocket = createSocket("new-socket");
      await gateway.handleReconnect({ token: player1.reconnectToken }, newSocket);
      expect(socket1.disconnect).toHaveBeenCalledWith(true);
    });

    it("does not mark the new socket disconnected when the old socket disconnects", async () => {
      const { player1, socket1, room } = createRoom();
      const newSocket = createSocket("new-socket");
      await gateway.handleReconnect({ token: player1.reconnectToken }, newSocket);
      gateway.handleDisconnect(socket1);
      expect(room.players[1].socket).toBe(newSocket);
      expect(room.players[1].disconnectedAt).toBeNull();
      expect(roomEmit).not.toHaveBeenCalledWith(SERVER_EVENTS.PLAYER_DISCONNECTED, { playerNumber: 1 });
    });

    it("cancels the grace timer when the player reconnects", async () => {
      const { player1, socket1, room } = createRoom();
      const token = player1.reconnectToken;
      gateway.handleDisconnect(socket1);
      const newSocket = createSocket("new-socket");
      await gateway.handleReconnect({ token }, newSocket);
      vi.advanceTimersByTime(60_000);
      expect(room.players[1].socket).toBe(newSocket);
      expect(roomsService.getRoom(room.id)).toBe(room);
      expect(roomEmit).not.toHaveBeenCalledWith(
        SERVER_EVENTS.GAME_FORFEIT,
        expect.objectContaining({ reason: "disconnected" }),
      );
    });

    it("resumes the remaining turn time when reconnecting during the player's turn", async () => {
      const { player1, socket1, room } = createRoom();
      const token = player1.reconnectToken;
      gameTimerService.startTurn(room.id, vi.fn(), 30_000);
      vi.advanceTimersByTime(10_000);
      gateway.handleDisconnect(socket1);
      expect(room.turnDeadline).toBeNull();
      const newSocket = createSocket("new-socket");
      await gateway.handleReconnect({ token }, newSocket);
      expect(room.turnDeadline).toBe(Date.now() + 20_000);
      expect(roomEmit).toHaveBeenCalledWith(SERVER_EVENTS.TURN_STARTED, {
        deadline: room.turnDeadline,
        playerNumber: 1,
      });
    });

    it("rejects reconnection after the grace period expires", async () => {
      const { player1, socket1, room } = createRoom();
      const token = player1.reconnectToken;
      gateway.handleDisconnect(socket1);
      vi.advanceTimersByTime(60_000);
      const newSocket = createSocket("new-socket");
      await gateway.handleReconnect({ token }, newSocket);
      expect(newSocket.emit).toHaveBeenCalledWith(SERVER_EVENTS.RECONNECT_FAILED, {
        message: "Your previous game could not be restored.",
      });
      expect(roomsService.getRoom(room.id)).toBeUndefined();
    });
  });

  describe("handleDisconnect", () => {
    it("marks the player as disconnected and notifies the opponent", () => {
      const { socket1, room } = createRoom();
      gateway.handleDisconnect(socket1);
      expect(room.players[1].socket).toBeNull();
      expect(room.players[1].disconnectedAt).toEqual(expect.any(Number));
      expect(roomEmit).toHaveBeenCalledWith(SERVER_EVENTS.PLAYER_DISCONNECTED, { playerNumber: 1 });
    });

    it("removes a disconnected player from the matchmaking queue", async () => {
      const socket = createSocket("socket-1");
      await gateway.handleJoinQueue({ name: "Player One" }, socket);
      gateway.handleDisconnect(socket);
      expect(matchmakingService.isQueued("unknown")).toBe(false);
      expect(socket.emit).toHaveBeenCalledWith(SERVER_EVENTS.QUEUE_JOINED, { position: 1 });
    });

    it("pauses the turn timer when the disconnected player owns the turn", () => {
      const { socket1, room } = createRoom();
      gameTimerService.startTurn(room.id, vi.fn(), 30_000);
      vi.advanceTimersByTime(10_000);
      gateway.handleDisconnect(socket1);
      expect(room.turnDeadline).toBeNull();
    });

    it("does not pause the opponent's turn timer", () => {
      const { socket1, room } = createRoom();
      room.state = {
        ...room.state,
        currentPlayer: 2,
      };
      const onTimeout = vi.fn();
      const deadline = gameTimerService.startTurn(room.id, onTimeout, 30_000);
      gateway.handleDisconnect(socket1);
      expect(room.turnDeadline).toBe(deadline);
      vi.advanceTimersByTime(30_000);
      expect(onTimeout).toHaveBeenCalledOnce();
    });

    it("forfeits the game when the grace period expires", () => {
      const { socket1, room } = createRoom();
      gateway.handleDisconnect(socket1);
      vi.advanceTimersByTime(60_000);
      expect(room.state.status).toBe("finished");
      expect(room.state.winner).toBe(2);
      expect(roomEmit).toHaveBeenCalledWith(SERVER_EVENTS.GAME_FORFEIT, {
        winner: 2,
        reason: "disconnected",
      });
      expect(roomsService.getRoom(room.id)).toBeUndefined();
    });
  });

  describe("handleLeaveGame", () => {
    it("finishes the game and awards victory to the other player", () => {
      const { socket1, roomInfo, room } = createRoom();
      gateway.handleLeaveGame(socket1);
      expect(room.state.status).toBe("finished");
      expect(room.state.winner).toBe(2);
      expect(roomEmit).toHaveBeenCalledWith(SERVER_EVENTS.GAME_FORFEIT, {
        winner: 2,
        reason: "left",
      });
      expect(roomsService.getRoom(roomInfo.roomId)).toBeUndefined();
    });

    it("does nothing when the player is not in a game", () => {
      const socket = createSocket("outsider");
      expect(() => gateway.handleLeaveGame(socket)).not.toThrow();
      expect(roomEmit).not.toHaveBeenCalled();
    });
  });
});
