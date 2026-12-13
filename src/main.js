const fs = require('fs');
const path = require('path');
const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  session,
  shell,
  Menu,
  Tray,
  Notification,
  nativeImage,
  clipboard,
  globalShortcut,
  dialog
} = require('electron');
const { Store } = require('./store');
const { CATEGORY_PRESETS, CATEGORY_COLORS, AUTH_HOSTS } = require('./providers');
const { parseResetTime, formatResetLabel } = require('./timeParser');

const APP_ID = 'com.mimind.app';
const TOP_BAR_HEIGHT = 42;
const STAGE_INSET = 8;
const SPLIT_GAP = 8;
const GRID_GAP = 8;
const GRID_BAR_HEIGHT = 38;
const GRID_CELL_HEADER = 28;
const VIEW_CORNER_RADIUS = 10;
const MIN_WORK_MS_TO_NOTIFY = 1200;
const JUST_DONE_MS = 2600;
const GLOBAL_HOTKEY = 'Alt+Space';

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const ICON_ICO = path.join(ASSETS_DIR, 'icon.ico');
const ICON_PNG = path.join(ASSETS_DIR, 'icon.png');
const BADGE_PNG = path.join(ASSETS_DIR, 'badge.png');

let mainWindow = null;
let tray = null;
let store = null;
let modalOpen = false;
let badgeImage = null;
let isQuitting = false;

let splitAccountId = null;
let splitRatio = 0.5;
let focusedAccountId = null;
let gridMode = false;
let gridSource = 'open'; // 'open' | 'one-each' | 'all' | <categoryId> | 'custom'
let gridCustomIds = [];
let gridPerPage = 4; // 2 (2x1), 4 (2x2), or 6 (3x2)
let gridPage = 0;
let gridFreeOnly = false;

/**
 * Live state for every open (loaded) profile tab. Map order = tab order.
 */
const accountViews = new Map();
const wcToAccount = new Map();
const liveNotifications = new Set();

