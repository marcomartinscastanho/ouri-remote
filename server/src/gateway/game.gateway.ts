import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";

import { Server, Socket } from "socket.io";

@WebSocketGateway({
  cors: {
    origin: "http://localhost:5173",
  },
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`Player connected: ${client.id}`);
    client.emit("connection:ready", {
      socketId: client.id,
    });
  }

  handleDisconnect(client: Socket) {
    console.log(`Player disconnected: ${client.id}`);
  }
}
