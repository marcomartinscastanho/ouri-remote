import { BOARD_SIZE } from "./constants";
import { Board } from "./types";

export function distributePieces(board: Board, startIndex: number): Board {
  const resultingBoard = [...board];

  const pieces = resultingBoard[startIndex];
  resultingBoard[startIndex] = 0;

  let currentIndex = startIndex;

  for (let i = 0; i < pieces; i++) {
    currentIndex = (currentIndex + 1) % BOARD_SIZE;

    // Always skip the starting hole.
    if (currentIndex === startIndex) {
      currentIndex = (currentIndex + 1) % BOARD_SIZE;
    }

    resultingBoard[currentIndex]++;
  }

  return resultingBoard;
}