import { Module } from "@nestjs/common";
import { GameGateway } from "../gateway/game.gateway.js";
import { MatchmakingModule } from "../matchmaking/matchmaking.module.js";
import { RoomsModule } from "../rooms/rooms.module.js";
import { GameSessionService } from "./game-session.service.js";
import { GameTimerService } from "./game-timer.service.js";
import { GameService } from "./game.service.js";

@Module({
  imports: [RoomsModule, MatchmakingModule],
  providers: [GameGateway, GameService, GameTimerService, GameSessionService],
})
export class GameModule {}
