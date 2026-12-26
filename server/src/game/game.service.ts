import { Injectable } from "@nestjs/common";

import { gameReducer, getEligibleMoves } from "@ouri-remote/shared";

import type { GameAction, GameState } from "@ouri-remote/shared";

@Injectable()
export class GameService {
  applyMove(state: GameState, playerNumber: 1 | 2, holeIndex: number): GameState | null {
    // Only the player whose turn it is can play.
    if (state.currentPlayer !== playerNumber) {
      return null;
    }

    // Check whether the selected hole is a legal move.
    const eligibleMoves = getEligibleMoves(state);
    if (!eligibleMoves.includes(holeIndex)) {
      return null;
    }

    const action: GameAction = {
      type: "PLAY_HOLE",
      holeIndex,
    };
    return gameReducer(state, action);
  }
}
