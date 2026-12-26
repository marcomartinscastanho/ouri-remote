export const CLIENT_EVENTS = {
  JOIN_QUEUE: "matchmaking:join",
  LEAVE_QUEUE: "matchmaking:leave",
  PLAY_MOVE: "game:play-move",
};

export const SERVER_EVENTS = {
  PLAYER_READY: "player:ready",
  QUEUE_JOINED: "matchmaking:queued",
  MATCH_FOUND: "matchmaking:found",
  MATCHMAKING_ERROR: "matchmaking:error",
  GAME_STATE_UPDATED: "game:state-updated",
  GAME_MOVE_REJECTED: "game:move-rejected",
};
