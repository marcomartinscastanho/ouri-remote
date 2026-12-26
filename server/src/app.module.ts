import { Module } from "@nestjs/common";
import { GameService } from "./game/game.service.js";
import { GameGateway } from "./gateway/game.gateway.js";
import { MatchmakingService } from "./matchmaking/matchmaking.service.js";
import { RoomsService } from "./rooms/rooms.service.js";

@Module({
  imports: [],
  controllers: [],
  providers: [GameGateway, MatchmakingService, RoomsService, GameService],
})
export class AppModule {}
