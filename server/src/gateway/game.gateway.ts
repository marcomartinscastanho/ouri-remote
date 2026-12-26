import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";

import type { JoinQueuePayload, MatchFoundPayload, PlayMovePayload } from "@ouri-remote/shared";
import { CLIENT_EVENTS, GameStatePayload, SERVER_EVENTS } from "@ouri-remote/shared";
import { Server, Socket } from "socket.io";
import { GameService } from "../game/game.service.js";
import { MatchmakingService } from "../matchmaking/matchmaking.service.js";
import { ConnectedPlayer } from "../matchmaking/matchmaking.types.js";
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
  ) {}

  handleConnection(client: Socket) {
    console.log(`Player connected: ${client.id}`);
    client.emit(SERVER_EVENTS.PLAYER_READY, {
      playerId: client.id,
    });
  }

  handleDisconnect(client: Socket) {
    console.log(`Player disconnected: ${client.id}`);
    this.matchmakingService.removePlayer(client.id);
  }

  @SubscribeMessage(CLIENT_EVENTS.JOIN_QUEUE)
  async handleJoinQueue(@MessageBody() payload: JoinQueuePayload, @ConnectedSocket() client: Socket) {
    if (this.roomsService.isPlayerInRoom(client.id)) {
      client.emit(SERVER_EVENTS.MATCHMAKING_ERROR, {
        message: "You are already in a game.",
      });
      return;
    }

    const name = this.normalizeName(payload?.name, client.id);
    const player: ConnectedPlayer = {
      id: client.id,
      socket: client,
      name,
    };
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
    const room = this.roomsService.createRoom(opponent, player);
    await Promise.all([opponent.socket.join(room.roomId), client.join(room.roomId)]);
    const player1Payload: MatchFoundPayload = {
      room,
      yourPlayerId: opponent.id,
      yourPlayerNumber: 1,
    };
    const player2Payload: MatchFoundPayload = {
      room,
      yourPlayerId: player.id,
      yourPlayerNumber: 2,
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
  }

  @SubscribeMessage(CLIENT_EVENTS.LEAVE_QUEUE)
  handleLeaveQueue(@ConnectedSocket() client: Socket) {
    const removed = this.matchmakingService.removePlayer(client.id);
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

    // Determine which player owns this socket.
    const playerNumber = room.players[1].id === client.id ? 1 : room.players[2].id === client.id ? 2 : null;
    if (!playerNumber) {
      return reject("You are not a player in this game.");
    }
    if (room.state.status !== "playing") {
      return reject("This game has already finished.");
    }
    if (payload.expectedVersion !== room.version) {
      return reject("Game state is outdated. Please wait for an update.");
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
  }

  private normalizeName(name: string | undefined, playerId: string): string {
    const normalized = name?.trim().slice(0, 20);
    return normalized || `Player-${playerId.slice(0, 5)}`;
  }
}
