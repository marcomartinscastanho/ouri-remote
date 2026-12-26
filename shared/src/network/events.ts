export const CLIENT_EVENTS = {
  JOIN_QUEUE: "matchmaking:join",
  LEAVE_QUEUE: "matchmaking:leave",
};

export const SERVER_EVENTS = {
  PLAYER_READY: "player:ready",
  QUEUE_JOINED: "matchmaking:queued",
  MATCH_FOUND: "matchmaking:found",
  MATCHMAKING_ERROR: "matchmaking:error",
};
