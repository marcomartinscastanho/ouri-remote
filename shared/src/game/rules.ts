import { HOLES_PER_PLAYER } from "./constants";
import { distributePieces } from "./distributePieces";
import type { Board, GameState, PlayerId } from "./types";



export function getPlayerHoles(player: PlayerId): number[] {
  const start = player === 1 ? 0 : 6;

  return Array.from({ length: HOLES_PER_PLAYER }, (_, i) => start + i);
}

export function getHoleOwner(index: number): PlayerId {
  return index < 6 ? 1 : 2;
}

export function getOpponent(player: PlayerId): PlayerId {
  return player === 1 ? 2 : 1;
}

export function hasPieces(board: Board, player: PlayerId): boolean {
  return getPlayerHoles(player).some((index) => board[index] > 0);
}

export function getEligibleMoves(state: GameState): number[] {
  const playerHoles = getPlayerHoles(state.currentPlayer);

  // Basic rule: only non-empty holes can be played.
  let eligibleMoves = playerHoles.filter((index) => state.board[index] > 0);

  // Rule 1:
  // If the player has holes with more than one piece,
  // they cannot play holes containing only one piece.
  const hasMultiPieceHole = eligibleMoves.some((index) => state.board[index] > 1);

  if (hasMultiPieceHole) {
    eligibleMoves = eligibleMoves.filter((index) => state.board[index] > 1);
  }

  // Rule 2:
  // If the opponent has no pieces, the player must
  // choose a move that puts pieces on the opponent's side,
  // whenever such a move exists.
  const opponent = getOpponent(state.currentPlayer);

  const opponentHasPieces = hasPieces(state.board, opponent);

  if (!opponentHasPieces) {
    const movesThatFeedOpponent = eligibleMoves.filter((index) => {
      const resultingBoard = distributePieces(state.board, index);

      return hasPieces(resultingBoard, opponent);
    });

    if (movesThatFeedOpponent.length > 0) {
      eligibleMoves = movesThatFeedOpponent;
    }
  }

  return eligibleMoves;
}

