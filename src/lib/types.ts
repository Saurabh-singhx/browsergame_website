export type GameId = 'robo_climb' | 'stickman_duel' | 'void_parry';
export type CommentTargetType = 'game' | 'site' | 'all';

export interface PlayerProfile {
  id: string;
  handle: string;
  createdAt: number;
  lastSeenAt: number;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  handle: string;
  scoreValue: number;
  extra: Record<string, string | number | boolean> | null;
  updatedAt: number;
}

export interface LeaderboardResponse {
  gameId: GameId;
  boardKey: string;
  sortDir: 'asc' | 'desc';
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

export interface CommentItem {
  id: string;
  targetType: 'game' | 'site';
  targetId: string;
  parentId: string | null;
  playerId: string;
  authorHandle: string;
  body: string;
  likesCount: number;
  likedByMe: boolean;
  createdAt: number;
  replies: CommentItem[];
}
