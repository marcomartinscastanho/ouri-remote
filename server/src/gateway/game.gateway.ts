import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type {
  GameForfeitPayload,
  GameState,
  JoinQueuePayload,
  MatchFoundPayload,
  PlayerId,
  PlayMovePayload,
  ReconnectPayload,
  ReconnectSuccessPayload,
  TurnStartedPayload,
} from "@ouri-remote/shared";
import { CLIENT_EVENTS, GameStatePayload, getEligibleMoves, SERVER_EVENTS } from "@ouri-remote/shared";
import { Server, Socket } from "socket.io";
import { GameSessionService } from "../game/game-session.service.js";
import { GameTimerService } from "../game/game-timer.service.js";
import { GameService } from "../game/game.service.js";
import { MatchmakingService } from "../matchmaking/matchmaking.service.js";
import { RoomsService } from "../rooms/rooms.service.js";

@WebSocketGateway({
  cors: {
    origin: true,
  },
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly matchmakingService: MatchmakingService,
    private readonly roomsService: RoomsService,
    private readonly gameService: GameService,
    private readonly gameTimerService: GameTimerService,
    private readonly gameSessionService: GameSessionService,
  ) {}

  handleConnection(client: Socket) {
    console.log(`Player connected: ${client.id}`);
    client.emit(SERVER_EVENTS.PLAYER_READY, {
      playerId: client.id,
    });
  }

  handleDisconnect(client: Socket) {
    console.log(`Player disconnected: ${client.id}`);
    this.matchmakingService.removePlayerBySocketId(client.id);
    const room = this.roomsService.findRoomBySocketId(client.id);
    if (!room) return;

    const playerNumber: 1 | 2 = room.players[1].socket?.id === client.id ? 1 : 2;
    const player = room.players[playerNumber];
    // Ignore a stale disconnect from a socket that has already been replaced.
    if (player.socket?.id !== client.id) return;
    player.socket = null;
    player.disconnectedAt = Date.now();
    if (room.state.currentPlayer === playerNumber) {
      this.gameTimerService.pauseTurn(room.id);
    }
    this.gameSessionService.startReconnectGraceTimer(room.id, playerNumber, (roomId, disconnectedPlayerNumber) => {
      this.finishByForfeit(roomId, "disconnected", disconnectedPlayerNumber);
    });
    this.server.to(room.id).emit(SERVER_EVENTS.PLAYER_DISCONNECTED, {
      playerNumber,
    });
    console.log(`Player ${playerNumber} disconnected from room ${room.id}`);
  }

  @SubscribeMessage(CLIENT_EVENTS.JOIN_QUEUE)
  async handleJoinQueue(@MessageBody() payload: JoinQueuePayload, @ConnectedSocket() client: Socket) {
    if (this.roomsService.isSocketInRoom(client.id)) {
      client.emit(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "You are already in a game.",
      });
      return;
    }
    if (this.matchmakingService.isSocketQueued(client.id)) {
      client.emit(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "You are already searching for an opponent.",
      });
      return;
    }

    const player = this.gameSessionService.createPlayer(client, payload?.name);
    const result = this.matchmakingService.addPlayer(player);
    if (result.status === "already-queued") {
      client.emit(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "You are already searching for an opponent.",
      });
      return;
    }
    if (result.status === "queued") {
      client.emit(SERVER_EVENTS.QUEUE_JOINED, {
        position: result.position,
      });
      return;
    }

    const opponent = result.opponent;
    const room = this.gameSessionService.createRoom(opponent, player);
    await Promise.all([opponent.socket.join(room.roomId), client.join(room.roomId)]);
    const player1Payload: MatchFoundPayload = {
      room,
      yourPlayerId: opponent.id,
      yourPlayerNumber: 1,
      reconnectToken: opponent.reconnectToken,
    };
    const player2Payload: MatchFoundPayload = {
      room,
      yourPlayerId: player.id,
      yourPlayerNumber: 2,
      reconnectToken: player.reconnectToken,
    };
    opponent.socket.emit(SERVER_EVENTS.MATCH_FOUND, player1Payload);
    client.emit(SERVER_EVENTS.MATCH_FOUND, player2Payload);

    const gameStatePayload: GameStatePayload = {
      roomId: room.roomId,
      state: this.roomsService.getRoom(room.roomId)!.state,
      version: 0,
    };
    this.server.to(room.roomId).emit(SERVER_EVENTS.GAME_STATE_UPDATED, gameStatePayload);
    console.log(`Room ${room.roomId} created: ${opponent.name} vs ${player.name}`);
    this.startTurnTimer(room.roomId);
  }

  @SubscribeMessage(CLIENT_EVENTS.LEAVE_QUEUE)
  handleLeaveQueue(@ConnectedSocket() client: Socket) {
    const removed = this.matchmakingService.removePlayerBySocketId(client.id);
    if (removed) {
      client.emit(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "Search cancelled.",
      });
    }
  }

  @SubscribeMessage(CLIENT_EVENTS.PLAY_MOVE)
  handlePlayMove(@MessageBody() payload: PlayMovePayload, @ConnectedSocket() client: Socket) {
    const reject = (message: string) => {
      client.emit(SERVER_EVENTS.GAME_MOVE_REJECTED, { message });
    };
    const room = this.roomsService.getRoom(payload.roomId);
    if (!room) {
      return reject("Game room not found.");
    }
    const playerNumber =
      room.players[1].socket?.id === client.id ? 1 : room.players[2].socket?.id === client.id ? 2 : null;
    if (!playerNumber) {
      return reject("You are not a player in this game.");
    }
    if (room.state.status !== "playing") {
      return reject("This game has already finished.");
    }
    if (payload.expectedVersion !== room.version) {
      return reject("Game state is outdated. Please wait for an update.");
    }
    if (room.turnDeadline !== null && Date.now() >= room.turnDeadline) {
      this.handleTurnTimeout(room.id);
      return reject("Your turn expired. Your turn was skipped.");
    }
    const nextState = this.gameService.applyMove(room.state, playerNumber, payload.holeIndex);
    if (!nextState) {
      return reject("Invalid move.");
    }
    const updatedRoom = this.roomsService.updateGame(room.id, nextState);
    if (!updatedRoom) {
      return reject("Game room no longer exists.");
    }
    const update: GameStatePayload = {
      roomId: updatedRoom.id,
      state: updatedRoom.state,
      version: updatedRoom.version,
    };
    // Send the authoritative state to both players.
    this.server.to(updatedRoom.id).emit(SERVER_EVENTS.GAME_STATE_UPDATED, update);
    if (updatedRoom.state.status === "playing") {
      this.startTurnTimer(updatedRoom.id);
    } else {
      this.gameTimerService.clearTurn(updatedRoom.id);
      this.gameSessionService.clearReconnectGraceTimer(updatedRoom.id, 1);
      this.gameSessionService.clearReconnectGraceTimer(updatedRoom.id, 2);
      this.roomsService.removeRoom(updatedRoom.id);
    }
  }

  @SubscribeMessage(CLIENT_EVENTS.RECONNECT)
  async handleReconnect(@MessageBody() payload: ReconnectPayload, @ConnectedSocket() client: Socket) {
    if (!payload?.token || typeof payload.token !== "string") {
      client.emit(SERVER_EVENTS.RECONNECT_FAILED, {
        message: "Invalid reconnect token.",
      });
      return;
    }
    const result = this.gameSessionService.restorePlayer(payload.token, client);
    if (!result) {
      client.emit(SERVER_EVENTS.RECONNECT_FAILED, {
        message: "Your previous game could not be restored.",
      });
      return;
    }
    const { room, playerNumber, player, previousSocket } = result;
    this.gameSessionService.clearReconnectGraceTimer(room.id, playerNumber);
    if (previousSocket && previousSocket.id !== client.id) {
      previousSocket.disconnect(true);
    }
    await client.join(room.id);
    const resumedDeadline = this.gameTimerService.resumeTurn(room.id, (roomId) => this.handleTurnTimeout(roomId));
    if (resumedDeadline !== null) {
      this.server.to(room.id).emit(SERVER_EVENTS.TURN_STARTED, {
        deadline: resumedDeadline,
        playerNumber: room.state.currentPlayer,
      });
    }
    const reconnectPayload: ReconnectSuccessPayload = {
      room: {
        roomId: room.id,
        players: {
          1: {
            id: room.players[1].id,
            name: room.players[1].name,
          },
          2: {
            id: room.players[2].id,
            name: room.players[2].name,
          },
        },
      },
      yourPlayerId: player.id,
      yourPlayerNumber: playerNumber,
      state: room.state,
      version: room.version,
      turnDeadline: room.turnDeadline,
    };
    client.emit(SERVER_EVENTS.RECONNECTED, reconnectPayload);
    this.server.to(room.id).emit(SERVER_EVENTS.PLAYER_RECONNECTED, {
      playerNumber,
    });
    console.log(`Player ${playerNumber} reconnected to room ${room.id}`);
  }

  @SubscribeMessage(CLIENT_EVENTS.LEAVE_GAME)
  handleLeaveGame(@ConnectedSocket() client: Socket): void {
    const room = this.roomsService.findRoomBySocketId(client.id);
    if (!room) return;

    const losingPlayer: 1 | 2 = room.players[1].socket?.id === client.id ? 1 : 2;
    this.finishByForfeit(room.id, "left", losingPlayer);
  }

  private startTurnTimer(roomId: string): void {
    const room = this.roomsService.getRoom(roomId);
    if (!room || room.state.status !== "playing") {
      return;
    }

    const deadline = this.gameTimerService.startTurn(roomId, (id) => this.handleTurnTimeout(id));
    if (deadline === null) return;

    const payload: TurnStartedPayload = {
      deadline,
      playerNumber: room.state.currentPlayer,
    };
    this.server.to(roomId).emit(SERVER_EVENTS.TURN_STARTED, payload);
  }

  private handleTurnTimeout(roomId: string): void {
    const room = this.roomsService.getRoom(roomId);
    if (!room || room.state.status !== "playing") {
      return;
    }

    const playerNumber = room.state.currentPlayer;
    const result = this.gameService.applyAutomaticMove(room.state, playerNumber);
    if (!result) {
      // No legal move: this player must skip their turn.
      this.handleForcedSkip(roomId);
      return;
    }

    const updatedRoom = this.roomsService.updateGame(roomId, result.state);
    if (!updatedRoom) {
      return;
    }

    this.server.to(roomId).emit(SERVER_EVENTS.AUTO_MOVE_PLAYED, {
      playerNumber,
      holeIndex: result.holeIndex,
    });
    this.server.to(roomId).emit(SERVER_EVENTS.GAME_STATE_UPDATED, {
      roomId,
      state: updatedRoom.state,
      version: updatedRoom.version,
    });

    if (updatedRoom.state.status === "playing") {
      this.startTurnTimer(roomId);
    } else {
      this.gameTimerService.clearTurn(roomId);
      this.roomsService.removeRoom(roomId);
    }
  }

  private handleForcedSkip(roomId: string): void {
    const room = this.roomsService.getRoom(roomId);
    if (!room || room.state.status !== "playing") {
      return;
    }

    const nextPlayer: 1 | 2 = room.state.currentPlayer === 1 ? 2 : 1;
    const updatedState: GameState = {
      ...room.state,
      currentPlayer: nextPlayer,
    };
    const updatedRoom = this.roomsService.updateGame(roomId, updatedState);
    if (!updatedRoom) {
      return;
    }

    this.server.to(roomId).emit(SERVER_EVENTS.GAME_STATE_UPDATED, {
      roomId,
      state: updatedRoom.state,
      version: updatedRoom.version,
    });

    // If neither player can make a move, don't keep cycling timers.
    if (getEligibleMoves(updatedRoom.state).length === 0) {
      this.gameTimerService.clearTurn(roomId);
      // We should define the game's no-legal-moves end condition
      // in the shared game engine before treating this as a finished game.
      return;
    }
    this.startTurnTimer(roomId);
  }

  private finishByForfeit(roomId: string, reason: "left" | "disconnected", losingPlayer?: 1 | 2): void {
    const room = this.roomsService.getRoom(roomId);
    if (!room || room.state.status !== "playing") {
      return;
    }
    const loser = losingPlayer ?? room.state.currentPlayer;
    const winner: PlayerId = loser === 1 ? 2 : 1;
    const finalState = {
      ...room.state,
      status: "finished" as const,
      winner,
    };
    const updatedRoom = this.roomsService.updateGame(roomId, finalState);
    this.gameTimerService.clearTurn(roomId);
    if (!updatedRoom) return;
    const statePayload: GameStatePayload = {
      roomId,
      state: updatedRoom.state,
      version: updatedRoom.version,
    };
    const forfeitPayload: GameForfeitPayload = {
      winner,
      reason,
    };
    this.server.to(roomId).emit(SERVER_EVENTS.GAME_STATE_UPDATED, statePayload);
    this.server.to(roomId).emit(SERVER_EVENTS.GAME_FORFEIT, forfeitPayload);
    this.gameSessionService.clearReconnectGraceTimer(roomId, 1);
    this.gameSessionService.clearReconnectGraceTimer(roomId, 2);
    this.roomsService.removeRoom(roomId);
    console.log(`Game ${roomId} finished by ${reason}. Winner: ${winner}`);
  }
}
