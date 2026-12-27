import "./GameBoard.css";
import { GameHole } from "./GameHole";

interface GameBoardProps {
  board: number[];
  eligibleMoves: number[];
  lastMoveIndices: number[];
  yourPlayerNumber: 1 | 2;
  onPlayMove: (index: number) => void;
}

export function GameBoard({ board, eligibleMoves, lastMoveIndices, yourPlayerNumber, onPlayMove }: GameBoardProps) {
  const displayOrder =
    yourPlayerNumber === 1 ? [11, 10, 9, 8, 7, 6, 0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0, 6, 7, 8, 9, 10, 11];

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
        {displayOrder.map((index) => (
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
