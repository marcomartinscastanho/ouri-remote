import "./GameHole.css";

interface GameHoleProps {
  index: number;
  pieces: number;
  eligible: boolean;
  recentlyChanged: boolean;
  onClick: (index: number) => void;
}

export function GameHole({ index, pieces, eligible, recentlyChanged, onClick }: GameHoleProps) {
  const className = [
    "game-hole",
    eligible && "game-hole--eligible",
    recentlyChanged && !eligible && "game-hole--changed",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      className={className}
      onClick={() => onClick(index)}
      disabled={!eligible}
      aria-label={`Hole ${index + 1}: ${
        pieces === 0 ? "empty" : `${pieces} pieces`
      }${eligible ? ", available to play" : ""}`}
    >
      {pieces > 0 ? pieces : ""}
    </button>
  );
}
