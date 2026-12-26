import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";

import { Server, Socket } from "socket.io";

import { CLIENT_EVENTS, type JoinQueuePayload, MatchFoundPayload, SERVER_EVENTS } from "@ouri-remote/shared";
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
    const name = this.normalizeName(payload?.name, client.id);
    const player: ConnectedPlayer = {
      id: client.id,
      socket: client,
      name,
    };
    const opponent = this.matchmakingService.addPlayer(player);
    if (!opponent) {
      client.emit(SERVER_EVENTS.QUEUE_JOINED, {
        position: this.matchmakingService.getQueuePosition(client.id),
      });
      return;
    }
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
    console.log(`Room created: ${room.roomId}`);
  }

  @SubscribeMessage(CLIENT_EVENTS.LEAVE_QUEUE)
  handleLeaveQueue(@ConnectedSocket() client: Socket) {
    this.matchmakingService.removePlayer(client.id);
  }

  private normalizeName(name: string | undefined, playerId: string): string {
    const normalized = name?.trim().slice(0, 20);
    return normalized || `Player-${playerId.slice(0, 5)}`;
  }
}
