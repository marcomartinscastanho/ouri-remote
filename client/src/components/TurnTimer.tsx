import "./TurnTimer.css";

interface TurnTimerProps {
  remainingSeconds: number | null;
}

export function TurnTimer({ remainingSeconds }: TurnTimerProps) {
  const seconds = remainingSeconds ?? 30;
  const isUrgent = seconds <= 5;
  const isWarning = seconds <= 10 && !isUrgent;
  const timerState = isUrgent ? "urgent" : isWarning ? "warning" : "normal";
  const percentage = Math.max(0, Math.min(100, (seconds / 30) * 100));

  return (
    <section
      className={`turn-timer turn-timer--${timerState}`}
      aria-live="polite"
      aria-label={remainingSeconds === null ? "Waiting for turn timer" : `${remainingSeconds} seconds remaining`}
    >
      <div className="turn-timer__header">
        <span className="turn-timer__label">TIME REMAINING</span>
        <span className="turn-timer__value">{remainingSeconds === null ? "--" : `${remainingSeconds}s`}</span>
      </div>
      <div className="turn-timer__track">
        <div className="turn-timer__progress" style={{ width: `${percentage}%` }} />
      </div>
      {isUrgent && <p className="turn-timer__message">Hurry! Time is running out.</p>}
      {isWarning && <p className="turn-timer__message">Your turn is almost over.</p>}
    </section>
  );
}
