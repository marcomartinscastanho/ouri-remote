export interface PlayerInfo {
  id: string;
  name: string;
}

export interface GameRoomInfo {
  roomId: string;
  players: {
    1: PlayerInfo;
    2: PlayerInfo;
  };
}

export interface MatchFoundPayload {
  room: GameRoomInfo;
  yourPlayerId: string;
  yourPlayerNumber: 1 | 2;
}

export interface JoinQueuePayload {
  name: string;
}

export interface QueueStatusPayload {
  position: number;
}
