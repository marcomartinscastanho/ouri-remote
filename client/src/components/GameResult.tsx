import "./GameResult.css";

interface GameResultProps {
  winner: 1 | 2 | null;
  yourPlayerNumber: 1 | 2;
  opponentName: string;
  onReturnToLobby: () => void;
}

export function GameResult({ winner, yourPlayerNumber, opponentName, onReturnToLobby }: GameResultProps) {
  const won = winner === yourPlayerNumber;

  return (
    <section className={`game-result ${won ? "game-result--won" : "game-result--lost"}`}>
      <div className="game-result__icon" aria-hidden="true">
        {won ? "🏆" : "✦"}
      </div>
      <p className="game-result__eyebrow">GAME OVER</p>
      <h2 className="game-result__title">{won ? "Victory!" : "Defeat"}</h2>
      <p className="game-result__message">
        {won ? "Congratulations! You won the game." : `${opponentName} won the game.`}
      </p>
      <button className="game-result__button" onClick={onReturnToLobby}>
        Return to lobby
      </button>
    </section>
  );
}
