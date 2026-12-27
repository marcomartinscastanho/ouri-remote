import "./PlayerPanel.css";

interface PlayerPanelProps {
  name: string;
  score: number;
  playerNumber: 1 | 2;
  isCurrentTurn: boolean;
  isYou: boolean;
}

export function PlayerPanel({ name, score, playerNumber, isCurrentTurn, isYou }: PlayerPanelProps) {
  return (
    <section
      className={`player-panel ${isCurrentTurn ? "player-panel--active" : ""}`}
      aria-label={`Player ${playerNumber}: ${name}, score ${score}`}
    >
      <div className="player-panel__top">
        <span className="player-panel__label">
          Player {playerNumber}
          {isYou && <span className="player-panel__you">YOU</span>}
        </span>
        {isCurrentTurn && <span className="player-panel__turn">Playing</span>}
      </div>
      <div className="player-panel__name">{name}</div>
      <div className="player-panel__score">
        {score}
        <span className="player-panel__target"> / 25</span>
      </div>
      <progress className="player-panel__progress" value={score} max={25} aria-label={`${name}'s score`} />
    </section>
  );
}
