import { BOARD_SIZE, WINNING_SCORE } from "./constants";
import { distributePieces } from "./distributePieces";
import { getHoleOwner, getOpponent, hasPieces } from "./rules";
import { GameState } from "./types";

export function applyMove(state: GameState, startIndex: number): GameState {
  const board = distributePieces(state.board, startIndex);

  // The final hole can be found by calculating
  // where the last piece was placed.
  const pieces = state.board[startIndex];

  let currentIndex = startIndex;

  for (let i = 0; i < pieces; i++) {
    currentIndex = (currentIndex + 1) % BOARD_SIZE;

    if (currentIndex === startIndex) {
      currentIndex = (currentIndex + 1) % BOARD_SIZE;
    }
  }

  // Capture starting from the last hole.
  const opponent = getOpponent(state.currentPlayer);
  let captured = 0;
  let captureIndex = currentIndex;

  while (getHoleOwner(captureIndex) === opponent && (board[captureIndex] === 2 || board[captureIndex] === 3)) {
    captured += board[captureIndex];
    board[captureIndex] = 0;

    // Check the previous hole in sowing order.
    captureIndex = (captureIndex - 1 + BOARD_SIZE) % BOARD_SIZE;
  }

  // Update score.
  const players = {
    ...state.players,
    [state.currentPlayer]: {
      ...state.players[state.currentPlayer],
      score: state.players[state.currentPlayer].score + captured,
    },
  };

  // Check winning condition.
  const winner = players[state.currentPlayer].score >= WINNING_SCORE ? state.currentPlayer : null;

  if (winner !== null) {
    return {
      ...state,
      board,
      players,
      status: "finished",
      winner,
    };
  }

  // Switch players.
  const nextPlayer = getOpponent(state.currentPlayer);

  // A player with no available pieces must skip.
  const currentPlayer = hasPieces(board, nextPlayer) ? nextPlayer : state.currentPlayer;

  return {
    ...state,
    board,
    players,
    currentPlayer,
  };
}