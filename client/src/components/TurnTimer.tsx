interface TurnTimerProps {
  remainingSeconds: number | null;
}

export function TurnTimer({ remainingSeconds }: TurnTimerProps) {
  const seconds = remainingSeconds ?? 30;
  const isUrgent = seconds <= 5;
  const isWarning = seconds <= 10 && !isUrgent;
  const color = isUrgent ? "#dc2626" : isWarning ? "#d97706" : "#15803d";
  const percentage = Math.max(0, Math.min(100, (seconds / 30) * 100));

  return (
    <div
      style={{
        margin: "20px 0",
        padding: "16px",
        borderRadius: "12px",
        background: isUrgent ? "#fef2f2" : isWarning ? "#fffbeb" : "#f0fdf4",
        border: `1px solid ${color}`,
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: "13px", color: "#666" }}>TIME REMAINING</div>
      <div
        style={{
          fontSize: "36px",
          fontWeight: "bold",
          color,
          margin: "4px 0 12px",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {remainingSeconds === null ? "--" : `${remainingSeconds}s`}
      </div>
      <div
        style={{
          height: "8px",
          background: "#e5e7eb",
          borderRadius: "999px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${percentage}%`,
            background: color,
            borderRadius: "999px",
            transition: "width 250ms linear",
          }}
        />
      </div>
      {isUrgent && <div style={{ color, fontWeight: "bold", marginTop: "10px" }}>Hurry! Time is running out.</div>}
      {isWarning && <div style={{ color, marginTop: "10px" }}>Your turn is almost over.</div>}
    </div>
  );
}