function getCleanUserAgent() {
  const chromeVersion = process.versions.chrome || '134.0.0.0';
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`;
}

function getAccount(id) {
  if (!id || !store) return null;
  return store.getState().accounts.find((a) => a.id === id) || null;
}

function getSettings() {
  return store.getState().settings || {};
}

function getUiZoom() {
  const z = Number(getSettings().uiZoom);
  if (!Number.isFinite(z)) return 1;
  return Math.min(1.25, Math.max(0.75, z));
}

function getTargetAccountId() {
  const data = store.getState();
  if (splitAccountId && focusedAccountId === splitAccountId && accountViews.has(splitAccountId)) {
    return splitAccountId;
  }
  return data.activeAccountId;
}

function sortViewsPinnedFirst() {
  const pinnedSet = new Set(store.getState().pinnedTabIds || []);
  const entries = Array.from(accountViews.entries());
  const pinned = entries.filter(([id]) => pinnedSet.has(id));
  const normal = entries.filter(([id]) => !pinnedSet.has(id));
  accountViews.clear();
  for (const [id, entry] of [...pinned, ...normal]) {
    accountViews.set(id, entry);
  }
}

function isAuthOrAppUrl(rawUrl, account) {
  if (!rawUrl || rawUrl === 'about:blank') return true;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host === 'github.com') {
      return /^\/(login|session|sessions|oauth)/i.test(parsed.pathname);
    }
    if (AUTH_HOSTS.some((h) => host === h || host.endsWith('.' + h))) {
      return true;
    }
    const cat = store ? store.getCategory(account.provider) : null;
    if (cat && Array.isArray(cat.allowedHosts) && cat.allowedHosts.some((h) => host === h || host.endsWith('.' + h))) {
      return true;
    }
    if (account.url) {
      const acctHost = new URL(account.url).hostname.toLowerCase();
      if (host === acctHost || host.endsWith('.' + acctHost)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function getGridLayoutMeta(count, perPage = gridPerPage) {
  if (count <= 1) return { cols: 1, rows: 1 };
  if (perPage === 2 || count === 2) return { cols: 2, rows: 1 };
  if (perPage === 4 || count <= 4) return { cols: 2, rows: Math.ceil(count / 2) };
  return { cols: Math.min(3, count), rows: Math.ceil(count / 3) };
}

function getGridZoomScale(count, perPage = gridPerPage) {
  if (count <= 1) return 1;
  if (perPage === 2 || count === 2) return 0.94;
  if (perPage === 4 || count <= 4) return 0.86;
  return 0.76;
}

function getAllGridPoolIds() {
  const data = store.getState();
  const now = Date.now();
  const isFree = (a) => !a.cooldownUntil || a.cooldownUntil <= now;
  let pool = [];

  if (gridSource === 'open') {
    pool = Array.from(accountViews.keys())
      .map((id) => getAccount(id))
      .filter(Boolean);
  } else if (gridSource === 'custom') {
    pool = gridCustomIds.map((id) => getAccount(id)).filter(Boolean);
  } else if (gridSource === 'one-each') {
    for (const cat of data.categories) {
      const pick =
        data.accounts.find((a) => a.provider === cat.id && isFree(a)) ||
        data.accounts.find((a) => a.provider === cat.id);
      if (pick) pool.push(pick);
    }
  } else if (gridSource === 'all') {
    pool = [...data.accounts];
  } else {
    // Specific category id (e.g. 'claude', 'gemini', 'chatgpt', or custom category)
    pool = data.accounts.filter((a) => a.provider === gridSource);
  }

  if (gridFreeOnly) {
    pool = pool.filter(isFree);
  }

  return pool.map((a) => a.id);
}

function getGridPageState() {
  const allIds = getAllGridPoolIds();
  const perPage = [2, 4, 6].includes(gridPerPage) ? gridPerPage : 4;
  const totalPages = Math.max(1, Math.ceil(allIds.length / perPage));
  if (gridPage >= totalPages) gridPage = totalPages - 1;
  if (gridPage < 0) gridPage = 0;

  const start = gridPage * perPage;
  const pageIds = allIds.slice(start, start + perPage);
  const { cols, rows } = getGridLayoutMeta(pageIds.length, perPage);

  // Check if off-page items have any Ready/Working status so pager can hint
  const pageSet = new Set(pageIds);
  let offPageReady = 0;
  for (const id of allIds) {
    if (pageSet.has(id)) continue;
    const entry = accountViews.get(id);
    if (entry && entry.unread === 'done') offPageReady += 1;
  }

  return {
    allIds,
    pageIds,
    totalCount: allIds.length,
    page: gridPage,
    perPage,
    totalPages,
    startIndex: start,
    cols,
    rows,
    offPageReady
  };
}

function getGridIds() {
  return getGridPageState().pageIds;
}

function ensureVisibleGridViews() {
  if (!gridMode) return;
  const { pageIds } = getGridPageState();
  for (const id of pageIds) {
    const acct = getAccount(id);
    if (acct) {
      const entry = ensureAccountView(acct);
      entry.unread = null;
      entry.lastActiveAt = Date.now();
    }
  }
}

function buildPublicState() {
  const data = store.getState();
  const now = Date.now();
  const viewMeta = {};
  let readyCount = 0;

  for (const [id, entry] of accountViews.entries()) {
    if (entry.unread === 'done') readyCount += 1;
    viewMeta[id] = {
      url: entry.url,
      title: entry.title,
      loading: entry.loading,
      working: entry.working,
      unread: entry.unread,
      justDone: entry.justDoneUntil > now,
      canGoBack: entry.canGoBack,
      canGoForward: entry.canGoForward,
      zoomFactor: entry.zoomFactor
    };
  }

  const targetId = getTargetAccountId();
  const gp = gridMode ? getGridPageState() : null;

  return {
    categories: data.categories,
    accounts: data.accounts,
    snippets: data.snippets || [],
    workspaces: data.workspaces || [],
    pinnedTabIds: data.pinnedTabIds || [],
    scratchpadText: data.scratchpadText || '',
    scratchpadOpen: Boolean(data.scratchpadOpen),
    scratchpadWidth: data.scratchpadWidth || 284,
    activeAccountId: data.activeAccountId,
    splitAccountId,
    splitRatio,
    gridMode,
    gridSource,
    gridPerPage,
    gridFreeOnly,
    gridIds: gp ? gp.pageIds : [],
    gridTotalCount: gp ? gp.totalCount : 0,
    gridPage: gp ? gp.page : 0,
    gridTotalPages: gp ? gp.totalPages : 1,
    gridStartIndex: gp ? gp.startIndex : 0,
    gridOffPageReady: gp ? gp.offPageReady : 0,
    gridCols: gp ? gp.cols : 1,
    gridRows: gp ? gp.rows : 1,
    focusedAccountId: targetId,
    sidebarCollapsed: data.sidebarCollapsed,
    sidebarWidth: data.sidebarWidth,
    filterProvider: data.filterProvider,
    settings: getSettings(),
    presets: CATEGORY_PRESETS,
    colors: CATEGORY_COLORS,
    tabs: Array.from(accountViews.keys()),
    loadedIds: Array.from(accountViews.keys()),
    readyCount,
    viewMeta,
    activeMeta: targetId ? viewMeta[targetId] || null : null
  };
}

function broadcastState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('hub:stateUpdate', buildPublicState());
}

function emitEvent(event) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('hub:event', event);
}

function applyUiZoom() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const zoom = getUiZoom();
  mainWindow.webContents.setZoomFactor(zoom);
  if (typeof mainWindow.setTitleBarOverlay === 'function') {
    try {
      mainWindow.setTitleBarOverlay({
        color: '#0e0e11',
        symbolColor: '#8e8e98',
        height: Math.max(28, Math.round(TOP_BAR_HEIGHT * zoom))
      });
    } catch {}
  }
  layoutViews();
}

function updateAttention() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  let ready = 0;
  for (const entry of accountViews.values()) {
    if (entry.unread === 'done') ready += 1;
  }

  const active = getAccount(store.getState().activeAccountId);
  const split = splitAccountId ? getAccount(splitAccountId) : null;
  let base = 'mimind';
  if (active && split) base = `${active.name} + ${split.name} · mimind`;
  else if (active) base = `${active.name} · mimind`;

  mainWindow.setTitle(ready > 0 ? `(${ready}) ${base}` : base);

  if (process.platform === 'win32') {
    if (ready > 0 && badgeImage && !badgeImage.isEmpty()) {
      mainWindow.setOverlayIcon(badgeImage, `${ready} ready`);
    } else {
      mainWindow.setOverlayIcon(null, '');
    }
  }

  if (ready === 0) mainWindow.flashFrame(false);
}

function layoutViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const data = store.getState();
  const zoom = getUiZoom();
  const [contentW, contentH] = mainWindow.getContentSize();

  const scaledTop = Math.round(TOP_BAR_HEIGHT * zoom);
  const scaledInset = Math.round(STAGE_INSET * zoom);
  const scaledGap = Math.round(SPLIT_GAP * zoom);
  const leftOffset = data.sidebarCollapsed ? scaledInset : Math.round(data.sidebarWidth * zoom);
  const rightReserve = data.scratchpadOpen
    ? Math.round((data.scratchpadWidth + STAGE_INSET * 2) * zoom)
    : scaledInset;

  const stageW = Math.max(120, Math.round(contentW - leftOffset - rightReserve));
  const stageH = Math.max(120, Math.round(contentH - scaledTop - scaledInset));

  // Live Multi-Account Grid Mode (with 38px Grid Control Bar & pagination)
  if (gridMode) {
    const gp = getGridPageState();
    const gridIds = gp.pageIds;
    const gridSet = new Set(gridIds);
    const { cols, rows } = gp;
    const gGap = Math.round(GRID_GAP * zoom);
    const gBarH = Math.round(GRID_BAR_HEIGHT * zoom);
    const gHead = Math.round(GRID_CELL_HEADER * zoom);
    const gridTop = scaledTop + gBarH;
    const gridH = Math.max(120, stageH - gBarH);
    const cellW = (stageW - gGap * Math.max(0, cols - 1)) / Math.max(1, cols);
    const cellH = (gridH - gGap * Math.max(0, rows - 1)) / Math.max(1, rows);
    const gScale = getGridZoomScale(gridIds.length, gp.perPage);

    for (const [id, entry] of accountViews.entries()) {
      const idx = gridIds.indexOf(id);
      if (!modalOpen && idx !== -1 && gridSet.has(id)) {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = Math.round(leftOffset + col * (cellW + gGap));
        const y = Math.round(gridTop + row * (cellH + gGap) + gHead);
        const w = Math.max(100, Math.round(cellW));
        const h = Math.max(70, Math.round(cellH - gHead));

        entry.view.setBounds({ x, y, width: w, height: h });
        if (typeof entry.view.setBorderRadius === 'function') entry.view.setBorderRadius(8);
        if (!entry.view.webContents.isDestroyed()) {
          const desiredZoom = Number(((entry.userZoomFactor || 1) * gScale).toFixed(2));
          if (Math.abs(entry.view.webContents.getZoomFactor() - desiredZoom) > 0.01) {
            entry.view.webContents.setZoomFactor(desiredZoom);
          }
        }
        entry.view.setVisible(true);
      } else {
        entry.view.setVisible(false);
      }
    }
    return;
  }

  // Restore normal zoom when outside Grid Mode
  for (const entry of accountViews.values()) {
    if (!entry.view.webContents.isDestroyed()) {
      const normalZoom = entry.userZoomFactor || 1;
      if (Math.abs(entry.view.webContents.getZoomFactor() - normalZoom) > 0.01) {
        entry.view.webContents.setZoomFactor(normalZoom);
      }
    }
  }

  const hasSplit = Boolean(
    splitAccountId &&
    splitAccountId !== data.activeAccountId &&
    accountViews.has(splitAccountId) &&
    accountViews.has(data.activeAccountId)
  );

  let primaryBounds = null;
  let secondaryBounds = null;

  if (hasSplit) {
    const leftW = Math.max(180, Math.round((stageW - scaledGap) * splitRatio));
    const rightW = Math.max(180, stageW - scaledGap - leftW);
    primaryBounds = { x: leftOffset, y: scaledTop, width: leftW, height: stageH };
    secondaryBounds = { x: leftOffset + leftW + scaledGap, y: scaledTop, width: rightW, height: stageH };
  } else {
    primaryBounds = { x: leftOffset, y: scaledTop, width: stageW, height: stageH };
  }

  for (const [id, entry] of accountViews.entries()) {
    if (!modalOpen && id === data.activeAccountId) {
      entry.view.setBounds(primaryBounds);
      if (typeof entry.view.setBorderRadius === 'function') entry.view.setBorderRadius(VIEW_CORNER_RADIUS);
      entry.view.setVisible(true);
    } else if (!modalOpen && hasSplit && id === splitAccountId) {
      entry.view.setBounds(secondaryBounds);
      if (typeof entry.view.setBorderRadius === 'function') entry.view.setBorderRadius(VIEW_CORNER_RADIUS);
      entry.view.setVisible(true);
    } else {
      entry.view.setVisible(false);
    }
  }
}

function showDesktopNotification(title, body, accountId) {
  if (!Notification.isSupported()) return;
  const notification = new Notification({ title, body, icon: ICON_PNG, silent: true });
  liveNotifications.add(notification);
  notification.on('click', () => {
    showAndFocusMainWindow();
    if (accountId) selectAccount(accountId);
  });
  notification.on('close', () => liveNotifications.delete(notification));
  notification.show();
}

function handleWorkFinished(accountId) {
  const entry = accountViews.get(accountId);
  const account = getAccount(accountId);
  if (!entry || !account) return;

  entry.lastActiveAt = Date.now();
  const duration = Date.now() - (entry.workStartedAt || Date.now());
  if (duration < MIN_WORK_MS_TO_NOTIFY) {
    broadcastState();
    return;
  }

  const settings = getSettings();
  const isVisibleOnScreen =
    (gridMode && getGridIds().includes(accountId)) ||
    store.getState().activeAccountId === accountId ||
    splitAccountId === accountId;
  const focused = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused());

  entry.justDoneUntil = Date.now() + (gridMode ? 8000 : JUST_DONE_MS);
  setTimeout(broadcastState, (gridMode ? 8000 : JUST_DONE_MS) + 80);

  if (isVisibleOnScreen && focused) {
    emitEvent({ type: 'done', accountId, silent: true });
    broadcastState();
    return;
  }

  entry.unread = 'done';
  emitEvent({ type: 'done', accountId, silent: !settings.sound });

  if (!focused) {
    if (settings.flashTaskbar) mainWindow.flashFrame(true);
    if (settings.notifications) {
      const cat = store.getCategory(account.provider);
      const pageTitle = (entry.title || '').trim();
      const body = pageTitle && pageTitle !== account.name
        ? pageTitle
        : `${cat ? cat.label : 'AI'} finished responding`;
      showDesktopNotification(`${account.name} is ready`, body, account.id);
    }
  }

  updateAttention();
  broadcastState();
}

function jumpToNextReady() {
  const ids = Array.from(accountViews.keys());
  if (ids.length === 0) return buildPublicState();
  const activeId = store.getState().activeAccountId;
  const start = Math.max(0, ids.indexOf(activeId));
  for (let i = 1; i <= ids.length; i++) {
    const id = ids[(start + i) % ids.length];
    const entry = accountViews.get(id);
    if (entry && entry.unread) return selectAccount(id);
  }
  return buildPublicState();
}

function jumpToNextAvailable(preferredProvider = null) {
  const data = store.getState();
  const now = Date.now();
  const currentId = getTargetAccountId();
  const current = getAccount(currentId);
  const provider = preferredProvider || (current ? current.provider : null);

  const isFree = (a) => !a.cooldownUntil || a.cooldownUntil <= now;
  const sameCat = provider ? data.accounts.filter((a) => a.provider === provider) : data.accounts;
  const startIdx = Math.max(0, sameCat.findIndex((a) => a.id === currentId));

  for (let i = 1; i <= sameCat.length; i++) {
    const candidate = sameCat[(startIdx + i) % sameCat.length];
    if (candidate && candidate.id !== currentId && isFree(candidate)) {
      return selectAccount(candidate.id);
    }
  }

  const anyOther = data.accounts.find((a) => a.id !== currentId && isFree(a));
  if (anyOther) return selectAccount(anyOther.id);

  emitEvent({ type: 'toast', message: 'All profiles in this category are on cooldown' });
  return buildPublicState();
}

async function captureSelectionCooldown(explicitAccountId = null) {
  const accountId = explicitAccountId || getTargetAccountId();
  const account = getAccount(accountId);
  if (!account) return { ok: false };

  const entry = accountViews.get(accountId);
  let selectedText = '';
  if (entry && !entry.view.webContents.isDestroyed()) {
    try {
      selectedText = await entry.view.webContents.executeJavaScript(
        '(() => { const s = window.getSelection ? window.getSelection().toString() : ""; return (s || "").trim(); })()'
      );
    } catch {
      selectedText = '';
    }
  }

  if (selectedText) {
    const parsed = parseResetTime(selectedText);
    if (parsed) {
      store.setCooldown(accountId, parsed.until);
      broadcastState();
      emitEvent({
        type: 'cooldown-set',
        accountId,
        accountName: account.name,
        label: parsed.label
      });
      return { ok: true, until: parsed.until, label: parsed.label };
    }
  }

  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.focus();
  emitEvent({ type: 'open-cooldown-modal', accountId, prefillText: selectedText });
  return { ok: false, prefillText: selectedText };
}

function adjustUiZoom(deltaOrFactor) {
  let next;
  if (typeof deltaOrFactor === 'object' && deltaOrFactor !== null && typeof deltaOrFactor.factor === 'number') {
    next = deltaOrFactor.factor;
  } else if (deltaOrFactor === 0) {
    next = 1;
  } else {
    next = getUiZoom() + Number(deltaOrFactor || 0);
  }
  store.updateSettings({ uiZoom: next });
  applyUiZoom();
  broadcastState();
  return buildPublicState();
}

function startBackgroundTimers() {
  // Cooldown expiry watcher (every 15s)
  setInterval(() => {
    if (!store) return;
    const now = Date.now();
    const expired = [];
    for (const acct of store.getState().accounts) {
      if (acct.cooldownUntil && acct.cooldownUntil <= now) {
        acct.cooldownUntil = null;
        expired.push(acct);
      }
    }
    if (expired.length === 0) return;

    store.save();
    broadcastState();
    const settings = getSettings();

    for (const acct of expired) {
      emitEvent({
        type: 'cooldown-ready',
        accountId: acct.id,
        accountName: acct.name,
        silent: !settings.sound
      });
      if (settings.notifications) {
        showDesktopNotification(`${acct.name} reset`, 'Rate-limit cooldown finished. Ready to use again.', acct.id);
      }
      if (settings.flashTaskbar && mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFocused()) {
        mainWindow.flashFrame(true);
      }
    }
  }, 15000);

  // Auto-sleep idle tabs watcher (every 60s)
  setInterval(() => {
    if (!store) return;
    const mins = Number(getSettings().autoSleepMinutes) || 0;
    if (mins <= 0) return;
    const cutoff = Date.now() - mins * 60000;
    const activeId = store.getState().activeAccountId;
    let slept = 0;

    for (const [id, entry] of Array.from(accountViews.entries())) {
      if (id === activeId || id === splitAccountId) continue;
      if (store.isPinned(id)) continue;
      if (entry.working || entry.unread) continue;
      if ((entry.lastActiveAt || 0) < cutoff) {
        destroyAccountView(id);
        slept += 1;
      }
    }

    if (slept > 0) {
      layoutViews();
      updateAttention();
      broadcastState();
    }
  }, 60000);
}

function attachShortcuts(webContents, isMainRenderer = false) {
  webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const ctrl = input.control || input.meta;
    const key = (input.key || '').toLowerCase();
    const send = (payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hub:shortcut', payload);
      }
    };

    // UI Zoom: Ctrl+Alt+- / Ctrl+Alt+= / Ctrl+Alt+0
    if (ctrl && input.alt && !input.shift) {
      if (key === '-' || key === '_') {
        event.preventDefault();
        adjustUiZoom(-0.05);
        return;
      }
      if (key === '=' || key === '+') {
        event.preventDefault();
        adjustUiZoom(0.05);
        return;
      }
      if (key === '0') {
        event.preventDefault();
        adjustUiZoom(0);
        return;
      }
    }

    // Active Web Page Zoom: Ctrl+- / Ctrl+= / Ctrl+0
    if (ctrl && !input.alt && !input.shift) {
      if (key === '-' || key === '_') {
        event.preventDefault();
        zoomActivePage(-0.1);
        return;
      }
      if (key === '=' || key === '+') {
        event.preventDefault();
        zoomActivePage(0.1);
        return;
      }
      if (key === '0') {
        event.preventDefault();
        zoomActivePage(0);
        return;
      }
    }

    if (ctrl && input.shift && !input.alt && key === 'l') {
      event.preventDefault();
      const targetId = isMainRenderer ? getTargetAccountId() : wcToAccount.get(webContents.id);
      captureSelectionCooldown(targetId);
      return;
    }

    if (ctrl && input.shift && !input.alt && key === 'n') {
      event.preventDefault();
      jumpToNextAvailable();
      return;
    }

    if (ctrl && input.shift && !input.alt && key === 'd') {
      event.preventDefault();
      const data = store.getState();
      store.setUIState({ scratchpadOpen: !data.scratchpadOpen });
      layoutViews();
      broadcastState();
      return;
    }

    if (ctrl && input.shift && !input.alt && key === 'p') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.focus();
      send({ type: 'open-snippets' });
      return;
    }

    if (ctrl && input.shift && !input.alt && key === 'm') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.focus();
      send({ type: 'open-broadcast' });
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 'g') {
      event.preventDefault();
      toggleGridMode();
      return;
    }

    if (gridMode && input.alt && !ctrl && !input.shift && (key === ']' || key === '[')) {
      event.preventDefault();
      setGridOptions({ page: gridPage + (key === ']' ? 1 : -1) });
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === '\\') {
      event.preventDefault();
      toggleSplitView();
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 'q') {
      event.preventDefault();
      isQuitting = true;
      app.quit();
      return;
    }

    if (ctrl && !input.alt && key === 'k') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.focus();
      send({ type: 'toggle-quick-switcher' });
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 'b') {
      event.preventDefault();
      const data = store.getState();
      store.setUIState({ sidebarCollapsed: !data.sidebarCollapsed });
      layoutViews();
      broadcastState();
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 'w') {
      event.preventDefault();
      const targetId = getTargetAccountId();
      if (targetId && !store.isPinned(targetId)) closeTab(targetId);
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 'j') {
      event.preventDefault();
      jumpToNextReady();
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 't') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.focus();
      send({ type: 'toggle-quick-switcher' });
      return;
    }

    if (ctrl && !input.alt && key === 'tab') {
      event.preventDefault();
      send({ type: input.shift ? 'prev-account' : 'next-account' });
      return;
    }

    if (ctrl && !input.shift && !input.alt && /^[1-9]$/.test(key)) {
      event.preventDefault();
      send({ type: 'select-index', index: Number(key) - 1 });
      return;
    }

    if (!isMainRenderer) {
      if ((ctrl && !input.shift && key === 'r') || key === 'f5') {
        event.preventDefault();
        webContents.reload();
        return;
      }
      if (input.alt && key === 'arrowleft' && webContents.navigationHistory.canGoBack()) {
        event.preventDefault();
        webContents.navigationHistory.goBack();
        return;
      }
      if (input.alt && key === 'arrowright' && webContents.navigationHistory.canGoForward()) {
        event.preventDefault();
        webContents.navigationHistory.goForward();
        return;
      }
    }
  });
}

function zoomActivePage(deltaOrZero) {
  const entry = accountViews.get(getTargetAccountId());
  if (!entry || entry.view.webContents.isDestroyed()) return;
  const wc = entry.view.webContents;
  const next = deltaOrZero === 0
    ? 1
    : Math.min(2, Math.max(0.5, Number(((entry.userZoomFactor || wc.getZoomFactor()) + deltaOrZero).toFixed(2))));
  entry.userZoomFactor = next;
  entry.zoomFactor = next;
  if (!gridMode) wc.setZoomFactor(next);
  else layoutViews();
  broadcastState();
}

function attachContextMenu(wc, accountId) {
  wc.on('context-menu', (_event, params) => {
    const template = [];

    if (params.selectionText && params.selectionText.trim()) {
      const parsed = parseResetTime(params.selectionText);
      if (parsed) {
        template.push(
          {
            label: `Set cooldown until ${parsed.label}`,
            accelerator: 'CmdOrCtrl+Shift+L',
            click: () => {
              const acct = getAccount(accountId);
              store.setCooldown(accountId, parsed.until);
              broadcastState();
              if (acct) {
                emitEvent({
                  type: 'cooldown-set',
                  accountId,
                  accountName: acct.name,
                  label: parsed.label
                });
              }
            }
          },
          { type: 'separator' }
        );
      } else {
        template.push(
          {
            label: 'Set rate-limit cooldown...',
            accelerator: 'CmdOrCtrl+Shift+L',
            click: () => {
              if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.focus();
              emitEvent({ type: 'open-cooldown-modal', accountId, prefillText: params.selectionText.trim() });
            }
          },
          { type: 'separator' }
        );
      }

      template.push(
        {
          label: 'Send selection to Scratchpad',
          click: () => {
            const current = store.getState().scratchpadText || '';
            const addition = params.selectionText.trim();
            const next = current ? `${current}\n\n${addition}` : addition;
            store.setUIState({ scratchpadText: next, scratchpadOpen: true });
            layoutViews();
            broadcastState();
          }
        },
        { type: 'separator' }
      );
    }

    if (params.linkURL) {
      template.push(
        { label: 'Open link in default browser', click: () => shell.openExternal(params.linkURL) },
        { label: 'Copy link address', click: () => clipboard.writeText(params.linkURL) },
        { type: 'separator' }
      );
    }

    if (params.isEditable) {
      template.push(
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'selectAll' }
      );
    } else if (params.selectionText) {
      template.push({ role: 'copy' }, { role: 'selectAll' });
    }

    template.push(
      { type: 'separator' },
      { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Reload', click: () => wc.reload() },
      { type: 'separator' },
      { label: 'Inspect element', click: () => wc.inspectElement(params.x, params.y) }
    );

    Menu.buildFromTemplate(template).popup({ window: mainWindow });
  });
}

function configureSession(partitionName) {
  const ses = session.fromPartition(partitionName);
  ses.setUserAgent(getCleanUserAgent());
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set([
      'clipboard-read',
      'clipboard-sanitized-write',
      'media',
      'notifications',
      'fullscreen',
      'display-capture'
    ]);
    callback(allowed.has(permission));
  });
  return ses;
}

function ensureAccountView(account) {
  if (accountViews.has(account.id)) {
    const existing = accountViews.get(account.id);
    existing.lastActiveAt = Date.now();
    return existing;
  }

  const ses = configureSession(account.partition);
  const view = new WebContentsView({
    webPreferences: {
      session: ses,
      preload: path.join(__dirname, 'viewPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false
    }
  });

  if (typeof view.setBorderRadius === 'function') {
    view.setBorderRadius(VIEW_CORNER_RADIUS);
  }

  const wc = view.webContents;
  const cleanUA = getCleanUserAgent();
  wc.setUserAgent(cleanUA);

  const entry = {
    view,
    wcId: wc.id,
    url: account.url,
    title: account.name,
    loading: true,
    canGoBack: false,
    canGoForward: false,
    zoomFactor: 1,
    userZoomFactor: 1,
    working: false,
    workStartedAt: 0,
    lastActiveAt: Date.now(),
    unread: null,
    justDoneUntil: 0,
    initialLoadDone: false
  };

  accountViews.set(account.id, entry);
  wcToAccount.set(wc.id, account.id);
  sortViewsPinnedFirst();
  mainWindow.contentView.addChildView(view);

  const syncNavState = () => {
    if (wc.isDestroyed()) return;
    entry.url = wc.getURL() || entry.url;
    entry.canGoBack = wc.navigationHistory.canGoBack();
    entry.canGoForward = wc.navigationHistory.canGoForward();
    entry.zoomFactor = wc.getZoomFactor();
    broadcastState();
  };

  wc.on('focus', () => {
    entry.lastActiveAt = Date.now();
    if (focusedAccountId !== account.id) {
      focusedAccountId = account.id;
      if (entry.unread) {
        entry.unread = null;
        updateAttention();
      }
      broadcastState();
    }
  });

  wc.on('did-start-loading', () => {
    entry.loading = true;
    broadcastState();
  });

  wc.on('did-stop-loading', () => {
    entry.loading = false;
    if (!entry.initialLoadDone) {
      setTimeout(() => { entry.initialLoadDone = true; }, 3000);
    }
    syncNavState();
  });

  wc.on('did-navigate', () => {
    entry.working = false;
    syncNavState();
  });
  wc.on('did-navigate-in-page', syncNavState);

  wc.on('page-title-updated', (_e, title) => {
    const previous = entry.title;
    entry.title = title || account.name;
    const isVisible = store.getState().activeAccountId === account.id || splitAccountId === account.id;
    if (
      !isVisible &&
      entry.initialLoadDone &&
      !entry.working &&
      !entry.unread &&
      previous &&
      title &&
      previous !== title
    ) {
      entry.unread = 'updated';
    }
    broadcastState();
  });

  wc.setWindowOpenHandler((details) => {
    if (isAuthOrAppUrl(details.url, account)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 540,
          height: 700,
          autoHideMenuBar: true,
          backgroundColor: '#0e0e11',
          webPreferences: {
            session: ses,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
          }
        }
      };
    }
    if (/^https?:\/\//i.test(details.url)) shell.openExternal(details.url);
    return { action: 'deny' };
  });

  wc.on('did-create-window', (childWin) => {
    childWin.webContents.setUserAgent(cleanUA);
  });

  attachShortcuts(wc, false);
  attachContextMenu(wc, account.id);

  wc.loadURL(account.url).catch((err) => {
    console.error(`Failed loading ${account.url}:`, err.message);
  });

  return entry;
}

function destroyAccountView(accountId) {
  const entry = accountViews.get(accountId);
  if (!entry) return;
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.contentView.removeChildView(entry.view);
    }
    if (!entry.view.webContents.isDestroyed()) {
      entry.view.webContents.close({ waitForBeforeUnload: false });
    }
  } catch (err) {
    console.error('Error destroying view:', err);
  }
  wcToAccount.delete(entry.wcId);
  accountViews.delete(accountId);
  if (splitAccountId === accountId) splitAccountId = null;
}

function selectAccount(accountId) {
  const account = getAccount(accountId);
  if (!account) {
    store.setUIState({ activeAccountId: null });
    gridMode = false;
    splitAccountId = null;
    focusedAccountId = null;
    layoutViews();
    updateAttention();
    broadcastState();
    return buildPublicState();
  }

  // Clicking a specific account exits Grid Mode cleanly and focuses that single view
  if (gridMode) {
    gridMode = false;
    splitAccountId = null;
  }

  if (splitAccountId && splitAccountId === account.id) {
    const entry = ensureAccountView(account);
    entry.unread = null;
    entry.lastActiveAt = Date.now();
    focusedAccountId = account.id;
    layoutViews();
    updateAttention();
    broadcastState();
    return buildPublicState();
  }

  store.setUIState({ activeAccountId: account.id });
  const entry = ensureAccountView(account);
  entry.unread = null;
  entry.lastActiveAt = Date.now();
  focusedAccountId = account.id;
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function openGridMode(accountIds = null) {
  splitAccountId = null;
  gridMode = true;
  gridPage = 0;

  if (Array.isArray(accountIds) && accountIds.length > 0) {
    gridSource = 'custom';
    gridCustomIds = [...accountIds];
  } else if (accountViews.size >= 2) {
    gridSource = 'open';
  } else {
    gridSource = 'one-each';
  }

  ensureVisibleGridViews();
  const { pageIds } = getGridPageState();
  if (!store.getState().activeAccountId && pageIds[0]) {
    store.setUIState({ activeAccountId: pageIds[0] });
  }
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function setGridOptions(opts = {}) {
  if (opts.source !== undefined) {
    gridSource = opts.source;
    gridPage = 0;
  }
  if (opts.perPage !== undefined && [2, 4, 6].includes(Number(opts.perPage))) {
    gridPerPage = Number(opts.perPage);
    gridPage = 0;
  }
  if (typeof opts.freeOnly === 'boolean') {
    gridFreeOnly = opts.freeOnly;
    gridPage = 0;
  }
  if (typeof opts.page === 'number') {
    const totalPages = Math.max(1, Math.ceil(getAllGridPoolIds().length / gridPerPage));
    gridPage = Math.max(0, Math.min(totalPages - 1, Math.round(opts.page)));
  }

  gridMode = true;
  splitAccountId = null;
  ensureVisibleGridViews();
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function closeGridMode(focusAccountId = null) {
  gridMode = false;
  if (focusAccountId && getAccount(focusAccountId)) {
    return selectAccount(focusAccountId);
  }
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function toggleGridMode() {
  if (gridMode) return closeGridMode();
  return openGridMode();
}

function openAllInGrid(modeOrProvider = 'one-each') {
  gridFreeOnly = modeOrProvider === 'free';
  gridSource = modeOrProvider === 'free' ? 'all' : modeOrProvider;
  gridPage = 0;
  gridMode = true;
  splitAccountId = null;
  ensureVisibleGridViews();
  const { pageIds } = getGridPageState();
  if (!store.getState().activeAccountId && pageIds[0]) {
    store.setUIState({ activeAccountId: pageIds[0] });
  }
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function openSplitView(accountId) {
  gridMode = false;
  const data = store.getState();
  const target = getAccount(accountId);
  if (!target) return buildPublicState();

  if (!data.activeAccountId) return selectAccount(target.id);
  if (target.id === data.activeAccountId) return buildPublicState();

  const entry = ensureAccountView(target);
  entry.unread = null;
  entry.lastActiveAt = Date.now();
  splitAccountId = target.id;
  focusedAccountId = target.id;
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function closeSplitView() {
  splitAccountId = null;
  focusedAccountId = store.getState().activeAccountId;
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function toggleSplitView() {
  if (splitAccountId) return closeSplitView();
  const data = store.getState();
  const tabs = Array.from(accountViews.keys()).filter((id) => id !== data.activeAccountId);
  const candidate = tabs[0] || data.accounts.find((a) => a.id !== data.activeAccountId)?.id;
  if (candidate) return openSplitView(candidate);
  return buildPublicState();
}

function swapSplitView() {
  const activeId = store.getState().activeAccountId;
  if (!splitAccountId || !activeId) return buildPublicState();
  const prevSplit = splitAccountId;
  splitAccountId = activeId;
  store.setUIState({ activeAccountId: prevSplit });
  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function closeTab(accountId) {
  const ids = Array.from(accountViews.keys());
  const idx = ids.indexOf(accountId);
  const wasActive = store.getState().activeAccountId === accountId;
  const wasSplit = splitAccountId === accountId;
  destroyAccountView(accountId);

  if (gridMode) {
    if (accountViews.size <= 1) {
      gridMode = false;
      const lastId = Array.from(accountViews.keys())[0] || null;
      if (lastId) return selectAccount(lastId);
      store.setUIState({ activeAccountId: null });
      focusedAccountId = null;
    } else if (wasActive) {
      const nextId = Array.from(accountViews.keys())[0] || null;
      store.setUIState({ activeAccountId: nextId });
      focusedAccountId = nextId;
    }
    layoutViews();
    updateAttention();
    broadcastState();
    return buildPublicState();
  }

  if (wasSplit) {
    splitAccountId = null;
    focusedAccountId = store.getState().activeAccountId;
  } else if (wasActive) {
    if (splitAccountId && accountViews.has(splitAccountId)) {
      const promoted = splitAccountId;
      splitAccountId = null;
      return selectAccount(promoted);
    }
    const remaining = Array.from(accountViews.keys());
    const nextId = remaining[idx] || remaining[idx - 1] || null;
    if (nextId) return selectAccount(nextId);
    store.setUIState({ activeAccountId: null });
    focusedAccountId = null;
  }

  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function loadWorkspace(workspaceId) {
  const ws = (store.getState().workspaces || []).find((w) => w.id === workspaceId);
  if (!ws) return buildPublicState();

  const desiredSet = new Set(ws.tabs || []);
  for (const id of Array.from(accountViews.keys())) {
    if (!desiredSet.has(id) && !store.isPinned(id)) {
      destroyAccountView(id);
    }
  }

  for (const id of ws.tabs || []) {
    const acct = getAccount(id);
    if (acct) ensureAccountView(acct);
  }

  splitRatio = typeof ws.splitRatio === 'number' ? ws.splitRatio : 0.5;
  splitAccountId = null;

  const activeTarget = ws.activeAccountId && getAccount(ws.activeAccountId)
    ? ws.activeAccountId
    : (ws.tabs || []).find((id) => getAccount(id)) || null;

  if (activeTarget) {
    selectAccount(activeTarget);
  }
  if (ws.splitAccountId && ws.splitAccountId !== activeTarget && getAccount(ws.splitAccountId)) {
    openSplitView(ws.splitAccountId);
  }

  layoutViews();
  updateAttention();
  broadcastState();
  return buildPublicState();
}

function showAndFocusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  layoutViews();
}

function toggleWindowFromHotkey() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide();
  } else {
    showAndFocusMainWindow();
  }
}

function syncGlobalHotkey() {
  try {
    globalShortcut.unregister(GLOBAL_HOTKEY);
    if (getSettings().globalHotkey !== false) {
      globalShortcut.register(GLOBAL_HOTKEY, toggleWindowFromHotkey);
    }
  } catch (err) {
    console.error('Global hotkey registration failed:', err);
  }
}

function createTray() {
  if (tray) return;
  try {
    const icon = nativeImage.createFromPath(ICON_ICO);
    tray = new Tray(icon);
    tray.setToolTip('mimind');
    tray.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
      else showAndFocusMainWindow();
    });

    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Show mimind', click: () => showAndFocusMainWindow() },
      {
        label: 'Jump to next ready tab',
        click: () => {
          showAndFocusMainWindow();
          jumpToNextReady();
        }
      },
      { type: 'separator' },
      { label: 'Quit mimind', click: () => { isQuitting = true; app.quit(); } }
    ]));
  } catch (err) {
    console.error('Tray creation failed:', err);
  }
}

function ensureStartMenuShortcut() {
  if (process.platform !== 'win32' || app.isPackaged) return;
  try {
    const lnkPath = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'mimind.lnk');
    const appPath = app.getAppPath();
    shell.writeShortcutLink(lnkPath, fs.existsSync(lnkPath) ? 'replace' : 'create', {
      target: process.execPath,
      args: `"${appPath}"`,
      cwd: appPath,
      description: 'mimind',
      icon: ICON_ICO,
      iconIndex: 0,
      appUserModelId: APP_ID
    });
  } catch (err) {
    console.error('Could not create Start Menu shortcut:', err);
  }
}

function createMainWindow() {
  const data = store.getState();
  const bounds = data.windowBounds || { width: 1400, height: 900 };
  const zoom = getUiZoom();

  mainWindow = new BrowserWindow({
    width: Math.max(960, bounds.width || 1400),
    height: Math.max(640, bounds.height || 900),
    minWidth: 820,
    minHeight: 560,
    center: true,
    title: 'mimind',
    icon: ICON_ICO,
    show: true,
    backgroundColor: '#0e0e11',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0e0e11',
      symbolColor: '#8e8e98',
      height: Math.max(28, Math.round(TOP_BAR_HEIGHT * zoom))
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.on('page-title-updated', (e) => e.preventDefault());

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    applyUiZoom();
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && getSettings().closeToTray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  attachShortcuts(mainWindow.webContents, true);

  mainWindow.on('resize', () => {
    layoutViews();
    const [width, height] = mainWindow.getSize();
    store.setUIState({ windowBounds: { width, height } });
  });

  mainWindow.on('maximize', () => setTimeout(layoutViews, 50));
  mainWindow.on('unmaximize', () => setTimeout(layoutViews, 50));

  mainWindow.on('focus', () => {
    mainWindow.flashFrame(false);
    const activeEntry = accountViews.get(store.getState().activeAccountId);
    if (activeEntry && activeEntry.unread) activeEntry.unread = null;
    const splitEntry = splitAccountId ? accountViews.get(splitAccountId) : null;
    if (splitEntry && splitEntry.unread) splitEntry.unread = null;
    updateAttention();
    broadcastState();
  });

  mainWindow.webContents.on('did-finish-load', () => {
    applyUiZoom();
    const currentState = store.getState();
    // Pre-open pinned tabs cleanly
    for (const pid of currentState.pinnedTabIds || []) {
      const pinnedAcct = getAccount(pid);
      if (pinnedAcct) ensureAccountView(pinnedAcct);
    }
    if (currentState.activeAccountId) {
      const active = getAccount(currentState.activeAccountId);
      if (active) {
        ensureAccountView(active);
        focusedAccountId = active.id;
      }
    }
    layoutViews();
    updateAttention();
    broadcastState();
  });

  mainWindow.on('closed', () => {
    accountViews.clear();
    wcToAccount.clear();
    splitAccountId = null;
    mainWindow = null;
  });
}

function registerIpc() {
  ipcMain.handle('hub:getState', () => buildPublicState());

  ipcMain.on('mimind:activity', (e, payload) => {
    const accountId = wcToAccount.get(e.sender.id);
    if (!accountId) return;
    const entry = accountViews.get(accountId);
    if (!entry) return;

    const working = Boolean(payload && payload.working);
    if (working === entry.working) return;

    if (getSettings().detectActivity === false) {
      entry.working = false;
      return;
    }

    entry.working = working;
    entry.lastActiveAt = Date.now();
    if (working) {
      entry.workStartedAt = Date.now();
      entry.justDoneUntil = 0;
      if (entry.unread === 'updated') entry.unread = null;
      broadcastState();
      return;
    }

    if (payload && payload.reason === 'unload') {
      broadcastState();
      return;
    }

    handleWorkFinished(accountId);
  });

  // Auto-detected rate-limit banner from tab preload
  ipcMain.on('mimind:limitDetected', (e, payload) => {
    if (getSettings().autoDetectLimits === false) return;
    const accountId = wcToAccount.get(e.sender.id);
    const account = getAccount(accountId);
    if (!account) return;
    if (account.cooldownUntil && account.cooldownUntil > Date.now()) return;

    const parsed = parseResetTime(payload && payload.text);
    if (!parsed) return;

    emitEvent({
      type: 'limit-detected',
      accountId: account.id,
      accountName: account.name,
      provider: account.provider,
      until: parsed.until,
      label: parsed.label
    });
  });

  ipcMain.handle('account:select', (_e, id) => selectAccount(id));

  ipcMain.handle('account:add', (_e, payload) => {
    const account = store.addAccount(payload);
    return selectAccount(account.id);
  });

  ipcMain.handle('account:bulkAdd', (_e, payload) => {
    const created = store.bulkAddAccounts(payload);
    if (!store.getState().activeAccountId && created.length > 0) {
      return selectAccount(created[0].id);
    }
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:update', (_e, id, updates) => {
    const prev = getAccount(id);
    const prevUrl = prev ? prev.url : null;
    const updated = store.updateAccount(id, updates);
    if (updated && prevUrl !== updated.url && accountViews.has(id)) {
      accountViews.get(id).view.webContents.loadURL(updated.url).catch(() => {});
    }
    updateAttention();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:delete', async (_e, id) => {
    const target = getAccount(id);
    destroyAccountView(id);
    store.deleteAccount(id);

    if (target) {
      try {
        await session.fromPartition(target.partition).clearStorageData();
      } catch (err) {
        console.error('Failed clearing deleted account storage:', err);
      }
    }

    const nextActiveId = store.getState().activeAccountId;
    if (nextActiveId) {
      const nextAccount = getAccount(nextActiveId);
      if (nextAccount) ensureAccountView(nextAccount);
    }
    layoutViews();
    updateAttention();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:reorder', (_e, orderedIds) => {
    store.reorderAccounts(orderedIds);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:unload', (_e, id) => closeTab(id));

  ipcMain.handle('account:unloadInactive', () => {
    const activeId = store.getState().activeAccountId;
    for (const id of Array.from(accountViews.keys())) {
      if (id !== activeId && id !== splitAccountId && !store.isPinned(id)) {
        destroyAccountView(id);
      }
    }
    layoutViews();
    updateAttention();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:clearSession', async (_e, id) => {
    const account = getAccount(id);
    if (!account) return buildPublicState();

    const ses = session.fromPartition(account.partition);
    await ses.clearStorageData();
    await ses.clearCache();

    const entry = accountViews.get(id);
    if (entry && !entry.view.webContents.isDestroyed()) {
      entry.view.webContents.loadURL(account.url).catch(() => {});
    }
    broadcastState();
    return buildPublicState();
  });

  // Cooldowns
  ipcMain.handle('cooldown:set', (_e, id, untilMs) => {
    const acct = store.setCooldown(id, untilMs);
    broadcastState();
    if (acct && acct.cooldownUntil) {
      return { ok: true, label: formatResetLabel(acct.cooldownUntil), state: buildPublicState() };
    }
    return { ok: true, state: buildPublicState() };
  });

  ipcMain.handle('cooldown:fromText', (_e, id, text) => {
    const parsed = parseResetTime(text);
    if (!parsed) return { ok: false };
    store.setCooldown(id, parsed.until);
    broadcastState();
    return { ok: true, until: parsed.until, label: parsed.label, state: buildPublicState() };
  });

  ipcMain.handle('cooldown:clear', (_e, id) => {
    store.setCooldown(id, null);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('cooldown:nextAvailable', (_e, provider) => jumpToNextAvailable(provider));
  ipcMain.handle('cooldown:captureSelection', () => captureSelectionCooldown());

  // Tabs, Reorder, Pins & Split View
  ipcMain.handle('tab:close', (_e, id) => closeTab(id));
  ipcMain.handle('tab:nextReady', () => jumpToNextReady());

  ipcMain.handle('tab:reorder', (_e, orderedIds) => {
    const next = new Map();
    for (const id of orderedIds || []) {
      if (accountViews.has(id)) next.set(id, accountViews.get(id));
    }
    for (const [id, entry] of accountViews.entries()) {
      if (!next.has(id)) next.set(id, entry);
    }
    accountViews.clear();
    for (const [id, entry] of next.entries()) accountViews.set(id, entry);
    sortViewsPinnedFirst();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('tab:togglePin', (_e, id) => {
    const acct = getAccount(id);
    if (!acct) return buildPublicState();
    const pinned = store.togglePin(id);
    if (pinned) ensureAccountView(acct);
    sortViewsPinnedFirst();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('split:open', (_e, id) => (id ? openSplitView(id) : toggleSplitView()));
  ipcMain.handle('split:close', () => closeSplitView());
  ipcMain.handle('split:swap', () => swapSplitView());
  ipcMain.handle('split:setRatio', (_e, ratio) => {
    splitRatio = Math.min(0.75, Math.max(0.25, Number(ratio) || 0.5));
    layoutViews();
    broadcastState();
    return { splitRatio };
  });

  ipcMain.handle('grid:toggle', () => toggleGridMode());
  ipcMain.handle('grid:open', (_e, ids) => openGridMode(ids));
  ipcMain.handle('grid:close', (_e, focusId) => closeGridMode(focusId));
  ipcMain.handle('grid:openAll', (_e, modeOrProvider) => openAllInGrid(modeOrProvider));
  ipcMain.handle('grid:setOptions', (_e, opts) => setGridOptions(opts));

  ipcMain.handle('ui:moreMenu', () => {
    if (!mainWindow) return;
    const data = store.getState();
    const targetId = getTargetAccountId();
    const acct = getAccount(targetId);
    const entry = targetId ? accountViews.get(targetId) : null;
    const hasSplit = Boolean(splitAccountId && splitAccountId !== data.activeAccountId);

    const template = [
      {
        label: hasSplit ? 'Close split view' : 'Split view (2 side-by-side)',
        accelerator: 'CmdOrCtrl+\\',
        click: () => toggleSplitView()
      },
      {
        label: data.scratchpadOpen ? 'Hide Scratchpad' : 'Open Scratchpad',
        accelerator: 'CmdOrCtrl+Shift+D',
        click: () => {
          store.setUIState({ scratchpadOpen: !data.scratchpadOpen });
          layoutViews();
          broadcastState();
        }
      },
      {
        label: 'Prompt snippets...',
        accelerator: 'CmdOrCtrl+Shift+P',
        click: () => {
          mainWindow.webContents.focus();
          mainWindow.webContents.send('hub:shortcut', { type: 'open-snippets' });
        }
      },
      { type: 'separator' },
      {
        label: 'Next available profile',
        accelerator: 'CmdOrCtrl+Shift+N',
        click: () => jumpToNextAvailable()
      },
      {
        label: 'Open 1 of each in Grid',
        click: () => openAllInGrid('one-each')
      },
      { type: 'separator' },
      {
        label: 'Zoom page in',
        accelerator: 'CmdOrCtrl+=',
        enabled: Boolean(entry),
        click: () => zoomActivePage(0.1)
      },
      {
        label: 'Zoom page out',
        accelerator: 'CmdOrCtrl+-',
        enabled: Boolean(entry),
        click: () => zoomActivePage(-0.1)
      },
      {
        label: 'Reset page zoom',
        accelerator: 'CmdOrCtrl+0',
        enabled: Boolean(entry),
        click: () => zoomActivePage(0)
      },
      { type: 'separator' },
      {
        label: 'Open current URL in default browser',
        enabled: Boolean(entry && entry.url),
        click: () => entry && entry.url && shell.openExternal(entry.url)
      },
      {
        label: acct ? `Sign out / clear cookies (${acct.name})` : 'Sign out / clear cookies',
        enabled: Boolean(acct),
        click: () => acct && emitEvent({ type: 'confirm-clear-session', accountId: acct.id })
      }
    ];

    Menu.buildFromTemplate(template).popup({ window: mainWindow });
  });

  ipcMain.handle('tab:contextMenu', (_e, accountId) => {
    const account = getAccount(accountId);
    if (!account || !mainWindow) return;
    const entry = accountViews.get(accountId);
    const currentUrl = (entry && entry.url) || account.url;
    const isSplitTarget = splitAccountId === accountId;
    const isPrimary = store.getState().activeAccountId === accountId;
    const isPinned = store.isPinned(accountId);

    const template = [
      { label: 'Reload', enabled: Boolean(entry), click: () => entry && entry.view.webContents.reload() },
      {
        label: 'Back to start page',
        enabled: Boolean(entry),
        click: () => entry && entry.view.webContents.loadURL(account.url).catch(() => {})
      },
      { label: 'Copy URL', click: () => clipboard.writeText(currentUrl) },
      { label: 'Open in default browser', click: () => shell.openExternal(currentUrl) },
      { type: 'separator' },
      {
        label: isPinned ? 'Unpin tab' : 'Pin tab',
        click: () => {
          store.togglePin(accountId);
          sortViewsPinnedFirst();
          broadcastState();
        }
      },
      isSplitTarget
        ? { label: 'Close split view', click: () => closeSplitView() }
        : { label: 'Open in split view', enabled: !isPrimary, click: () => openSplitView(accountId) },
      {
        label: account.cooldownUntil && account.cooldownUntil > Date.now()
          ? 'Clear cooldown'
          : 'Set rate-limit cooldown...',
        click: () => {
          if (account.cooldownUntil && account.cooldownUntil > Date.now()) {
            store.setCooldown(accountId, null);
            broadcastState();
          } else {
            emitEvent({ type: 'open-cooldown-modal', accountId, prefillText: '' });
          }
        }
      },
      { label: 'Rename profile...', click: () => emitEvent({ type: 'edit-account', accountId }) },
      { type: 'separator' },
      {
        label: 'Close tab (keeps login)',
        accelerator: 'CmdOrCtrl+W',
        enabled: !isPinned,
        click: () => closeTab(accountId)
      },
      {
        label: 'Close other unpinned tabs',
        enabled: accountViews.size > 1,
        click: () => {
          splitAccountId = null;
          for (const id of Array.from(accountViews.keys())) {
            if (id !== accountId && !store.isPinned(id)) destroyAccountView(id);
          }
          selectAccount(accountId);
        }
      }
    ];

    Menu.buildFromTemplate(template).popup({ window: mainWindow });
  });

  // Scratchpad
  ipcMain.handle('scratchpad:set', (_e, payload) => {
    const next = {};
    if (typeof payload.open === 'boolean') next.scratchpadOpen = payload.open;
    if (typeof payload.text === 'string') next.scratchpadText = payload.text;
    if (typeof payload.width === 'number') {
      next.scratchpadWidth = Math.min(480, Math.max(220, Math.round(payload.width)));
    }
    store.setUIState(next);
    if ('scratchpadOpen' in next || 'scratchpadWidth' in next) {
      layoutViews();
      broadcastState();
    }
    return { ok: true };
  });

  // Workspaces
  ipcMain.handle('workspace:save', (_e, name) => {
    const data = store.getState();
    const openTabs = Array.from(accountViews.keys());
    const tabs = openTabs.length > 0 ? openTabs : (data.activeAccountId ? [data.activeAccountId] : []);
    store.saveWorkspace({
      name,
      tabs,
      activeAccountId: data.activeAccountId,
      splitAccountId,
      splitRatio
    });
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('workspace:load', (_e, id) => loadWorkspace(id));

  ipcMain.handle('workspace:delete', (_e, id) => {
    store.deleteWorkspace(id);
    broadcastState();
    return buildPublicState();
  });

  // Snippets
  ipcMain.handle('snippet:add', (_e, payload) => {
    store.addSnippet(payload);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('snippet:update', (_e, id, updates) => {
    store.updateSnippet(id, updates);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('snippet:delete', (_e, id) => {
    store.deleteSnippet(id);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('snippet:insert', (_e, snippetId, submit = false) => {
    const snippet = (store.getState().snippets || []).find((s) => s.id === snippetId);
    if (!snippet) return { ok: false };
    clipboard.writeText(snippet.content);
    const targetId = getTargetAccountId();
    const entry = targetId ? accountViews.get(targetId) : null;
    if (entry && !entry.view.webContents.isDestroyed()) {
      entry.view.webContents.send('mimind:injectPrompt', { text: snippet.content, submit: Boolean(submit) });
      entry.view.webContents.focus();
      return { ok: true, injected: true };
    }
    return { ok: true, injected: false };
  });

  // Broadcast prompt
  ipcMain.handle('broadcast:send', (_e, payload) => {
    const accountIds = Array.isArray(payload?.accountIds) ? payload.accountIds : [];
    const text = String(payload?.text || '').trim();
    if (!text || accountIds.length === 0) return { ok: false, count: 0 };

    let sent = 0;
    for (const id of accountIds) {
      const acct = getAccount(id);
      if (!acct) continue;
      const alreadyLoaded = accountViews.has(id);
      const entry = ensureAccountView(acct);
      const wc = entry.view.webContents;

      const fire = () => {
        if (!wc.isDestroyed()) wc.send('mimind:injectPrompt', { text, submit: true });
      };

      if (alreadyLoaded && !entry.loading) fire();
      else wc.once('did-stop-loading', () => setTimeout(fire, 1200));
      sent += 1;
    }

    if (payload && payload.openInGrid && accountIds.length >= 2) {
      openGridMode(accountIds);
    } else if (!store.getState().activeAccountId && accountIds[0]) {
      selectAccount(accountIds[0]);
    } else {
      layoutViews();
      broadcastState();
    }
    return { ok: true, count: sent };
  });

  // Categories
  ipcMain.handle('category:add', (_e, payload) => {
    const category = store.addCategory(payload);
    if (payload && payload.createInitialAccount !== false) {
      const acct = store.addAccount({ provider: category.id });
      return selectAccount(acct.id);
    }
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('category:update', (_e, id, updates) => {
    store.updateCategory(id, updates);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('category:delete', async (_e, id) => {
    const { removedAccounts } = store.deleteCategory(id);
    for (const acct of removedAccounts) {
      destroyAccountView(acct.id);
      try {
        await session.fromPartition(acct.partition).clearStorageData();
      } catch {}
    }

    const nextActiveId = store.getState().activeAccountId;
    if (nextActiveId) {
      const nextAccount = getAccount(nextActiveId);
      if (nextAccount) ensureAccountView(nextAccount);
    }
    layoutViews();
    updateAttention();
    broadcastState();
    return buildPublicState();
  });

  // Settings, UI Zoom & Backup
  ipcMain.handle('settings:update', (_e, partial) => {
    store.updateSettings(partial);
    if (partial && partial.detectActivity === false) {
      for (const entry of accountViews.values()) entry.working = false;
    }
    if (partial && 'globalHotkey' in partial) syncGlobalHotkey();
    if (partial && 'uiZoom' in partial) applyUiZoom();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('ui:zoom', (_e, deltaOrFactor) => adjustUiZoom(deltaOrFactor));

  ipcMain.handle('settings:testNotification', () => {
    showDesktopNotification(
      'mimind alerts are on',
      'You will be notified when an AI finishes or a cooldown resets.',
      store.getState().activeAccountId
    );
    if (getSettings().sound) emitEvent({ type: 'chime' });
  });

  ipcMain.handle('backup:export', async () => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export mimind backup',
      defaultPath: 'mimind-backup.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(res.filePath, JSON.stringify(store.exportBackup(), null, 2), 'utf8');
    return { ok: true, filePath: res.filePath };
  });

  ipcMain.handle('backup:import', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import mimind backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePaths || !res.filePaths[0]) return { ok: false, canceled: true };
    try {
      const raw = fs.readFileSync(res.filePaths[0], 'utf8');
      const parsed = JSON.parse(raw);
      store.importBackup(parsed);
      applyUiZoom();
      syncGlobalHotkey();
      broadcastState();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // Navigation
  const targetEntry = () => accountViews.get(getTargetAccountId());

  ipcMain.handle('nav:back', () => {
    const entry = targetEntry();
    if (entry && entry.view.webContents.navigationHistory.canGoBack()) {
      entry.view.webContents.navigationHistory.goBack();
    }
  });

  ipcMain.handle('nav:forward', () => {
    const entry = targetEntry();
    if (entry && entry.view.webContents.navigationHistory.canGoForward()) {
      entry.view.webContents.navigationHistory.goForward();
    }
  });

  ipcMain.handle('nav:reload', () => {
    const entry = targetEntry();
    if (entry) entry.view.webContents.reload();
  });

  ipcMain.handle('nav:home', () => {
    const account = getAccount(getTargetAccountId());
    const entry = targetEntry();
    if (account && entry) entry.view.webContents.loadURL(account.url).catch(() => {});
  });

  ipcMain.handle('nav:openExternal', () => {
    const entry = targetEntry();
    if (entry && entry.url) shell.openExternal(entry.url);
  });

  ipcMain.handle('nav:zoom', (_e, payload) => {
    if (typeof payload === 'object' && payload !== null && typeof payload.factor === 'number') {
      const entry = targetEntry();
      if (!entry) return;
      const next = Math.min(2, Math.max(0.5, Number(payload.factor.toFixed(2))));
      entry.view.webContents.setZoomFactor(next);
      entry.zoomFactor = next;
      broadcastState();
      return;
    }
    zoomActivePage(payload);
  });

  ipcMain.handle('ui:setSidebarState', (_e, payload) => {
    const next = {};
    if (typeof payload.sidebarCollapsed === 'boolean') next.sidebarCollapsed = payload.sidebarCollapsed;
    if (typeof payload.sidebarWidth === 'number') {
      next.sidebarWidth = Math.min(380, Math.max(200, Math.round(payload.sidebarWidth)));
    }
    store.setUIState(next);
    layoutViews();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('ui:setFilterProvider', (_e, provider) => {
    store.setUIState({ filterProvider: provider || 'all' });
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('ui:setModalOpen', (_e, isOpen) => {
    modalOpen = Boolean(isOpen);
    layoutViews();
    return { modalOpen };
  });
}

app.setAppUserModelId(APP_ID);

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.whenReady().then(() => {
  app.userAgentFallback = getCleanUserAgent();
  store = new Store();
  try {
    badgeImage = nativeImage.createFromPath(BADGE_PNG);
  } catch {
    badgeImage = null;
  }
  ensureStartMenuShortcut();
  createTray();
  syncGlobalHotkey();
  startBackgroundTimers();
  registerIpc();
  createMainWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
