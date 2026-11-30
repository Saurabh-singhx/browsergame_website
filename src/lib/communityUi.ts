import { BgApiError, bgClient } from './bgClient';
import type {
  CommentItem,
  CommentTargetType,
  GameId,
  LeaderboardEntry,
  PlayerProfile,
  RecentActivityItem,
} from './types';

interface BoardTabConfig {
  boardKey: string;
  label: string;
}

const AVATAR_PALETTE = ['#F5C542', '#FF5A1F', '#F2A7B8', '#8FE3B6', '#A8D8FF'] as const;

const GAME_LABELS: Record<string, string> = {
  robo_climb: 'Robo Climb',
  stickman_duel: 'Stickman Duel',
  void_parry: 'Void Parry',
};

const EVENT_LABELS: Record<string, string> = {
  run_start: 'started a run in',
  run_finish: 'finished a run in',
  milestone: 'hit a milestone in',
  match_end: 'completed a match in',
};

let activePlayer: PlayerProfile | null = null;
let sessionPromise: Promise<PlayerProfile | null> | null = null;
const playerListeners = new Set<(player: PlayerProfile | null) => void>();

function notifyPlayerListeners(): void {
  for (const fn of playerListeners) {
    fn(activePlayer);
  }
}

export function ensurePlayerSession(): Promise<PlayerProfile | null> {
  if (activePlayer) return Promise.resolve(activePlayer);
  if (!sessionPromise) {
    sessionPromise = bgClient
      .ensureSession()
      .then((res) => {
        activePlayer = res.player;
        notifyPlayerListeners();
        return activePlayer;
      })
      .catch(() => null);
  }
  return sessionPromise;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function avatarColor(handle: string): string {
  let hash = 0;
  for (let i = 0; i < handle.length; i += 1) {
    hash = (hash * 31 + handle.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length] ?? '#F5C542';
}

function avatarInitial(handle: string): string {
  return (handle.trim().charAt(0) || '?').toUpperCase();
}

function formatDurationMs(ms: number): string {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;
}

function formatScore(gameId: GameId, scoreValue: number, sortDir: 'asc' | 'desc'): string {
  if (gameId === 'robo_climb' || sortDir === 'asc') {
    return formatDurationMs(scoreValue);
  }
  return new Intl.NumberFormat().format(scoreValue);
}

function formatExtraMeta(gameId: GameId, extra: Record<string, string | number | boolean> | null): string {
  if (!extra) return '';
  if (gameId === 'robo_climb' && typeof extra.falls === 'number') {
    return `${extra.falls} ${extra.falls === 1 ? 'fall' : 'falls'}`;
  }
  if (gameId === 'stickman_duel' && typeof extra.wave === 'number') {
    return `Wave ${extra.wave}`;
  }
  if (gameId === 'void_parry' && typeof extra.bestStreak === 'number') {
    return `${extra.bestStreak} streak`;
  }
  return '';
}

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.round((timestampMs - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(diffSec, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  if (abs < 604800) return rtf.format(Math.round(diffSec / 86400), 'day');
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(timestampMs);
}

function initPlayerBadge(root: HTMLElement): void {
  const trigger = root.querySelector<HTMLButtonElement>('[data-player-trigger]');
  const popover = root.querySelector<HTMLElement>('[data-player-popover]');
  const nameEl = root.querySelector<HTMLElement>('[data-player-name]');
  const avatarEl = root.querySelector<HTMLElement>('[data-player-avatar]');
  const form = root.querySelector<HTMLFormElement>('[data-player-form]');
  const input = root.querySelector<HTMLInputElement>('[data-player-input]');
  const status = root.querySelector<HTMLElement>('[data-player-status]');
  const saveBtn = root.querySelector<HTMLButtonElement>('[data-player-save]');
  if (!trigger || !popover || !nameEl || !avatarEl || !form || !input || !status || !saveBtn) {
    return;
  }

  const syncUi = (player: PlayerProfile | null) => {
    const label = player?.handle ?? 'Guest Player';
    nameEl.textContent = label;
    avatarEl.textContent = avatarInitial(label);
    avatarEl.style.backgroundColor = avatarColor(label);
    if (player && document.activeElement !== input) {
      input.value = player.handle;
    }
  };

  playerListeners.add(syncUi);
  syncUi(activePlayer);
  void ensurePlayerSession();

  trigger.addEventListener('click', () => {
    const opening = popover.hidden;
    popover.hidden = !opening;
    trigger.setAttribute('aria-expanded', String(opening));
    if (opening) {
      status.textContent = '';
      status.className = 'community-status';
      if (activePlayer) input.value = activePlayer.handle;
      input.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (!popover.hidden && !root.contains(e.target as Node)) {
      popover.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nextHandle = input.value.trim();
    if (nextHandle.length < 3) {
      status.textContent = 'Enter at least 3 characters (letters, numbers, _, -, #).';
      status.className = 'community-status community-status--error';
      input.focus();
      return;
    }
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    status.textContent = '';
    try {
      await ensurePlayerSession();
      const res = await bgClient.updateHandle(nextHandle);
      if (activePlayer) {
        activePlayer = { ...activePlayer, handle: res.handle };
        notifyPlayerListeners();
      }
      status.textContent = `Saved as ${res.handle}`;
      status.className = 'community-status';
    } catch (err) {
      status.textContent =
        err instanceof BgApiError ? err.message : 'Unable to save handle right now.';
      status.className = 'community-status community-status--error';
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Handle';
    }
  });
}

function initLeaderboardPanel(root: HTMLElement): void {
  const gameId = root.dataset.gameId as GameId | undefined;
  const tabsRaw = root.dataset.tabs;
  if (!gameId || !tabsRaw) return;

  let tabs: BoardTabConfig[] = [];
  try {
    tabs = JSON.parse(tabsRaw) as BoardTabConfig[];
  } catch {
    return;
  }
  if (tabs.length === 0) return;

  const tabBar = root.querySelector<HTMLElement>('[data-lb-tabs]');
  const bodyEl = root.querySelector<HTMLElement>('[data-lb-body]');
  const refreshBtn = root.querySelector<HTMLButtonElement>('[data-lb-refresh]');
  if (!tabBar || !bodyEl) return;

  let activeBoardKey = tabs[0]!.boardKey;

  const renderSkeleton = () => {
    bodyEl.setAttribute('aria-busy', 'true');
    bodyEl.innerHTML =
      '<div class="skeleton-stack" aria-label="Loading leaderboard…"><div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div></div>';
  };

  const renderEntries = (
    entries: LeaderboardEntry[],
    me: LeaderboardEntry | null,
    sortDir: 'asc' | 'desc',
  ) => {
    bodyEl.setAttribute('aria-busy', 'false');
    if (entries.length === 0) {
      bodyEl.innerHTML =
        '<div class="community-empty">No verified runs on this board yet. Launch the game and set the first record.</div>';
      return;
    }

    const topThree = entries.slice(0, 3);
    const podiumHtml = `
      <div class="lb-podium" aria-label="Top 3 players">
        ${topThree
          .map((row) => {
            const isMe = activePlayer?.id === row.playerId;
            const meta = formatExtraMeta(gameId, row.extra);
            return `
              <div class="lb-podium-card lb-podium-card--${row.rank} ${isMe ? 'lb-podium-card--me' : ''}">
                <span class="lb-rank-badge lb-rank-badge--${row.rank}">#${row.rank}</span>
                <div class="lb-podium-card__handle">${escapeHtml(row.handle)}${isMe ? '<span class="you-tag">YOU</span>' : ''}</div>
                <div class="lb-podium-card__score">${escapeHtml(formatScore(gameId, row.scoreValue, sortDir))}</div>
                ${meta ? `<div class="lb-table__meta">${escapeHtml(meta)}</div>` : ''}
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    const tableRowsHtml = entries
      .map((row) => {
        const isMe = activePlayer?.id === row.playerId;
        const meta = formatExtraMeta(gameId, row.extra);
        return `
          <tr class="${isMe ? 'lb-row--me' : ''}">
            <td class="lb-table__num">#${row.rank}</td>
            <td>
              <strong>${escapeHtml(row.handle)}</strong>${isMe ? '<span class="you-tag">YOU</span>' : ''}
              ${meta ? `<span class="lb-table__meta"> · ${escapeHtml(meta)}</span>` : ''}
            </td>
            <td class="lb-table__score">${escapeHtml(formatScore(gameId, row.scoreValue, sortDir))}</td>
          </tr>
        `;
      })
      .join('');

    const inTopList = me && entries.some((e) => e.playerId === me.playerId);
    const anchorHtml =
      me && !inTopList
        ? `
          <div class="lb-my-anchor" aria-label="Your current rank">
            <span>Your Rank: <strong>#${me.rank}</strong> · ${escapeHtml(me.handle)}</span>
            <span class="lb-table__score">${escapeHtml(formatScore(gameId, me.scoreValue, sortDir))}</span>
          </div>
        `
        : '';

    bodyEl.innerHTML = `
      ${podiumHtml}
      <div class="lb-table-wrap">
        <table class="lb-table">
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Player</th>
              <th scope="col" style="text-align:right;">${sortDir === 'asc' ? 'Time' : 'Score'}</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
      </div>
      ${anchorHtml}
    `;
  };

  const loadBoard = async (boardKey: string) => {
    activeBoardKey = boardKey;
    for (const btn of tabBar.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
      btn.setAttribute('aria-selected', String(btn.dataset.boardKey === boardKey));
    }
    renderSkeleton();
    try {
      await ensurePlayerSession();
      const data = await bgClient.getLeaderboard(gameId, boardKey, 20);
      if (activeBoardKey !== boardKey) return;
      renderEntries(data.entries, data.me, data.sortDir);
    } catch {
      bodyEl.setAttribute('aria-busy', 'false');
      bodyEl.innerHTML =
        '<div class="community-empty">Leaderboard is temporarily unreachable. Click Refresh to try again.</div>';
    }
  };

  tabBar.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-board-key]');
    if (!btn?.dataset.boardKey) return;
    void loadBoard(btn.dataset.boardKey);
  });

  refreshBtn?.addEventListener('click', () => {
    void loadBoard(activeBoardKey);
  });

  void loadBoard(activeBoardKey);
}

function initActivityFeed(root: HTMLElement): void {
  const listEl = root.querySelector<HTMLElement>('[data-activity-body]');
  const refreshBtn = root.querySelector<HTMLButtonElement>('[data-activity-refresh]');
  if (!listEl) return;

  const render = (items: RecentActivityItem[]) => {
    listEl.setAttribute('aria-busy', 'false');
    if (items.length === 0) {
      listEl.innerHTML =
        '<div class="community-empty">No recent runs yet. Pick a game above to start the feed!</div>';
      return;
    }

    listEl.innerHTML = `
      <ul class="activity-list">
        ${items
          .map((item) => {
            const gameName = GAME_LABELS[item.gameId] ?? item.gameId;
            const verb = EVENT_LABELS[item.eventType] ?? 'played';
            const scoreBadge =
              item.scoreValue != null
                ? `<span class="activity-item__score">${
                    item.gameId === 'robo_climb'
                      ? escapeHtml(formatDurationMs(item.scoreValue))
                      : escapeHtml(new Intl.NumberFormat().format(item.scoreValue))
                  }</span>`
                : '';

            return `
              <li class="activity-item">
                <div class="activity-item__main">
                  <div class="activity-item__line">
                    <strong>${escapeHtml(item.playerHandle)}</strong> ${escapeHtml(verb)} <strong>${escapeHtml(gameName)}</strong>
                  </div>
                  <div class="activity-item__meta">${escapeHtml(item.mode)} · ${escapeHtml(formatRelativeTime(item.createdAt))}</div>
                </div>
                ${scoreBadge}
              </li>
            `;
          })
          .join('')}
      </ul>
    `;
  };

  const load = async () => {
    listEl.setAttribute('aria-busy', 'true');
    try {
      const res = await bgClient.getRecentActivity(undefined, 10);
      render(res.items);
    } catch {
      listEl.setAttribute('aria-busy', 'false');
      listEl.innerHTML =
        '<div class="community-empty">Activity feed is temporarily offline. Try refreshing in a moment.</div>';
    }
  };

  refreshBtn?.addEventListener('click', () => void load());
  void load();
}

function initCommentsPanel(root: HTMLElement): void {
  const targetType = root.dataset.targetType as CommentTargetType | undefined;
  const targetId = root.dataset.targetId;
  if (!targetType || !targetId) return;

  const form = root.querySelector<HTMLFormElement>('[data-comment-form]');
  const textarea = root.querySelector<HTMLTextAreaElement>('[data-comment-input]');
  const counterEl = root.querySelector<HTMLElement>('[data-comment-counter]');
  const postingAsEl = root.querySelector<HTMLElement>('[data-comment-author]');
  const statusEl = root.querySelector<HTMLElement>('[data-comment-status]');
  const submitBtn = root.querySelector<HTMLButtonElement>('[data-comment-submit]');
  const listWrap = root.querySelector<HTMLElement>('[data-comments-list]');
  const loadMoreBtn = root.querySelector<HTMLButtonElement>('[data-comments-more]');

  if (!form || !textarea || !counterEl || !postingAsEl || !statusEl || !submitBtn || !listWrap) {
    return;
  }

  let items: CommentItem[] = [];
  let nextCursor: number | null = null;
  let activeReplyToId: string | null = null;

  const updateAuthorLabel = (player: PlayerProfile | null) => {
    postingAsEl.textContent = player ? `Posting as ${player.handle}` : 'Posting as Guest';
  };
  playerListeners.add(updateAuthorLabel);
  updateAuthorLabel(activePlayer);

  textarea.addEventListener('input', () => {
    counterEl.textContent = `${textarea.value.length} / 500`;
  });

  const renderCommentCard = (c: CommentItem, isReply = false): string => {
    const isMe = activePlayer?.id === c.playerId;
    const repliesHtml =
      !isReply && c.replies.length > 0
        ? `<ul class="comment-replies">${c.replies.map((r) => renderCommentCard(r, true)).join('')}</ul>`
        : '';

    const inlineReplyHtml =
      !isReply && activeReplyToId === c.id
        ? `
          <form class="reply-box" data-reply-form="${escapeHtml(c.id)}">
            <label class="sr-only" for="reply-input-${escapeHtml(c.id)}">Reply to ${escapeHtml(c.authorHandle)}</label>
            <textarea id="reply-input-${escapeHtml(c.id)}" class="comment-textarea" maxlength="500" placeholder="Write a reply…" required style="min-height:68px;"></textarea>
            <div class="comment-actions">
              <button type="submit" class="community-btn community-btn--sm">Post Reply</button>
              <button type="button" class="community-btn community-btn--surface community-btn--sm" data-cancel-reply>Cancel</button>
            </div>
          </form>
        `
        : '';

    return `
      <li class="comment-card" data-comment-id="${escapeHtml(c.id)}">
        <div class="comment-card__header">
          <div class="comment-author">
            <span class="comment-avatar" style="background:${avatarColor(c.authorHandle)}" aria-hidden="true">${escapeHtml(avatarInitial(c.authorHandle))}</span>
            <span class="comment-author__name">${escapeHtml(c.authorHandle)}</span>
            ${isMe ? '<span class="you-tag">YOU</span>' : ''}
          </div>
          <span class="comment-time">${escapeHtml(formatRelativeTime(c.createdAt))}</span>
        </div>
        <p class="comment-body">${escapeHtml(c.body)}</p>
        <div class="comment-actions">
          <button type="button" class="comment-action-btn" data-vote-id="${escapeHtml(c.id)}" aria-pressed="${c.likedByMe}" aria-label="Like comment from ${escapeHtml(c.authorHandle)}">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="${c.likedByMe ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M8 14s-5.5-3.4-5.5-7.4A3.3 3.3 0 0 1 8 4.4a3.3 3.3 0 0 1 5.5 2.2C13.5 10.6 8 14 8 14Z"/>
            </svg>
            <span>${c.likesCount}</span>
          </button>
          ${
            !isReply
              ? `<button type="button" class="comment-action-btn" data-reply-id="${escapeHtml(c.id)}">Reply</button>`
              : ''
          }
          ${
            isMe
              ? `<button type="button" class="comment-action-btn comment-action-btn--danger" data-delete-id="${escapeHtml(c.id)}">Delete</button>`
              : `<button type="button" class="comment-action-btn" data-report-id="${escapeHtml(c.id)}">Report</button>`
          }
        </div>
        ${inlineReplyHtml}
        ${repliesHtml}
      </li>
    `;
  };

  const renderList = () => {
    listWrap.setAttribute('aria-busy', 'false');
    if (items.length === 0) {
      listWrap.innerHTML =
        '<div class="community-empty">No comments yet. Share a strategy, high score, or feedback above!</div>';
    } else {
      listWrap.innerHTML = `<ul class="comments-list">${items.map((c) => renderCommentCard(c)).join('')}</ul>`;
    }
    if (loadMoreBtn) {
      loadMoreBtn.hidden = nextCursor === null;
    }
  };

  const loadComments = async (append = false) => {
    if (!append) {
      listWrap.setAttribute('aria-busy', 'true');
      listWrap.innerHTML =
        '<div class="skeleton-stack"><div class="skeleton-row"></div><div class="skeleton-row"></div></div>';
    }
    try {
      await ensurePlayerSession();
      const res = await bgClient.getComments(
        targetType,
        targetId,
        append ? nextCursor : null,
        20,
      );
      items = append ? [...items, ...res.items] : res.items;
      nextCursor = res.nextCursor;
      renderList();
    } catch {
      listWrap.setAttribute('aria-busy', 'false');
      listWrap.innerHTML =
        '<div class="community-empty">Comments are temporarily unavailable. Please try again shortly.</div>';
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = textarea.value.trim();
    if (body.length < 2) {
      statusEl.textContent = 'Write at least 2 characters before posting.';
      statusEl.className = 'community-status community-status--error';
      textarea.focus();
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting…';
    statusEl.textContent = '';

    try {
      await ensurePlayerSession();
      await bgClient.postComment({ targetType, targetId, body });
      textarea.value = '';
      counterEl.textContent = '0 / 500';
      statusEl.textContent = 'Comment posted.';
      statusEl.className = 'community-status';
      await loadComments(false);
    } catch (err) {
      statusEl.textContent =
        err instanceof BgApiError ? err.message : 'Could not post comment. Try again.';
      statusEl.className = 'community-status community-status--error';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Comment';
    }
  });

  listWrap.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement;

    const voteBtn = target.closest<HTMLButtonElement>('[data-vote-id]');
    if (voteBtn?.dataset.voteId) {
      try {
        await ensurePlayerSession();
        const res = await bgClient.voteComment(voteBtn.dataset.voteId);
        const updateVote = (list: CommentItem[]) => {
          for (const item of list) {
            if (item.id === voteBtn.dataset.voteId) {
              item.likedByMe = res.liked;
              item.likesCount = res.likesCount;
            }
            updateVote(item.replies);
          }
        };
        updateVote(items);
        renderList();
      } catch (err) {
        statusEl.textContent = err instanceof BgApiError ? err.message : 'Unable to update like.';
        statusEl.className = 'community-status community-status--error';
      }
      return;
    }

    const replyBtn = target.closest<HTMLButtonElement>('[data-reply-id]');
    if (replyBtn?.dataset.replyId) {
      activeReplyToId =
        activeReplyToId === replyBtn.dataset.replyId ? null : replyBtn.dataset.replyId;
      renderList();
      const input = listWrap.querySelector<HTMLTextAreaElement>(
        `#reply-input-${CSS.escape(activeReplyToId ?? '')}`,
      );
      input?.focus();
      return;
    }

    if (target.closest('[data-cancel-reply]')) {
      activeReplyToId = null;
      renderList();
      return;
    }

    const deleteBtn = target.closest<HTMLButtonElement>('[data-delete-id]');
    if (deleteBtn?.dataset.deleteId) {
      if (deleteBtn.dataset.confirmed !== '1') {
        deleteBtn.dataset.confirmed = '1';
        deleteBtn.textContent = 'Confirm Delete';
        return;
      }
      try {
        await bgClient.deleteComment(deleteBtn.dataset.deleteId);
        await loadComments(false);
      } catch (err) {
        statusEl.textContent = err instanceof BgApiError ? err.message : 'Could not delete comment.';
        statusEl.className = 'community-status community-status--error';
      }
      return;
    }

    const reportBtn = target.closest<HTMLButtonElement>('[data-report-id]');
    if (reportBtn?.dataset.reportId) {
      if (reportBtn.dataset.confirmed !== '1') {
        reportBtn.dataset.confirmed = '1';
        reportBtn.textContent = 'Confirm Report';
        return;
      }
      try {
        await ensurePlayerSession();
        await bgClient.reportComment(reportBtn.dataset.reportId, 'user-flagged');
        reportBtn.textContent = 'Reported';
        reportBtn.disabled = true;
      } catch (err) {
        statusEl.textContent = err instanceof BgApiError ? err.message : 'Already reported.';
        statusEl.className = 'community-status community-status--error';
      }
    }
  });

  listWrap.addEventListener('submit', async (e) => {
    const replyForm = (e.target as HTMLElement).closest<HTMLFormElement>('[data-reply-form]');
    if (!replyForm?.dataset.replyForm) return;
    e.preventDefault();
    const box = replyForm.querySelector('textarea');
    const body = box?.value.trim() ?? '';
    if (body.length < 2) return;
    const btn = replyForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Posting…';
    }
    try {
      await ensurePlayerSession();
      await bgClient.postComment({
        targetType,
        targetId,
        parentId: replyForm.dataset.replyForm,
        body,
      });
      activeReplyToId = null;
      await loadComments(false);
    } catch (err) {
      statusEl.textContent = err instanceof BgApiError ? err.message : 'Could not post reply.';
      statusEl.className = 'community-status community-status--error';
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Post Reply';
      }
    }
  });

  loadMoreBtn?.addEventListener('click', () => void loadComments(true));
  void loadComments(false);
}

export function mountCommunityWidgets(): void {
  document.querySelectorAll<HTMLElement>('[data-player-badge]').forEach(initPlayerBadge);
  document.querySelectorAll<HTMLElement>('[data-leaderboard-panel]').forEach(initLeaderboardPanel);
  document.querySelectorAll<HTMLElement>('[data-activity-feed]').forEach(initActivityFeed);
  document.querySelectorAll<HTMLElement>('[data-comments-panel]').forEach(initCommentsPanel);
}
