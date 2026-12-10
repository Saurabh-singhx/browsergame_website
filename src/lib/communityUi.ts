import { renderProfileAvatar } from './avatars';
import { BgApiError, bgClient } from './bgClient';
import type {
  CommentItem,
  CommentTargetType,
  GameId,
  LeaderboardEntry,
  PlayerProfile,
} from './types';

interface BoardTabConfig {
  boardKey: string;
  label: string;
}

const TARGET_META: Record<string, { label: string; href: string }> = {
  'stickman-duel': { label: 'Stickman Duel', href: '/games/stickman-duel/' },
  'void-parry': { label: 'Void Parry', href: '/games/void-parry/' },
  'robo-climb': { label: 'Robo Climb', href: '/games/robo-climb/' },
  portal: { label: 'Arcade', href: '/' },
};

const LB_PAGE_SIZE = 10;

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

function formatExtraMeta(
  gameId: GameId,
  extra: Record<string, string | number | boolean> | null,
): string {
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
    avatarEl.innerHTML = renderProfileAvatar(player?.id ?? label, 24);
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
  let currentOffset = 0;

  const renderSkeleton = () => {
    bodyEl.setAttribute('aria-busy', 'true');
    bodyEl.innerHTML =
      '<div class="skeleton-stack" aria-label="Loading leaderboard…"><div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div></div>';
  };

  const renderEntries = (
    entries: LeaderboardEntry[],
    me: LeaderboardEntry | null,
    sortDir: 'asc' | 'desc',
    total: number,
    offset: number,
    hasMore: boolean,
  ) => {
    bodyEl.setAttribute('aria-busy', 'false');
    if (entries.length === 0 && offset === 0) {
      bodyEl.innerHTML =
        '<div class="community-empty">No verified runs on this board yet. Launch the game and set the first record.</div>';
      return;
    }

    const podiumHtml =
      offset === 0
        ? `
      <div class="lb-podium" aria-label="Top 3 players">
        ${entries
          .slice(0, 3)
          .map((row) => {
            const isMe = activePlayer?.id === row.playerId;
            const meta = formatExtraMeta(gameId, row.extra);
            return `
              <div class="lb-podium-card lb-podium-card--${row.rank} ${isMe ? 'lb-podium-card--me' : ''}">
                <div class="lb-podium-card__top">
                  <span class="lb-rank-badge lb-rank-badge--${row.rank}">#${row.rank}</span>
                  ${meta ? `<span class="lb-table__meta">${escapeHtml(meta)}</span>` : ''}
                </div>
                <div class="lb-podium-card__user">
                  ${renderProfileAvatar(row.playerId || row.handle, 28)}
                  <div class="lb-podium-card__handle">${escapeHtml(row.handle)}${isMe ? '<span class="you-tag">YOU</span>' : ''}</div>
                </div>
                <div class="lb-podium-card__score">${escapeHtml(formatScore(gameId, row.scoreValue, sortDir))}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    `
        : '';

    const tableRowsHtml = entries
      .map((row) => {
        const isMe = activePlayer?.id === row.playerId;
        const meta = formatExtraMeta(gameId, row.extra);
        return `
          <tr class="${isMe ? 'lb-row--me' : ''}">
            <td class="lb-table__num">#${row.rank}</td>
            <td>
              <div class="lb-player-cell">
                ${renderProfileAvatar(row.playerId || row.handle, 26)}
                <div>
                  <strong>${escapeHtml(row.handle)}</strong>${isMe ? '<span class="you-tag">YOU</span>' : ''}
                  ${meta ? `<span class="lb-table__meta"> · ${escapeHtml(meta)}</span>` : ''}
                </div>
              </div>
            </td>
            <td class="lb-table__score">${escapeHtml(formatScore(gameId, row.scoreValue, sortDir))}</td>
          </tr>
        `;
      })
      .join('');

    const inPage = me && entries.some((e) => e.playerId === me.playerId);
    const anchorHtml =
      me && !inPage
        ? `
          <div class="lb-my-anchor" aria-label="Your current rank">
            <span class="lb-player-cell">${renderProfileAvatar(me.playerId || me.handle, 24)}<span>Your Rank: <strong>#${me.rank}</strong> · ${escapeHtml(me.handle)}</span></span>
            <span class="lb-table__score">${escapeHtml(formatScore(gameId, me.scoreValue, sortDir))}</span>
          </div>
        `
        : '';

    const totalPages = Math.max(1, Math.ceil(total / LB_PAGE_SIZE));
    const currentPage = Math.floor(offset / LB_PAGE_SIZE) + 1;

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
      <div class="lb-pagination">
        <button type="button" class="community-btn community-btn--surface community-btn--sm" data-lb-prev ${offset === 0 ? 'disabled' : ''}>Prev</button>
        <span class="lb-pagination__info">Page ${currentPage} of ${totalPages} · ${total} ${total === 1 ? 'player' : 'players'}</span>
        <button type="button" class="community-btn community-btn--surface community-btn--sm" data-lb-next ${!hasMore ? 'disabled' : ''}>Next</button>
      </div>
    `;

    bodyEl.querySelector('[data-lb-prev]')?.addEventListener('click', () => {
      if (currentOffset > 0) {
        void loadBoard(activeBoardKey, Math.max(0, currentOffset - LB_PAGE_SIZE));
      }
    });
    bodyEl.querySelector('[data-lb-next]')?.addEventListener('click', () => {
      if (hasMore) {
        void loadBoard(activeBoardKey, currentOffset + LB_PAGE_SIZE);
      }
    });
  };

  const loadBoard = async (boardKey: string, offset = 0) => {
    activeBoardKey = boardKey;
    currentOffset = offset;
    for (const btn of tabBar.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
      btn.setAttribute('aria-selected', String(btn.dataset.boardKey === boardKey));
    }
    renderSkeleton();
    try {
      await ensurePlayerSession();
      const data = await bgClient.getLeaderboard(gameId, boardKey, LB_PAGE_SIZE, offset);
      if (activeBoardKey !== boardKey || currentOffset !== offset) return;
      renderEntries(data.entries, data.me, data.sortDir, data.total, data.offset, data.hasMore);
    } catch {
      bodyEl.setAttribute('aria-busy', 'false');
      bodyEl.innerHTML =
        '<div class="community-empty">Leaderboard is temporarily unreachable. Click Refresh to try again.</div>';
    }
  };

  tabBar.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-board-key]');
    if (!btn?.dataset.boardKey) return;
    void loadBoard(btn.dataset.boardKey, 0);
  });

  refreshBtn?.addEventListener('click', () => {
    void loadBoard(activeBoardKey, currentOffset);
  });

  void loadBoard(activeBoardKey, 0);
}

