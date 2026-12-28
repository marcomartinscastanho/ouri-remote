export const CLIENT_EVENTS = {
  JOIN_QUEUE: "matchmaking:join",
  LEAVE_QUEUE: "matchmaking:leave",
  PLAY_MOVE: "game:play-move",
  LEAVE_GAME: "game:leave",
  RECONNECT: "game:reconnect",
};

export const SERVER_EVENTS = {
  PLAYER_READY: "player:ready",
  QUEUE_JOINED: "matchmaking:queued",
  MATCH_FOUND: "matchmaking:found",
  MATCHMAKING_ERROR: "matchmaking:error",
  GAME_STATE_UPDATED: "game:state-updated",
  GAME_MOVE_REJECTED: "game:move-rejected",

  TURN_STARTED: "game:turn-started",
  AUTO_MOVE_PLAYED: "game:auto-move-played",
  PLAYER_DISCONNECTED: "game:player-disconnected",
  PLAYER_RECONNECTED: "game:player-reconnected",
  GAME_FORFEIT: "game:forfeit",

  RECONNECTED: "game:reconnected",
  RECONNECT_FAILED: "game:reconnect-failed",
};
