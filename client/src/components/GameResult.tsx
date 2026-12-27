interface GameResultProps {
  winner: 1 | 2 | null;
  yourPlayerNumber: 1 | 2;
  opponentName: string;
  onReturnToLobby: () => void;
}

export function GameResult({ winner, yourPlayerNumber, opponentName, onReturnToLobby }: GameResultProps) {
  const won = winner === yourPlayerNumber;

  return (
    <div
      style={{
        marginTop: "24px",
        padding: "28px 20px",
        borderRadius: "16px",
        background: won ? "#f0fdf4" : "#fef2f2",
        border: `2px solid ${won ? "#16a34a" : "#dc2626"}`,
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: "48px" }}>{won ? "🏆" : "😔"}</div>
      <h2 style={{ color: won ? "#15803d" : "#dc2626" }}>{won ? "Victory!" : "Defeat"}</h2>
      <p>{won ? "Congratulations! You won the game." : `${opponentName} won the game.`}</p>
      <button
        onClick={onReturnToLobby}
        style={{
          marginTop: "16px",
          padding: "12px 24px",
          border: "none",
          borderRadius: "8px",
          background: "#2563eb",
          color: "white",
          fontSize: "16px",
          cursor: "pointer",
        }}
      >
        Return to lobby
      </button>
    </div>
  );
}