function initCommentsPanel(root: HTMLElement): void {
  const targetType = root.dataset.targetType as CommentTargetType | undefined;
  const targetId = root.dataset.targetId;
  if (!targetType || !targetId) return;

  const isAllMode = targetType === 'all';
  const form = root.querySelector<HTMLFormElement>('[data-comment-form]');
  const textarea = root.querySelector<HTMLTextAreaElement>('[data-comment-input]');
  const counterEl = root.querySelector<HTMLElement>('[data-comment-counter]');
  const postingAsEl = root.querySelector<HTMLElement>('[data-comment-author]');
  const statusEl = root.querySelector<HTMLElement>('[data-comment-status]');
  const submitBtn = root.querySelector<HTMLButtonElement>('[data-comment-submit]');
  const postTargetSel = root.querySelector<HTMLSelectElement>('[data-comment-post-target]');
  const filterBar = root.querySelector<HTMLElement>('[data-comment-filters]');
  const listWrap = root.querySelector<HTMLElement>('[data-comments-list]');
  const loadMoreBtn = root.querySelector<HTMLButtonElement>('[data-comments-more]');

  if (!form || !textarea || !counterEl || !postingAsEl || !statusEl || !submitBtn || !listWrap) {
    return;
  }

  let items: CommentItem[] = [];
  let nextCursor: number | null = null;
  let activeFilterTarget: string | null = null;
  let activeReplyToId: string | null = null;
  let activeReplyPrefill = '';
  const collapsedIds = new Set<string>();

  const updateAuthorLabel = (player: PlayerProfile | null) => {
    const handle = player?.handle ?? 'Guest';
    postingAsEl.innerHTML = `${renderProfileAvatar(player?.id ?? handle, 24)}<span>Posting as <strong>${escapeHtml(handle)}</strong></span>`;
  };
  playerListeners.add(updateAuthorLabel);
  updateAuthorLabel(activePlayer);

  textarea.addEventListener('input', () => {
    counterEl.textContent = `${textarea.value.length} / 500`;
  });

  const renderGameTag = (c: CommentItem): string => {
    if (!isAllMode) return '';
    const info = TARGET_META[c.targetId] ?? { label: c.targetId, href: '/' };
    return `<a class="game-tag-pill game-tag-pill--${escapeHtml(c.targetId)}" href="${escapeHtml(info.href)}">${escapeHtml(info.label)}</a>`;
  };

  const renderCommentNode = (
    c: CommentItem,
    topParentId: string,
    isReply = false,
  ): string => {
    const isMe = activePlayer?.id === c.playerId;
    const isCollapsed = collapsedIds.has(c.id);
    const totalReplies = c.replies.length;

    if (isCollapsed) {
      return `
        <li class="reddit-node ${isReply ? 'reddit-node--reply' : ''}" data-comment-id="${escapeHtml(c.id)}">
          <div class="reddit-collapsed-bar">
            <button type="button" class="reddit-expand-btn" data-toggle-collapse="${escapeHtml(c.id)}" aria-expanded="false" aria-label="Expand comment thread">+</button>
            ${renderProfileAvatar(c.playerId || c.authorHandle, 22)}
            <span class="reddit-author">${escapeHtml(c.authorHandle)}</span>
            ${isMe ? '<span class="you-tag">YOU</span>' : ''}
            ${renderGameTag(c)}
            <span>· ${escapeHtml(formatRelativeTime(c.createdAt))}</span>
            ${!isReply && totalReplies > 0 ? `<span>(${totalReplies} ${totalReplies === 1 ? 'reply' : 'replies'} hidden)</span>` : ''}
          </div>
        </li>
      `;
    }

    const repliesHtml =
      !isReply && totalReplies > 0
        ? `<ul class="reddit-replies">${c.replies.map((r) => renderCommentNode(r, c.id, true)).join('')}</ul>`
        : '';

    const inlineReplyHtml =
      !isReply && activeReplyToId === c.id
        ? `
          <form class="reply-box" data-reply-form="${escapeHtml(c.id)}" data-reply-target-type="${c.targetType}" data-reply-target-id="${escapeHtml(c.targetId)}">
            <label class="sr-only" for="reply-input-${escapeHtml(c.id)}">Reply to ${escapeHtml(c.authorHandle)}</label>
            <textarea id="reply-input-${escapeHtml(c.id)}" class="comment-textarea" maxlength="500" placeholder="Add a reply…" required style="min-height:68px;">${escapeHtml(activeReplyPrefill)}</textarea>
            <div class="reddit-actions">
              <button type="submit" class="community-btn community-btn--sm">Reply</button>
              <button type="button" class="community-btn community-btn--surface community-btn--sm" data-cancel-reply>Cancel</button>
            </div>
          </form>
        `
        : '';

    return `
      <li class="reddit-node ${isReply ? 'reddit-node--reply' : ''}" data-comment-id="${escapeHtml(c.id)}">
        <div class="reddit-row">
          <div class="reddit-gutter">
            ${renderProfileAvatar(c.playerId || c.authorHandle, 28)}
            <button type="button" class="reddit-rail-btn" data-toggle-collapse="${escapeHtml(c.id)}" aria-expanded="true" aria-label="Collapse thread from ${escapeHtml(c.authorHandle)}">
              <span class="reddit-rail-line"></span>
            </button>
          </div>
          <div class="reddit-main">
            <div class="reddit-meta">
              <span class="reddit-author">${escapeHtml(c.authorHandle)}</span>
              ${isMe ? '<span class="you-tag">YOU</span>' : ''}
              ${renderGameTag(c)}
              <span class="reddit-dot" aria-hidden="true">•</span>
              <span>${escapeHtml(formatRelativeTime(c.createdAt))}</span>
            </div>
            <p class="reddit-body">${escapeHtml(c.body)}</p>
            <div class="reddit-actions">
              <button type="button" class="reddit-pill-btn" data-vote-id="${escapeHtml(c.id)}" aria-pressed="${c.likedByMe}" aria-label="Upvote comment from ${escapeHtml(c.authorHandle)}">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 2.5L14 9.5H10V13.5H6V9.5H2L8 2.5Z"/>
                </svg>
                <span>${c.likesCount}</span>
              </button>
              <button type="button" class="reddit-pill-btn" data-reply-parent="${escapeHtml(topParentId)}" data-reply-mention="${isReply ? escapeHtml(c.authorHandle) : ''}">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path d="M6 5L2 8.5L6 12M2.5 8.5H10.5C12.7 8.5 14 9.8 14 12v1"/>
                </svg>
                <span>Reply</span>
              </button>
              ${
                isMe
                  ? `<button type="button" class="reddit-pill-btn reddit-pill-btn--danger" data-delete-id="${escapeHtml(c.id)}">Delete</button>`
                  : `<button type="button" class="reddit-pill-btn" data-report-id="${escapeHtml(c.id)}">Report</button>`
              }
            </div>
            ${inlineReplyHtml}
            ${repliesHtml}
          </div>
        </div>
      </li>
    `;
  };

  const renderList = () => {
    listWrap.setAttribute('aria-busy', 'false');
    if (items.length === 0) {
      listWrap.innerHTML =
        '<div class="community-empty">No comments yet. Share a strategy, high score, or feedback above!</div>';
    } else {
      listWrap.innerHTML = `<ul class="reddit-thread-list">${items.map((c) => renderCommentNode(c, c.id)).join('')}</ul>`;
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
        15,
        activeFilterTarget,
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

  filterBar?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-filter-target]');
    if (!btn) return;
    activeFilterTarget = btn.dataset.filterTarget || null;
    for (const tab of filterBar.querySelectorAll<HTMLButtonElement>('[data-filter-target]')) {
      tab.setAttribute('aria-selected', String((tab.dataset.filterTarget || null) === activeFilterTarget));
    }
    void loadComments(false);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = textarea.value.trim();
    if (body.length < 2) {
      statusEl.textContent = 'Write at least 2 characters before posting.';
      statusEl.className = 'community-status community-status--error';
      textarea.focus();
      return;
    }

    const chosenTargetId = isAllMode
      ? postTargetSel?.value || activeFilterTarget || 'portal'
      : targetId;
    const chosenTargetType: 'game' | 'site' = chosenTargetId === 'portal' ? 'site' : 'game';

    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting…';
    statusEl.textContent = '';

    try {
      await ensurePlayerSession();
      await bgClient.postComment({
        targetType: chosenTargetType,
        targetId: chosenTargetId,
        body,
      });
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

    const collapseBtn = target.closest<HTMLButtonElement>('[data-toggle-collapse]');
    if (collapseBtn?.dataset.toggleCollapse) {
      const id = collapseBtn.dataset.toggleCollapse;
      if (collapsedIds.has(id)) collapsedIds.delete(id);
      else collapsedIds.add(id);
      renderList();
      return;
    }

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
        statusEl.textContent = err instanceof BgApiError ? err.message : 'Unable to update upvote.';
        statusEl.className = 'community-status community-status--error';
      }
      return;
    }

    const replyBtn = target.closest<HTMLButtonElement>('[data-reply-parent]');
    if (replyBtn?.dataset.replyParent) {
      const parentId = replyBtn.dataset.replyParent;
      const mention = replyBtn.dataset.replyMention;
      if (activeReplyToId === parentId && !mention) {
        activeReplyToId = null;
        activeReplyPrefill = '';
      } else {
        activeReplyToId = parentId;
        activeReplyPrefill = mention ? `@${mention} ` : '';
      }
      renderList();
      const input = listWrap.querySelector<HTMLTextAreaElement>(
        `#reply-input-${CSS.escape(activeReplyToId ?? '')}`,
      );
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      return;
    }

    if (target.closest('[data-cancel-reply]')) {
      activeReplyToId = null;
      activeReplyPrefill = '';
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
    const rType = (replyForm.dataset.replyTargetType as 'game' | 'site') || 'game';
    const rId = replyForm.dataset.replyTargetId || targetId;
    try {
      await ensurePlayerSession();
      await bgClient.postComment({
        targetType: rType,
        targetId: rId,
        parentId: replyForm.dataset.replyForm,
        body,
      });
      activeReplyToId = null;
      activeReplyPrefill = '';
      await loadComments(false);
    } catch (err) {
      statusEl.textContent = err instanceof BgApiError ? err.message : 'Could not post reply.';
      statusEl.className = 'community-status community-status--error';
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Reply';
      }
    }
  });

  loadMoreBtn?.addEventListener('click', () => void loadComments(true));
  void loadComments(false);
}

export function mountCommunityWidgets(): void {
  document.querySelectorAll<HTMLElement>('[data-player-badge]').forEach(initPlayerBadge);
  document.querySelectorAll<HTMLElement>('[data-leaderboard-panel]').forEach(initLeaderboardPanel);
  document.querySelectorAll<HTMLElement>('[data-comments-panel]').forEach(initCommentsPanel);
}
