import type {
  ActivityEventPayload,
  CommentItem,
  CommentTargetType,
  GameId,
  LeaderboardResponse,
  PlayerProfile,
  RecentActivityItem,
} from './types';

export interface ValidationIssue {
  path: string;
  message: string;
}

/** Structured API error carrying HTTP status code and optional field validation issues. */
export class BgApiError extends Error {
  readonly status: number;
  readonly issues?: ValidationIssue[];

  constructor(message: string, status: number, issues?: ValidationIssue[]) {
    super(message);
    this.name = 'BgApiError';
    this.status = status;
    this.issues = issues;
  }
}

const DEFAULT_API_URL =
  import.meta.env.PUBLIC_API_URL?.trim() || 'https://api.browsergame.fun';

export class BgClient {
  private readonly baseUrl: string;

  constructor(baseUrl = DEFAULT_API_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async request<T>(
    path: string,
    init?: { method?: string; body?: string; headers?: Record<string, string> },
  ): Promise<T> {
    const resp = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => ({}))) as {
        error?: unknown;
        issues?: ValidationIssue[];
      };
      const message =
        typeof errBody.error === 'string' && errBody.error.length > 0
          ? errBody.error
          : `Request failed (${resp.status})`;
      throw new BgApiError(message, resp.status, errBody.issues);
    }
    return (await resp.json()) as T;
  }

  ensureSession(): Promise<{ player: PlayerProfile; created: boolean }> {
    return this.request('/v1/session', { method: 'POST', body: '{}' });
  }

  updateHandle(handle: string): Promise<{ handle: string }> {
    return this.request('/v1/me', {
      method: 'PATCH',
      body: JSON.stringify({ handle }),
    });
  }

  getLeaderboard(gameId: GameId, boardKey: string, limit = 50): Promise<LeaderboardResponse> {
    const params = new URLSearchParams({ limit: String(limit) });
    return this.request(
      `/v1/leaderboards/${encodeURIComponent(gameId)}/${encodeURIComponent(boardKey)}?${params}`,
    );
  }

  trackActivity(events: ActivityEventPayload[]): Promise<{ ok: boolean; inserted: number }> {
    return this.request('/v1/activity/batch', {
      method: 'POST',
      body: JSON.stringify({ events }),
    });
  }

  getRecentActivity(gameId?: GameId, limit = 20): Promise<{ items: RecentActivityItem[] }> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (gameId) params.set('gameId', gameId);
    return this.request(`/v1/activity/recent?${params}`);
  }

  getComments(
    targetType: CommentTargetType,
    targetId: string,
    cursor?: number | null,
    limit = 20,
  ): Promise<{ items: CommentItem[]; nextCursor: number | null }> {
    const params = new URLSearchParams({
      targetType,
      targetId,
      limit: String(limit),
    });
    if (cursor != null) params.set('cursor', String(cursor));
    return this.request(`/v1/comments?${params}`);
  }

  postComment(input: {
    targetType: CommentTargetType;
    targetId: string;
    body: string;
    parentId?: string;
  }): Promise<{ id: string; authorHandle: string; createdAt: number }> {
    return this.request('/v1/comments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  voteComment(commentId: string): Promise<{ liked: boolean; likesCount: number }> {
    return this.request(`/v1/comments/${encodeURIComponent(commentId)}/vote`, {
      method: 'POST',
      body: '{}',
    });
  }

  reportComment(commentId: string, reason?: string): Promise<{ ok: boolean; autoHidden: boolean }> {
    return this.request(`/v1/comments/${encodeURIComponent(commentId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  deleteComment(commentId: string): Promise<{ ok: boolean }> {
    return this.request(`/v1/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    });
  }
}

export const bgClient = new BgClient();
