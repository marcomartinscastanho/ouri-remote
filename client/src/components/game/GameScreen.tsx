import { PlayerPanel } from "../PlayerPanel";
import { TurnTimer } from "../TurnTimer";
import { GameBoard } from "./GameBoard";
import "./GameScreen.css";

interface GamePlayer {
  name: string;
  score: number;
  isYou: boolean;
}

interface GameScreenProps {
  players: {
    1: GamePlayer;
    2: GamePlayer;
  };
  currentPlayer: 1 | 2;
  canPlay: boolean;
  board: number[];
  eligibleMoves: number[];
  lastMoveIndices: number[];
  remainingSeconds: number | null;
  feedback: string;
  onPlayMove: (index: number) => void;
  onLeaveGame: () => void;
}

export function GameScreen({
  players,
  currentPlayer,
  canPlay,
  board,
  eligibleMoves,
  lastMoveIndices,
  remainingSeconds,
  feedback,
  onPlayMove,
  onLeaveGame,
}: GameScreenProps) {
  return (
    <main className="game-screen">
      <header className="game-screen__header">
        <div>
          <p className="game-screen__eyebrow">OURI</p>
          <h1 className="game-screen__title">Game in progress</h1>
        </div>
        <button className="game-screen__leave" onClick={onLeaveGame}>
          Leave game
        </button>
      </header>
      <div className="game-screen__players">
        <PlayerPanel
          playerNumber={1}
          name={players[1].name}
          score={players[1].score}
          isCurrentTurn={currentPlayer === 1}
          isYou={players[1].isYou}
        />
        <PlayerPanel
          playerNumber={2}
          name={players[2].name}
          score={players[2].score}
          isCurrentTurn={currentPlayer === 2}
          isYou={players[2].isYou}
        />
      </div>
      <section className="game-screen__play-area">
        <div className="game-screen__turn">
          <span className="game-screen__turn-indicator" />
          <h2>{canPlay ? "Your turn" : `${players[currentPlayer].name}'s turn`}</h2>
        </div>
        <p className="game-screen__instruction">
          {canPlay ? "Choose one of your highlighted holes to play." : "Waiting for your opponent to make a move."}
        </p>
        <div className="game-screen__feedback" aria-live="polite">
          {feedback}
        </div>
        <TurnTimer remainingSeconds={remainingSeconds} />
        <GameBoard
          board={board}
          eligibleMoves={canPlay ? eligibleMoves : []}
          lastMoveIndices={lastMoveIndices}
          yourPlayerNumber={players[1].isYou ? 1 : 2}
          onPlayMove={onPlayMove}
        />
      </section>
      <footer className="game-screen__footer">First to 25 points wins</footer>
    </main>
  );
}
