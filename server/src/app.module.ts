import { Module } from "@nestjs/common";
import { GameTimerService } from "./game/game-timer.service.js";
import { GameService } from "./game/game.service.js";
import { GameGateway } from "./gateway/game.gateway.js";
import { MatchmakingService } from "./matchmaking/matchmaking.service.js";
import { RoomsService } from "./rooms/rooms.service.js";

@Module({
  imports: [],
  controllers: [],
  providers: [GameGateway, MatchmakingService, RoomsService, GameService, GameTimerService],
})
export class AppModule {}
