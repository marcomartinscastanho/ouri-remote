import "./GameBoard.css";
import { GameHole } from "./GameHole";

interface GameBoardProps {
  board: number[];
  eligibleMoves: number[];
  lastMoveIndices: number[];
  onPlayMove: (index: number) => void;
}

const BOARD_DISPLAY_ORDER = [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6];

export function GameBoard({ board, eligibleMoves, lastMoveIndices, onPlayMove }: GameBoardProps) {
  return (
    <section className="game-board" aria-label="Game board">
      <div className="game-board__legend">
        <span>
          <span className="game-board__legend-dot game-board__legend-dot--eligible" />
          Available move
        </span>
        <span>
          <span className="game-board__legend-dot game-board__legend-dot--changed" />
          Latest move
        </span>
      </div>
      <div className="game-board__holes">
        {BOARD_DISPLAY_ORDER.map((index) => (
          <GameHole
            key={index}
            index={index}
            pieces={board[index]}
            eligible={eligibleMoves.includes(index)}
            recentlyChanged={lastMoveIndices.includes(index)}
            onClick={onPlayMove}
          />
        ))}
      </div>
    </section>
  );
}
