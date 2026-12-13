(() => {
  let state = null;
  let searchQuery = '';
  let openModalId = null;
  let switcherSelectedIdx = 0;
  let switcherFiltered = [];
  let confirmCallback = null;
  let dragAccountId = null;
  let dragTabId = null;
  let selectedCatColor = '#A855F7';
  const collapsedCategories = new Set();
  const broadcastSelected = new Set();

  const els = {
    titlebarLeft: document.getElementById('titlebar-left'),
    sidebar: document.getElementById('sidebar'),
    sidebarResizer: document.getElementById('sidebar-resizer'),
    btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
    btnSidebarAdd: document.getElementById('btn-sidebar-add'),
    searchInput: document.getElementById('sidebar-search-input'),
    btnQuickSwitch: document.getElementById('btn-quick-switch'),
    workspaceChips: document.getElementById('workspace-chips'),
    btnSaveWorkspace: document.getElementById('btn-save-workspace'),
    accountList: document.getElementById('account-list'),
    btnNewCategory: document.getElementById('btn-new-category'),
    btnBulkAdd: document.getElementById('btn-bulk-add'),
    btnSleepInactive: document.getElementById('btn-sleep-inactive'),
    btnSettings: document.getElementById('btn-settings'),
    ramCountText: document.getElementById('ram-count-text'),

    btnUiZoomOut: document.getElementById('btn-ui-zoom-out'),
    btnUiZoomReset: document.getElementById('btn-ui-zoom-reset'),
    btnUiZoomIn: document.getElementById('btn-ui-zoom-in'),

    tabs: document.getElementById('tabs'),
    btnNewTab: document.getElementById('btn-new-tab'),
    btnReady: document.getElementById('btn-ready'),
    readyLabel: document.getElementById('ready-label'),

    btnBack: document.getElementById('btn-back'),
    btnForward: document.getElementById('btn-forward'),
    btnReload: document.getElementById('btn-reload'),
    btnZoomReset: document.getElementById('btn-zoom-reset'),
    btnGrid: document.getElementById('btn-grid'),
    btnBroadcast: document.getElementById('btn-broadcast'),
    btnCooldown: document.getElementById('btn-cooldown'),
    btnMore: document.getElementById('btn-more'),
    stageWrap: document.getElementById('workspace-canvas'),
    stage: document.getElementById('stage'),
    gridShell: document.getElementById('grid-shell'),
    gridSourcePills: document.getElementById('grid-source-pills'),
    gridPager: document.getElementById('grid-pager'),
    btnGridPrev: document.getElementById('btn-grid-prev'),
    btnGridNext: document.getElementById('btn-grid-next'),
    gridPageLabel: document.getElementById('grid-page-label'),
    gridOffpageDot: document.getElementById('grid-offpage-dot'),
    btnGridFree: document.getElementById('btn-grid-free'),
    gridDensity: document.getElementById('grid-density'),
    btnGridExit: document.getElementById('btn-grid-exit'),
    gridOverlay: document.getElementById('grid-overlay'),
    splitResizer: document.getElementById('split-resizer'),

    scratchpad: document.getElementById('scratchpad'),
    scratchpadResizer: document.getElementById('scratchpad-resizer'),
    scratchpadInput: document.getElementById('scratchpad-input'),
    scratchpadStats: document.getElementById('scratchpad-stats'),
    btnScratchpadCopy: document.getElementById('btn-scratchpad-copy'),
    btnScratchpadClear: document.getElementById('btn-scratchpad-clear'),
    btnScratchpadClose: document.getElementById('btn-scratchpad-close'),

    emptyBtnGrid: document.getElementById('empty-btn-grid'),
    emptyBtnAdd: document.getElementById('empty-btn-add'),
    emptyBtnCategory: document.getElementById('empty-btn-category'),

    contextMenu: document.getElementById('context-menu'),

    modalAccount: document.getElementById('modal-account'),
    modalAccountTitle: document.getElementById('modal-account-title'),
    formAccount: document.getElementById('form-account'),
    fieldAccountId: document.getElementById('field-account-id'),
    providerPicker: document.getElementById('provider-picker'),
    fieldName: document.getElementById('field-name'),
    fieldNote: document.getElementById('field-note'),
    fieldUrl: document.getElementById('field-url'),

    modalCategory: document.getElementById('modal-category'),
    modalCategoryTitle: document.getElementById('modal-category-title'),
    formCategory: document.getElementById('form-category'),
    catFieldId: document.getElementById('cat-field-id'),
    catPresetsWrap: document.getElementById('cat-presets-wrap'),
    catPresets: document.getElementById('cat-presets'),
    catFieldName: document.getElementById('cat-field-name'),
    catFieldUrl: document.getElementById('cat-field-url'),
    catColorSwatches: document.getElementById('cat-color-swatches'),
    catInitialWrap: document.getElementById('cat-initial-wrap'),
    catCreateInitial: document.getElementById('cat-create-initial'),
    btnSaveCategory: document.getElementById('btn-save-category'),

    modalWorkspace: document.getElementById('modal-workspace'),
    formWorkspace: document.getElementById('form-workspace'),
    workspaceNameInput: document.getElementById('workspace-name-input'),
    workspaceSummaryHint: document.getElementById('workspace-summary-hint'),

    modalBulk: document.getElementById('modal-bulk'),
    formBulk: document.getElementById('form-bulk'),
    bulkProviderPicker: document.getElementById('bulk-provider-picker'),
    bulkCount: document.getElementById('bulk-count'),
    bulkPrefix: document.getElementById('bulk-prefix'),

    modalCooldown: document.getElementById('modal-cooldown'),
    cooldownModalTitle: document.getElementById('cooldown-modal-title'),
    formCooldown: document.getElementById('form-cooldown'),
    cooldownAccountId: document.getElementById('cooldown-account-id'),
    cooldownPresets: document.getElementById('cooldown-presets'),
    cooldownTextInput: document.getElementById('cooldown-text-input'),
    btnClearCooldown: document.getElementById('btn-clear-cooldown'),

    modalSnippets: document.getElementById('modal-snippets'),
    snippetSearch: document.getElementById('snippet-search'),
    btnNewSnippet: document.getElementById('btn-new-snippet'),
    snippetList: document.getElementById('snippet-list'),
    formSnippet: document.getElementById('form-snippet'),
    snippetId: document.getElementById('snippet-id'),
    snippetTitle: document.getElementById('snippet-title'),
    snippetContent: document.getElementById('snippet-content'),
    btnCancelSnippet: document.getElementById('btn-cancel-snippet'),

    modalBroadcast: document.getElementById('modal-broadcast'),
    formBroadcast: document.getElementById('form-broadcast'),
    broadcastTargets: document.getElementById('broadcast-targets'),
    broadcastSelectedCount: document.getElementById('broadcast-selected-count'),
    broadcastPrompt: document.getElementById('broadcast-prompt'),
    broadcastOpenGrid: document.getElementById('broadcast-open-grid'),

    modalSettings: document.getElementById('modal-settings'),
    settingsZoomPills: document.getElementById('settings-zoom-pills'),
    settingsSleepPills: document.getElementById('settings-sleep-pills'),
    btnExportBackup: document.getElementById('btn-export-backup'),
    btnImportBackup: document.getElementById('btn-import-backup'),
    btnTestNotify: document.getElementById('btn-test-notify'),

    modalSwitcher: document.getElementById('modal-switcher'),
    switcherInput: document.getElementById('switcher-input'),
    switcherResults: document.getElementById('switcher-results'),

    modalConfirm: document.getElementById('modal-confirm'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    confirmOkBtn: document.getElementById('confirm-ok-btn'),

    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text'),
    toastAction: document.getElementById('toast-action')
  };

  let audioCtx = null;
  function playDoneChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      [659.25, 987.77].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.085);

        gain.gain.setValueAtTime(0.0001, now + i * 0.085);
        gain.gain.exponentialRampToValueAtTime(0.065, now + i * 0.085 + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.28);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.3);
      });
    } catch {}
  }

  let toastTimer = null;
  let toastActionHandler = null;
  function showToast(message, actionLabel = null, onAction = null, duration = 2200) {
    els.toastText.textContent = message;
    if (actionLabel && onAction) {
      els.toastAction.textContent = actionLabel;
      els.toastAction.classList.remove('hidden');
      toastActionHandler = onAction;
      duration = Math.max(duration, 5500);
    } else {
      els.toastAction.classList.add('hidden');
      toastActionHandler = null;
    }
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
      toastActionHandler = null;
    }, duration);
  }

  els.toastAction.addEventListener('click', async () => {
    const fn = toastActionHandler;
    els.toast.classList.add('hidden');
    toastActionHandler = null;
    if (fn) await fn();
  });

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatRemaining(untilMs) {
    const diff = (untilMs || 0) - Date.now();
    if (diff <= 0) return null;
    const totalMins = Math.ceil(diff / 60000);
    if (totalMins < 60) return `${totalMins}m`;
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (hrs >= 24) {
      const days = Math.floor(hrs / 24);
      const remHrs = hrs % 24;
      return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
    }
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }

  function getCategory(id) {
    if (!state || !state.categories) {
      return { id: 'custom', label: 'Custom', defaultUrl: 'https://claude.ai', color: '#A855F7', icon: 'custom' };
    }
    return state.categories.find((c) => c.id === id) || state.categories[0];
  }

  function getAccount(id) {
    if (!state || !state.accounts) return null;
    return state.accounts.find((a) => a.id === id) || null;
  }

  function isPinned(id) {
    return Boolean(state && Array.isArray(state.pinnedTabIds) && state.pinnedTabIds.includes(id));
  }

  function getCategoryGlyph(cat, size = 13) {
    const color = cat.color || '#A855F7';
    if (cat.icon === 'claude' || cat.id === 'claude') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
        <g stroke="${color}" stroke-width="2" stroke-linecap="round">
          <path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>
        </g>
      </svg>`;
    }
    if (cat.icon === 'gemini' || cat.id === 'gemini') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}">
        <path d="M12 2c.9 5.5 4.5 9.1 10 10-5.5.9-9.1 4.5-10 10-.9-5.5-4.5-9.1-10-10 5.5-.9 9.1-4.5 10-10z"/>
      </svg>`;
    }
    if (cat.icon === 'chatgpt' || cat.id === 'chatgpt') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}">
        <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07zm-9.02 12.61a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.64zM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.6 3.86-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.68 8.11v-5.68a.79.79 0 0 0-.4-.69zm2.01-3.02-.14-.09-4.78-2.78a.78.78 0 0 0-.78 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.69zM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68zm1.1-2.36 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5z"/>
      </svg>`;
    }
    return `<span class="cat-dot" style="background:${color};width:7px;height:7px;"></span>`;
  }

  function getVisibleAccounts() {
    if (!state) return [];
    const q = searchQuery.trim().toLowerCase();
    return state.accounts.filter((a) => {
      if (!q) return true;
      const cat = getCategory(a.provider);
      return (
        a.name.toLowerCase().includes(q) ||
        (a.note || '').toLowerCase().includes(q) ||
        cat.label.toLowerCase().includes(q)
      );
    });
  }

  // Context Menu
  function hideContextMenu() {
    els.contextMenu.classList.add('hidden');
    els.contextMenu.innerHTML = '';
  }

  function showContextMenu(x, y, items) {
    hideContextMenu();
    for (const item of items) {
      if (item.gap) {
        const g = document.createElement('div');
        g.className = 'ctx-gap';
        els.contextMenu.appendChild(g);
        continue;
      }
      const btn = document.createElement('button');
      btn.className = 'ctx-item' + (item.danger ? ' danger' : '');
      btn.innerHTML = `${item.icon || ''}<span>${escapeHtml(item.label)}</span>`;
      btn.addEventListener('click', async () => {
        hideContextMenu();
        await item.action();
      });
      els.contextMenu.appendChild(btn);
    }

    els.contextMenu.classList.remove('hidden');
    const sidebarRect = els.sidebar.getBoundingClientRect();
    const menuRect = els.contextMenu.getBoundingClientRect();
    const maxRight = sidebarRect.width > 0 ? sidebarRect.right - 6 : window.innerWidth - 10;
    const clampedX = Math.max(8, Math.min(x, maxRight - menuRect.width));
    const clampedY = Math.max(46, Math.min(y, window.innerHeight - menuRect.height - 10));
    els.contextMenu.style.left = `${clampedX}px`;
    els.contextMenu.style.top = `${clampedY}px`;
  }

  const ICONS = {
    plus: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    folder: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>',
    layers: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="11" height="11" rx="2"/><path d="M9 19h9a2 2 0 0 0 2-2V9"/></svg>',
    split: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M12 4v16"/></svg>',
    grid: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg>',
    pin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 4h6l1 6 3 2v2H5v-2l3-2 1-6z"/></svg>',
    clock: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v4.5l3 2"/></svg>',
    edit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    moon: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    logout: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>',
    trash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>'
  };

  // Modals
  const ALL_MODALS = [
    'modal-account',
    'modal-category',
    'modal-workspace',
    'modal-bulk',
    'modal-cooldown',
    'modal-snippets',
    'modal-broadcast',
    'modal-settings',
    'modal-switcher',
    'modal-confirm'
  ];

  async function openModal(modalId) {
    hideContextMenu();
    await closeAllModals(false);
    openModalId = modalId;
    document.getElementById(modalId).classList.remove('hidden');
    await window.hubAPI.setModalOpen(true);
  }

  async function closeAllModals(notifyMain = true) {
    for (const id of ALL_MODALS) {
      document.getElementById(id).classList.add('hidden');
    }
    openModalId = null;
    confirmCallback = null;
    if (notifyMain) await window.hubAPI.setModalOpen(false);
  }

  function openConfirm({ title, message, okLabel = 'Confirm', onConfirm }) {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOkBtn.textContent = okLabel;
    confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  function renderCategoryPicker(container, selectedId, onSelect) {
    container.innerHTML = '';
    if (!state) return;
    for (const cat of state.categories) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-pill' + (cat.id === selectedId ? ' active' : '');
      btn.dataset.provider = cat.id;
      btn.innerHTML = `<span class="cat-dot" style="background:${cat.color}"></span><span>${escapeHtml(cat.label)}</span>`;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.choice-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (onSelect) onSelect(cat);
      });
      container.appendChild(btn);
    }
  }

  function getSelectedChoice(container) {
    const active = container.querySelector('.choice-pill.active');
    return active ? active.dataset.provider : state?.categories?.[0]?.id || 'claude';
  }

  function openAddAccountModal(defaultProviderId) {
    const cat =
      (defaultProviderId && state.categories.find((c) => c.id === defaultProviderId)) ||
      state.categories[0];
    const count = state.accounts.filter((a) => a.provider === cat.id).length;

    els.modalAccountTitle.textContent = 'New profile';
    els.fieldAccountId.value = '';
    els.fieldName.value = `${cat.label} ${count + 1}`;
    els.fieldNote.value = '';
    els.fieldUrl.value = cat.defaultUrl;

    renderCategoryPicker(els.providerPicker, cat.id, (picked) => {
      if (!els.fieldAccountId.value) {
        const nextNum = state.accounts.filter((a) => a.provider === picked.id).length + 1;
        els.fieldName.value = `${picked.label} ${nextNum}`;
        els.fieldUrl.value = picked.defaultUrl;
      }
    });

    openModal('modal-account');
    setTimeout(() => els.fieldName.select(), 20);
  }

  function openEditAccountModal(account) {
    els.modalAccountTitle.textContent = 'Edit profile';
    els.fieldAccountId.value = account.id;
    els.fieldName.value = account.name;
    els.fieldNote.value = account.note || '';
    els.fieldUrl.value = account.url;
    renderCategoryPicker(els.providerPicker, account.provider);
    openModal('modal-account');
    setTimeout(() => els.fieldName.select(), 20);
  }

  function renderColorSwatches(activeColor) {
    selectedCatColor = activeColor || '#A855F7';
    els.catColorSwatches.innerHTML = '';
    const colors = (state && state.colors) || ['#D97757', '#5B9BF8', '#10B981', '#A855F7', '#F43F5E', '#F59E0B', '#22D3EE'];
    for (const color of colors) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch' + (color.toLowerCase() === selectedCatColor.toLowerCase() ? ' active' : '');
      btn.style.background = color;
      btn.addEventListener('click', () => {
        selectedCatColor = color;
        els.catColorSwatches.querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
      els.catColorSwatches.appendChild(btn);
    }
  }

  function openNewCategoryModal() {
    els.modalCategoryTitle.textContent = 'New category';
    els.btnSaveCategory.textContent = 'Create';
    els.catFieldId.value = '';
    els.catFieldName.value = '';
    els.catFieldUrl.value = '';
    els.catCreateInitial.checked = true;
    els.catPresetsWrap.classList.remove('hidden');
    els.catInitialWrap.classList.remove('hidden');
    renderColorSwatches('#A855F7');

    els.catPresets.innerHTML = '';
    for (const preset of state.presets || []) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-pill';
      btn.innerHTML = `<span class="cat-dot" style="background:${preset.color}"></span><span>${escapeHtml(preset.label)}</span>`;
      btn.addEventListener('click', () => {
        els.catFieldName.value = preset.label;
        els.catFieldUrl.value = preset.defaultUrl;
        renderColorSwatches(preset.color);
      });
      els.catPresets.appendChild(btn);
    }

    openModal('modal-category');
    setTimeout(() => els.catFieldName.focus(), 20);
  }

  function openEditCategoryModal(cat) {
    els.modalCategoryTitle.textContent = 'Edit category';
    els.btnSaveCategory.textContent = 'Save';
    els.catFieldId.value = cat.id;
    els.catFieldName.value = cat.label;
    els.catFieldUrl.value = cat.defaultUrl;
    els.catPresetsWrap.classList.add('hidden');
    els.catInitialWrap.classList.add('hidden');
    renderColorSwatches(cat.color);
    openModal('modal-category');
    setTimeout(() => els.catFieldName.select(), 20);
  }

  function openSaveWorkspaceModal() {
    if (!state) return;
    const openCount = (state.tabs || []).length;
    const hasSplit = Boolean(state.splitAccountId);
    els.workspaceNameInput.value = '';
    els.workspaceSummaryHint.textContent = hasSplit
      ? `Saves ${openCount} open tab${openCount === 1 ? '' : 's'} and your current side-by-side split layout.`
      : `Saves your ${openCount} currently open tab${openCount === 1 ? '' : 's'}.`;
    openModal('modal-workspace');
    setTimeout(() => els.workspaceNameInput.focus(), 20);
  }

  function openBulkAddModal(defaultProviderId) {
    const cat =
      (defaultProviderId && state.categories.find((c) => c.id === defaultProviderId)) ||
      state.categories[0];

    renderCategoryPicker(els.bulkProviderPicker, cat.id);
    els.bulkCount.value = 10;
    els.bulkPrefix.value = '';
    document.querySelectorAll('.quick-counts .choice-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.count === '10');
    });
    openModal('modal-bulk');
  }

  function openCooldownModal(accountId, prefillText = '') {
    const account = getAccount(accountId || state?.focusedAccountId || state?.activeAccountId);
    if (!account) return;
    els.cooldownAccountId.value = account.id;
    els.cooldownModalTitle.textContent = `Cooldown for ${account.name}`;
    els.cooldownTextInput.value = prefillText || '';
    const hasCooldown = Boolean(account.cooldownUntil && account.cooldownUntil > Date.now());
    els.btnClearCooldown.classList.toggle('hidden', !hasCooldown);
    openModal('modal-cooldown');
    setTimeout(() => els.cooldownTextInput.focus(), 20);
  }

  function openSnippetsModal() {
    els.snippetSearch.value = '';
    els.formSnippet.classList.add('hidden');
    renderSnippetList();
    openModal('modal-snippets');
    setTimeout(() => els.snippetSearch.focus(), 20);
  }

  function renderSnippetList() {
    if (!state) return;
    const q = els.snippetSearch.value.trim().toLowerCase();
    const list = (state.snippets || []).filter(
      (s) => !q || s.title.toLowerCase().includes(q) || s.content.toLowerCase().includes(q)
    );

    els.snippetList.innerHTML = '';
    if (list.length === 0) {
      els.snippetList.innerHTML = '<div class="empty-list-hint">No snippets yet. Click New to save reusable instructions.</div>';
      return;
    }

    for (const snip of list) {
      const card = document.createElement('div');
      card.className = 'snippet-item';
      card.innerHTML = `
        <div class="snippet-head">
          <span class="snippet-title">${escapeHtml(snip.title)}</span>
          <div class="snippet-actions">
            <button type="button" class="snippet-btn primary btn-snip-insert">Insert</button>
            <button type="button" class="snippet-btn btn-snip-send">Send</button>
            <button type="button" class="snippet-btn btn-snip-edit">Edit</button>
            <button type="button" class="snippet-btn danger btn-snip-del">Del</button>
          </div>
        </div>
        <div class="snippet-preview">${escapeHtml(snip.content)}</div>
      `;

      card.querySelector('.btn-snip-insert').addEventListener('click', async () => {
        await closeAllModals();
        const res = await window.hubAPI.insertSnippet(snip.id, false);
        showToast(res && res.injected ? `Inserted "${snip.title}"` : `Copied "${snip.title}" to clipboard`);
      });

      card.querySelector('.btn-snip-send').addEventListener('click', async () => {
        await closeAllModals();
        await window.hubAPI.insertSnippet(snip.id, true);
        showToast(`Sent "${snip.title}"`);
      });

      card.querySelector('.btn-snip-edit').addEventListener('click', () => {
        els.snippetId.value = snip.id;
        els.snippetTitle.value = snip.title;
        els.snippetContent.value = snip.content;
        els.formSnippet.classList.remove('hidden');
        els.snippetTitle.focus();
      });

      card.querySelector('.btn-snip-del').addEventListener('click', async () => {
        await window.hubAPI.deleteSnippet(snip.id);
        renderSnippetList();
      });

      els.snippetList.appendChild(card);
    }
  }

  function openBroadcastModal() {
    if (!state) return;
    broadcastSelected.clear();

    const openTabs = state.tabs || [];
    if (openTabs.length >= 2) {
      openTabs.forEach((id) => broadcastSelected.add(id));
    } else {
      const now = Date.now();
      for (const cat of state.categories) {
        const pick =
          state.accounts.find((a) => a.provider === cat.id && (!a.cooldownUntil || a.cooldownUntil <= now)) ||
          state.accounts.find((a) => a.provider === cat.id);
        if (pick) broadcastSelected.add(pick.id);
      }
    }

    renderBroadcastTargets();
    els.broadcastPrompt.value = '';
    openModal('modal-broadcast');
    setTimeout(() => els.broadcastPrompt.focus(), 20);
  }

  function renderBroadcastTargets() {
    if (!state) return;
    els.broadcastTargets.innerHTML = '';
    const now = Date.now();

    for (const acct of state.accounts) {
      const cat = getCategory(acct.provider);
      const isSelected = broadcastSelected.has(acct.id);
      const onCooldown = Boolean(acct.cooldownUntil && acct.cooldownUntil > now);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-pill' + (isSelected ? ' active' : '');
      if (onCooldown && !isSelected) btn.style.opacity = '0.5';
      btn.innerHTML = `<span class="cat-dot" style="background:${acct.color || cat.color}"></span><span>${escapeHtml(acct.name)}</span>`;
      btn.addEventListener('click', () => {
        if (broadcastSelected.has(acct.id)) broadcastSelected.delete(acct.id);
        else broadcastSelected.add(acct.id);
        renderBroadcastTargets();
      });
      els.broadcastTargets.appendChild(btn);
    }

    els.broadcastSelectedCount.textContent = `${broadcastSelected.size} selected`;
  }

  function openSettingsModal() {
    syncSettingsControls();
    openModal('modal-settings');
  }

  function syncSettingsControls() {
    if (!state || !state.settings) return;
    document.querySelectorAll('.switch[data-setting]').forEach((input) => {
      input.checked = Boolean(state.settings[input.dataset.setting]);
    });
    const currentZoom = Number(state.settings.uiZoom || 1);
    els.settingsZoomPills.querySelectorAll('.choice-pill').forEach((btn) => {
      btn.classList.toggle('active', Math.abs(Number(btn.dataset.zoom) - currentZoom) < 0.02);
    });
    const currentSleep = Number(state.settings.autoSleepMinutes || 0);
    els.settingsSleepPills.querySelectorAll('.choice-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.sleep) === currentSleep);
    });
  }

  function openQuickSwitcher() {
    if (openModalId === 'modal-switcher') {
      closeAllModals();
      return;
    }
    els.switcherInput.value = '';
    switcherSelectedIdx = 0;
    renderSwitcherResults();
    openModal('modal-switcher');
    setTimeout(() => els.switcherInput.focus(), 20);
  }

  function renderSwitcherResults() {
    if (!state) return;
    const q = els.switcherInput.value.trim().toLowerCase();
    const metaMap = state.viewMeta || {};

    switcherFiltered = state.accounts.filter((a) => {
      if (!q) return true;
      const cat = getCategory(a.provider);
      return (
        a.name.toLowerCase().includes(q) ||
        (a.note || '').toLowerCase().includes(q) ||
        cat.label.toLowerCase().includes(q)
      );
    });

    if (switcherSelectedIdx >= switcherFiltered.length) {
      switcherSelectedIdx = Math.max(0, switcherFiltered.length - 1);
    }

    els.switcherResults.innerHTML = '';
    if (switcherFiltered.length === 0) {
      els.switcherResults.innerHTML = '<div class="empty-list-hint">No matching profiles</div>';
      return;
    }

    switcherFiltered.forEach((account, idx) => {
      const cat = getCategory(account.provider);
      const vm = metaMap[account.id];
      const rem = formatRemaining(account.cooldownUntil);
      let statusHtml = '';
      if (vm && vm.working) {
        statusHtml = '<span class="row-badge working"><span class="work-spinner" style="--spin-color:#93c5fd"></span>Working</span>';
      } else if (vm && vm.unread === 'done') {
        statusHtml = '<span class="row-badge ready">Ready</span>';
      } else if (vm && vm.unread === 'updated') {
        statusHtml = '<span class="row-badge updated">New</span>';
      } else if (rem) {
        statusHtml = `<span class="row-badge cooldown">${rem}</span>`;
      }

      const row = document.createElement('div');
      row.className = 'switcher-row' + (idx === switcherSelectedIdx ? ' selected' : '');
      row.innerHTML = `
        <div class="switcher-left">
          <span class="cat-icon-slot">${getCategoryGlyph(cat, 13)}</span>
          <div>
            <div class="switcher-name">${escapeHtml(account.name)}</div>
            ${account.note ? `<div class="switcher-sub">${escapeHtml(account.note)}</div>` : ''}
          </div>
        </div>
        <div class="acct-right">
          ${statusHtml}
          <span class="switcher-cat">${escapeHtml(cat.label)}</span>
        </div>
      `;
      row.addEventListener('click', async () => {
        await closeAllModals();
        await window.hubAPI.selectAccount(account.id);
      });
      els.switcherResults.appendChild(row);
    });
  }

  async function quickAddProfileInCategory(cat) {
    collapsedCategories.delete(cat.id);
    await window.hubAPI.addAccount({ provider: cat.id });
    showToast(`Added ${cat.label} profile`);
  }

  function openCategoryContextMenu(x, y, cat) {
    const items = [
      { label: `Open all ${cat.label} in grid`, icon: ICONS.grid, action: () => window.hubAPI.openAllInGrid(cat.id) },
      { label: `New ${cat.label} profile`, icon: ICONS.plus, action: () => quickAddProfileInCategory(cat) },
      { label: `Bulk add ${cat.label}`, icon: ICONS.layers, action: () => openBulkAddModal(cat.id) },
      { gap: true },
      { label: 'Edit category', icon: ICONS.edit, action: () => openEditCategoryModal(cat) },
      { label: 'New category', icon: ICONS.folder, action: () => openNewCategoryModal() }
    ];

    if (state.categories.length > 1) {
      items.push({ gap: true });
      items.push({
        label: `Delete ${cat.label}`,
        icon: ICONS.trash,
        danger: true,
        action: () => {
          const count = state.accounts.filter((a) => a.provider === cat.id).length;
          openConfirm({
            title: `Delete ${cat.label}`,
            message: count > 0
              ? `Remove "${cat.label}" and its ${count} profile${count === 1 ? '' : 's'}?`
              : `Remove "${cat.label}"?`,
            okLabel: 'Delete',
            onConfirm: async () => {
              await window.hubAPI.deleteCategory(cat.id);
              showToast(`Deleted ${cat.label}`);
            }
          });
        }
      });
    }

    showContextMenu(x, y, items);
  }

  function openAccountContextMenu(x, y, account, isLoaded) {
    const cat = getCategory(account.provider);
    const hasCooldown = Boolean(account.cooldownUntil && account.cooldownUntil > Date.now());
    const isSplitTarget = state.splitAccountId === account.id;
    const isPrimary = state.activeAccountId === account.id;
    const pinned = isPinned(account.id);

    const items = [];

    if (!isPrimary) {
      items.push({
        label: isSplitTarget ? 'Close split view' : 'Open in split view',
        icon: ICONS.split,
        action: () => (isSplitTarget ? window.hubAPI.closeSplit() : window.hubAPI.openSplit(account.id))
      });
    }

    items.push(
      {
        label: pinned ? 'Unpin tab' : 'Pin tab',
        icon: ICONS.pin,
        action: async () => {
          await window.hubAPI.togglePin(account.id);
          showToast(pinned ? `Unpinned ${account.name}` : `Pinned ${account.name}`);
        }
      },
      {
        label: hasCooldown ? 'Clear cooldown' : 'Set rate-limit cooldown...',
        icon: ICONS.clock,
        action: async () => {
          if (hasCooldown) {
            await window.hubAPI.clearCooldown(account.id);
            showToast(`Cleared cooldown on ${account.name}`);
          } else {
            openCooldownModal(account.id);
          }
        }
      },
      { label: 'Edit profile', icon: ICONS.edit, action: () => openEditAccountModal(account) },
      { label: `New ${cat.label} profile`, icon: ICONS.plus, action: () => quickAddProfileInCategory(cat) }
    );

    if (isLoaded && !pinned) {
      items.push({
        label: 'Close tab (keeps login)',
        icon: ICONS.moon,
        action: async () => {
          await window.hubAPI.closeTab(account.id);
          showToast(`Closed ${account.name}`);
        }
      });
    }

    items.push(
      {
        label: 'Sign out / clear cookies',
        icon: ICONS.logout,
        action: () => {
          openConfirm({
            title: 'Clear session',
            message: `Clear cookies for "${account.name}"? Other profiles remain signed in.`,
            okLabel: 'Clear',
            onConfirm: async () => {
              await window.hubAPI.clearSession(account.id);
              showToast(`Cleared ${account.name}`);
            }
          });
        }
      },
      { gap: true },
      { label: 'New profile', icon: ICONS.plus, action: () => openAddAccountModal(account.provider) },
      { label: 'New category', icon: ICONS.folder, action: () => openNewCategoryModal() },
      { gap: true },
      {
        label: 'Delete profile',
        icon: ICONS.trash,
        danger: true,
        action: () => {
          openConfirm({
            title: 'Delete profile',
            message: `Remove "${account.name}" and delete its isolated session?`,
            okLabel: 'Delete',
            onConfirm: async () => {
              await window.hubAPI.deleteAccount(account.id);
              showToast(`Deleted ${account.name}`);
            }
          });
        }
      }
    );

    showContextMenu(x, y, items);
  }

  function openEmptyAreaContextMenu(x, y) {
    showContextMenu(x, y, [
      { label: 'Open 1 of each in grid', icon: ICONS.grid, action: () => window.hubAPI.openAllInGrid('one-each') },
      { label: 'Open all free in grid', icon: ICONS.grid, action: () => window.hubAPI.openAllInGrid('free') },
      { gap: true },
      { label: 'New profile', icon: ICONS.plus, action: () => openAddAccountModal() },
      { label: 'Bulk add profiles', icon: ICONS.layers, action: () => openBulkAddModal() },
      { label: 'New category', icon: ICONS.folder, action: () => openNewCategoryModal() },
      { label: 'Save current workspace', icon: ICONS.pin, action: () => openSaveWorkspaceModal() },
      { gap: true },
      {
        label: 'Close idle tabs',
        icon: ICONS.moon,
        action: async () => {
          await window.hubAPI.unloadInactive();
          showToast('Closed idle tabs');
        }
      }
    ]);
  }

  // Render Top Tab Strip (with Drag-to-Reorder & Pinned Tabs)
  function renderTabStrip() {
    if (!state) return;
    const tabs = state.tabs || [];
    const metaMap = state.viewMeta || {};
    const hasSplit = Boolean(state.splitAccountId && state.splitAccountId !== state.activeAccountId);
    els.tabs.innerHTML = '';

    for (const id of tabs) {
      const account = getAccount(id);
      if (!account) continue;
      const cat = getCategory(account.provider);
      const vm = metaMap[id] || {};
      const isPrimary = id === state.activeAccountId;
      const isSplit = hasSplit && id === state.splitAccountId;
      const pinned = isPinned(id);
      const rem = formatRemaining(account.cooldownUntil);
      const accent = account.color || cat.color || '#f2f2f5';

      const classes = ['tab'];
      if (isPrimary) classes.push('active');
      else if (isSplit) classes.push('split-active');
      if (pinned) classes.push('pinned');
      if (vm.working) classes.push('working');
      else if (vm.unread === 'done') classes.push('ready');
      else if (vm.unread === 'updated') classes.push('updated');
      if (rem) classes.push('cooldown');

      const tab = document.createElement('div');
      tab.className = classes.join(' ');
      tab.style.setProperty('--tab-accent', accent);
      tab.draggable = true;
      tab.dataset.id = id;
      tab.title = vm.title && vm.title !== account.name ? `${account.name}: ${vm.title}` : account.name;

      let iconHtml;
      if (vm.working || vm.loading) {
        iconHtml = `<span class="work-spinner" style="--spin-color:${vm.working ? accent : '#a1a1aa'}"></span>`;
      } else {
        iconHtml = getCategoryGlyph(cat, 13);
      }

      let splitBadge = '';
      if (hasSplit && isPrimary) splitBadge = '<span class="tab-split-tag">L</span>';
      else if (hasSplit && isSplit) splitBadge = '<span class="tab-split-tag">R</span>';

      let tagHtml = '';
      if (!vm.working && vm.unread === 'done') {
        tagHtml = '<span class="tab-status-tag done">Ready</span>';
      } else if (!vm.working && vm.unread === 'updated') {
        tagHtml = '<span class="tab-status-tag updated">New</span>';
      } else if (!vm.working && (isPrimary || isSplit) && vm.justDone) {
        tagHtml = '<span class="tab-status-tag just-done">Done</span>';
      } else if (!vm.working && rem) {
        tagHtml = `<span class="tab-status-tag cooldown tabular">${rem}</span>`;
      }

      tab.innerHTML = `
        <span class="tab-icon">${iconHtml}</span>
        <span class="tab-label">${escapeHtml(account.name)}</span>
        ${pinned ? '<span class="tab-pin-dot" title="Pinned tab"></span>' : ''}
        ${splitBadge}
        ${tagHtml}
        <button class="tab-close" type="button" title="Close tab (Ctrl+W)" aria-label="Close tab">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      `;

      tab.addEventListener('click', (e) => {
        if (e.target.closest('.tab-close')) return;
        window.hubAPI.selectAccount(id);
      });

      tab.addEventListener('dblclick', (e) => {
        if (e.target.closest('.tab-close')) return;
        openEditAccountModal(account);
      });

      tab.addEventListener('auxclick', (e) => {
        if (e.button === 1 && !pinned) {
          e.preventDefault();
          window.hubAPI.closeTab(id);
        }
      });

      tab.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        window.hubAPI.tabContextMenu(id);
      });

      tab.querySelector('.tab-close').addEventListener('click', (e) => {
        e.stopPropagation();
        if (!pinned) window.hubAPI.closeTab(id);
      });

      // Drag-to-reorder open tabs
      tab.addEventListener('dragstart', () => { dragTabId = id; });
      tab.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (dragTabId && dragTabId !== id) tab.classList.add('drag-over');
      });
      tab.addEventListener('dragleave', () => tab.classList.remove('drag-over'));
      tab.addEventListener('drop', (e) => {
        e.preventDefault();
        tab.classList.remove('drag-over');
        if (!dragTabId || dragTabId === id) return;
        const ids = [...(state.tabs || [])];
        const fromIdx = ids.indexOf(dragTabId);
        const toIdx = ids.indexOf(id);
        if (fromIdx === -1 || toIdx === -1) return;
        ids.splice(fromIdx, 1);
        ids.splice(toIdx, 0, dragTabId);
        dragTabId = null;
        window.hubAPI.reorderTabs(ids);
      });

      els.tabs.appendChild(tab);
      if (isPrimary) {
        requestAnimationFrame(() => tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      }
    }

    let unreadReady = 0;
    let unreadUpdated = 0;
    for (const id of tabs) {
      const vm = metaMap[id];
      if (vm && vm.unread === 'done') unreadReady += 1;
      else if (vm && vm.unread === 'updated') unreadUpdated += 1;
    }

    if (unreadReady > 0) {
      els.readyLabel.textContent = `${unreadReady} ready`;
      els.btnReady.classList.remove('hidden');
    } else if (unreadUpdated > 0) {
      els.readyLabel.textContent = `${unreadUpdated} updated`;
      els.btnReady.classList.remove('hidden');
    } else {
      els.btnReady.classList.add('hidden');
    }
  }

  function renderWorkspaces() {
    if (!state) return;
    els.workspaceChips.innerHTML = '';
    for (const ws of state.workspaces || []) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ws-chip';
      chip.title = `Load "${ws.name}" (${(ws.tabs || []).length} tabs). Right-click to delete.`;
      chip.textContent = ws.name;
      chip.addEventListener('click', async () => {
        await window.hubAPI.loadWorkspace(ws.id);
        showToast(`Loaded "${ws.name}"`);
      });
      chip.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showContextMenu(e.clientX, e.clientY, [
          {
            label: `Load "${ws.name}"`,
            icon: ICONS.layers,
            action: () => window.hubAPI.loadWorkspace(ws.id)
          },
          {
            label: `Delete "${ws.name}"`,
            icon: ICONS.trash,
            danger: true,
            action: async () => {
              await window.hubAPI.deleteWorkspace(ws.id);
              showToast(`Deleted "${ws.name}"`);
            }
          }
        ]);
      });
      els.workspaceChips.appendChild(chip);
    }
  }

  function createAccountRow(account, cat, loadedSet, metaMap) {
    const isActive = account.id === state.activeAccountId;
    const isSplit = Boolean(state.splitAccountId && state.splitAccountId === account.id);
    const isLoaded = loadedSet.has(account.id);
    const vm = metaMap[account.id] || {};
    const rem = formatRemaining(account.cooldownUntil);
    const accent = account.color || cat.color || '#f2f2f5';

    const classes = ['account-row'];
    if (isActive) classes.push('active');
    else if (isSplit) classes.push('split-active');
    if (vm.working) classes.push('state-working');
    else if (vm.unread === 'done') classes.push('state-ready');
    else if (vm.unread === 'updated') classes.push('state-updated');
    if (rem) classes.push('state-cooldown');

    const row = document.createElement('div');
    row.className = classes.join(' ');
    row.style.setProperty('--row-accent', accent);
    row.draggable = true;
    row.dataset.id = account.id;
    row.title = rem
      ? `${account.name} (cooldown ${rem} left)`
      : account.note
        ? `${account.name} (${account.note})`
        : account.name;

    let statusBadge = '';
    if (vm.working) {
      statusBadge = `<span class="row-badge working"><span class="work-spinner" style="--spin-color:${accent}"></span>Working</span>`;
    } else if (vm.unread === 'done') {
      statusBadge = '<span class="row-badge ready">Ready</span>';
    } else if (vm.unread === 'updated') {
      statusBadge = '<span class="row-badge updated">New</span>';
    } else if ((isActive || isSplit) && vm.justDone) {
      statusBadge = '<span class="row-badge ready">Done</span>';
    } else if (rem) {
      statusBadge = `<span class="row-badge cooldown">${rem}</span>`;
    } else if (isSplit) {
      statusBadge = '<span class="row-badge split">Split</span>';
    } else if (isLoaded) {
      statusBadge = '<span class="live-indicator" title="Open tab"></span>';
    }

    row.innerHTML = `
      <div class="acct-text">
        <div class="acct-name">${escapeHtml(account.name)}</div>
        ${account.note ? `<div class="acct-note">${escapeHtml(account.note)}</div>` : ''}
      </div>
      <div class="acct-right">
        ${statusBadge}
        <button class="row-more-btn" title="Profile actions">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>
          </svg>
        </button>
      </div>
    `;

    row.addEventListener('click', (e) => {
      if (e.target.closest('.row-more-btn')) return;
      hideContextMenu();
      window.hubAPI.selectAccount(account.id);
    });

    row.querySelector('.row-more-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      openAccountContextMenu(rect.left, rect.bottom + 4, account, isLoaded);
    });

    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openAccountContextMenu(e.clientX, e.clientY, account, isLoaded);
    });

    row.addEventListener('dragstart', () => { dragAccountId = account.id; });
    row.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dragAccountId && dragAccountId !== account.id) row.classList.add('drag-over');
    });
    row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      row.classList.remove('drag-over');
      if (!dragAccountId || dragAccountId === account.id) return;
      const ids = state.accounts.map((a) => a.id);
      const fromIdx = ids.indexOf(dragAccountId);
      const toIdx = ids.indexOf(account.id);
      if (fromIdx === -1 || toIdx === -1) return;
      ids.splice(fromIdx, 1);
      ids.splice(toIdx, 0, dragAccountId);
      dragAccountId = null;
      window.hubAPI.reorderAccounts(ids);
    });

    return row;
  }

  function renderSidebar() {
    if (!state) return;

    const collapsed = Boolean(state.sidebarCollapsed);
    els.sidebar.classList.toggle('collapsed', collapsed);
    if (!collapsed) {
      els.sidebar.style.width = `${state.sidebarWidth}px`;
      els.sidebar.style.minWidth = `${state.sidebarWidth}px`;
      els.titlebarLeft.style.width = `${state.sidebarWidth}px`;
    } else {
      els.titlebarLeft.style.width = '144px';
    }

    const loadedSet = new Set(state.loadedIds || []);
    const metaMap = state.viewMeta || {};
    els.ramCountText.textContent = loadedSet.size > 1 ? `Sleep (${loadedSet.size})` : 'Sleep';

    const uiZoomPct = Math.round(((state.settings && state.settings.uiZoom) || 1) * 100);
    els.btnUiZoomReset.textContent = `${uiZoomPct}%`;

    renderWorkspaces();

    const visible = getVisibleAccounts();
    els.accountList.innerHTML = '';

    let renderedAny = false;
    for (const cat of state.categories) {
      const items = visible.filter((a) => a.provider === cat.id);
      if (searchQuery.trim() && items.length === 0) continue;

      renderedAny = true;
      const section = document.createElement('div');
      const isCollapsed = collapsedCategories.has(cat.id) && !searchQuery.trim();
      section.className = 'category-section' + (isCollapsed ? ' collapsed' : '');

      const header = document.createElement('div');
      header.className = 'category-header';
      header.innerHTML = `
        <button class="category-toggle" type="button">
          <span class="cat-icon-slot">${getCategoryGlyph(cat, 13)}</span>
          <span class="cat-name">${escapeHtml(cat.label)}</span>
          <span class="cat-count">${items.length}</span>
        </button>
        <div class="cat-header-actions">
          <button class="cat-quick-grid" type="button" title="Open all ${escapeHtml(cat.label)} in live grid">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/>
              <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>
            </svg>
            <span>Open</span>
          </button>
          <button class="cat-quick-add" type="button" title="Add new ${escapeHtml(cat.label)} profile">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M12 5v14M5 12h14"/>
            </svg>
          </button>
        </div>
      `;

      header.querySelector('.category-toggle').addEventListener('click', () => {
        if (collapsedCategories.has(cat.id)) collapsedCategories.delete(cat.id);
        else collapsedCategories.add(cat.id);
        renderSidebar();
      });

      header.querySelector('.cat-quick-grid').addEventListener('click', (e) => {
        e.stopPropagation();
        window.hubAPI.openAllInGrid(cat.id);
      });

      header.querySelector('.cat-quick-add').addEventListener('click', (e) => {
        e.stopPropagation();
        quickAddProfileInCategory(cat);
      });

      header.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openCategoryContextMenu(e.clientX, e.clientY, cat);
      });

      section.appendChild(header);

      const listWrap = document.createElement('div');
      listWrap.className = 'category-items';
      for (const account of items) {
        listWrap.appendChild(createAccountRow(account, cat, loadedSet, metaMap));
      }
      section.appendChild(listWrap);
      els.accountList.appendChild(section);
    }

    if (!renderedAny) {
      els.accountList.innerHTML = '<div class="empty-list-hint">No matching profiles.<br/>Right-click to add one.</div>';
    }
  }

  function updateScratchpadStats() {
    const text = (els.scratchpadInput.value || '').trim();
    const words = text ? text.split(/\s+/).length : 0;
    els.scratchpadStats.textContent = `${words} word${words === 1 ? '' : 's'}`;
  }

  function renderScratchpad() {
    if (!state) return;
    const open = Boolean(state.scratchpadOpen);
    els.scratchpad.classList.toggle('hidden', !open);
    if (open) {
      els.scratchpad.style.width = `${state.scratchpadWidth || 284}px`;
      els.scratchpad.style.minWidth = `${state.scratchpadWidth || 284}px`;
    }
    if (document.activeElement !== els.scratchpadInput && els.scratchpadInput.value !== (state.scratchpadText || '')) {
      els.scratchpadInput.value = state.scratchpadText || '';
    }
    updateScratchpadStats();
  }

  function renderNavAndSplit() {
    if (!state) return;
    const targetId = state.focusedAccountId || state.activeAccountId;
    const active = getAccount(targetId);
    const meta = state.activeMeta;
    const hasSplit = Boolean(state.splitAccountId && state.splitAccountId !== state.activeAccountId);

    if (hasSplit && !openModalId && !state.gridMode) {
      const stageRect = els.stageWrap.getBoundingClientRect();
      const leftPad = state.sidebarCollapsed ? 8 : 0;
      const usableW = stageRect.width - leftPad - 8;
      const leftW = Math.round((usableW - 8) * (state.splitRatio || 0.5));
      els.splitResizer.style.left = `${leftPad + leftW}px`;
      els.splitResizer.classList.remove('hidden');
    } else {
      els.splitResizer.classList.add('hidden');
    }

    if (!active) {
      els.btnBack.disabled = true;
      els.btnForward.disabled = true;
      els.btnReload.disabled = true;
      els.btnCooldown.disabled = true;
      els.btnZoomReset.classList.add('hidden');
      els.stage.style.removeProperty('--stage-accent');
      return;
    }

    const cat = getCategory(active.provider);
    els.stage.style.setProperty('--stage-accent', active.color || cat.color);
    els.btnBack.disabled = !(meta && meta.canGoBack);
    els.btnForward.disabled = !(meta && meta.canGoForward);
    els.btnReload.disabled = false;
    els.btnCooldown.disabled = false;

    const zoomPct = Math.round(((meta && meta.zoomFactor) || 1) * 100);
    els.btnZoomReset.textContent = `${zoomPct}%`;
    els.btnZoomReset.classList.toggle('hidden', zoomPct === 100);
  }

  function renderGridOverlay() {
    if (!state) return;
    const activeGrid = Boolean(state.gridMode);
    els.btnGrid.classList.toggle('active-toggle', activeGrid);
    els.stage.classList.toggle('hidden', activeGrid);
    els.gridShell.classList.toggle('hidden', !activeGrid);

    if (!activeGrid) {
      els.gridOverlay.innerHTML = '';
      return;
    }

    // Source category pills inside Grid Control Bar
    els.gridSourcePills.innerHTML = '';
    const sources = [
      { id: 'open', label: 'Open' },
      { id: 'one-each', label: '1 of each' },
      ...state.categories.map((c) => ({
        id: c.id,
        label: c.label,
        color: c.color,
        count: state.accounts.filter((a) => a.provider === c.id).length
      }))
    ];

    for (const src of sources) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'grid-source-pill' + (state.gridSource === src.id ? ' active' : '');
      const dot = src.color ? `<span class="cat-dot" style="background:${src.color}"></span>` : '';
      const cnt = src.count !== undefined ? ` <span class="tabular" style="opacity:0.65">${src.count}</span>` : '';
      btn.innerHTML = `${dot}<span>${escapeHtml(src.label)}${cnt}</span>`;
      btn.addEventListener('click', () => window.hubAPI.setGridOptions({ source: src.id }));
      els.gridSourcePills.appendChild(btn);
    }

    // Pager (e.g. "1-4 of 10")
    const total = state.gridTotalCount || 0;
    const totalPages = state.gridTotalPages || 1;
    const page = state.gridPage || 0;
    const start = (state.gridStartIndex || 0) + 1;
    const end = Math.min(total, (state.gridStartIndex || 0) + (state.gridIds || []).length);

    els.gridPager.classList.toggle('hidden', totalPages <= 1);
    els.gridPageLabel.textContent = `${start}-${end} of ${total}`;
    els.btnGridPrev.disabled = page <= 0;
    els.btnGridNext.disabled = page >= totalPages - 1;
    els.gridOffpageDot.classList.toggle('hidden', !(state.gridOffPageReady > 0));

    // Free only & density pills
    els.btnGridFree.classList.toggle('active', Boolean(state.gridFreeOnly));
    els.gridDensity.querySelectorAll('.density-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.per) === (state.gridPerPage || 4));
    });

    // Grid tiles
    const gridIds = state.gridIds || [];
    els.gridOverlay.innerHTML = '';

    if (gridIds.length === 0) {
      els.gridOverlay.style.gridTemplateColumns = '1fr';
      els.gridOverlay.style.gridTemplateRows = '1fr';
      els.gridOverlay.innerHTML = '<div class="stage-empty"><div class="empty-inner"><h2>No matching profiles</h2><p>Turn off "Free only" or pick another category above.</p></div></div>';
      return;
    }

    els.gridOverlay.style.gridTemplateColumns = `repeat(${state.gridCols || 2}, minmax(0, 1fr))`;
    els.gridOverlay.style.gridTemplateRows = `repeat(${state.gridRows || 1}, minmax(0, 1fr))`;

    const metaMap = state.viewMeta || {};
    for (const id of gridIds) {
      const account = getAccount(id);
      if (!account) continue;
      const cat = getCategory(account.provider);
      const vm = metaMap[id] || {};
      const rem = formatRemaining(account.cooldownUntil);
      const accent = account.color || cat.color || '#f2f2f5';
      const pinned = isPinned(id);

      const classes = ['grid-cell'];
      if (vm.working) classes.push('working');
      else if (vm.justDone || vm.unread === 'done') classes.push('done');

      let badgeHtml = '';
      if (vm.working) {
        badgeHtml = `<span class="row-badge working"><span class="work-spinner" style="--spin-color:${accent}"></span>Working</span>`;
      } else if (vm.justDone || vm.unread === 'done') {
        badgeHtml = '<span class="row-badge ready">Ready</span>';
      } else if (vm.unread === 'updated') {
        badgeHtml = '<span class="row-badge updated">New</span>';
      } else if (rem) {
        badgeHtml = `<span class="row-badge cooldown">${rem}</span>`;
      }

      const cell = document.createElement('div');
      cell.className = classes.join(' ');
      cell.style.setProperty('--cell-accent', accent);
      cell.innerHTML = `
        <div class="grid-cell-head" title="Click to open ${escapeHtml(account.name)} full-screen">
          <span class="cat-icon-slot">${getCategoryGlyph(cat, 13)}</span>
          <span class="grid-cell-name">${escapeHtml(account.name)}</span>
          ${badgeHtml}
          <div class="grid-cell-actions">
            <button type="button" class="grid-cell-btn btn-cell-expand" title="Focus full-screen">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
            </button>
            ${pinned ? '' : `<button type="button" class="grid-cell-btn btn-cell-close" title="Close tab">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>`}
          </div>
        </div>
        <div class="grid-cell-body"></div>
      `;

      cell.querySelector('.grid-cell-head').addEventListener('click', (e) => {
        if (e.target.closest('.btn-cell-close')) return;
        window.hubAPI.closeGrid(id);
      });

      const closeBtn = cell.querySelector('.btn-cell-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          window.hubAPI.closeTab(id);
        });
      }

      els.gridOverlay.appendChild(cell);
    }
  }

  function renderAll() {
    renderTabStrip();
    renderSidebar();
    renderScratchpad();
    renderGridOverlay();
    renderNavAndSplit();
    if (openModalId === 'modal-switcher') renderSwitcherResults();
    if (openModalId === 'modal-settings') syncSettingsControls();
    if (openModalId === 'modal-snippets') renderSnippetList();
  }

  function cycleTab(direction) {
    const tabs = state && state.tabs && state.tabs.length > 0 ? state.tabs : getVisibleAccounts().map((a) => a.id);
    if (tabs.length === 0) return;
    const currIdx = tabs.indexOf(state.activeAccountId);
    const nextIdx = currIdx === -1 ? 0 : (currIdx + direction + tabs.length) % tabs.length;
    window.hubAPI.selectAccount(tabs[nextIdx]);
  }

  // Event Bindings
  els.tabs.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) els.tabs.scrollLeft += e.deltaY;
  }, { passive: true });

  els.btnNewTab.addEventListener('click', openQuickSwitcher);
  els.btnReady.addEventListener('click', () => window.hubAPI.nextReady());
  els.btnGrid.addEventListener('click', () => window.hubAPI.toggleGrid());
  els.emptyBtnGrid.addEventListener('click', () => window.hubAPI.openAllInGrid('one-each'));
  els.btnBroadcast.addEventListener('click', openBroadcastModal);
  els.btnCooldown.addEventListener('click', () => window.hubAPI.captureSelectionCooldown());
  els.btnMore.addEventListener('click', () => window.hubAPI.openMoreMenu());

  // Grid Control Bar interactions
  els.btnGridPrev.addEventListener('click', () => {
    if (!state) return;
    window.hubAPI.setGridOptions({ page: Math.max(0, (state.gridPage || 0) - 1) });
  });
  els.btnGridNext.addEventListener('click', () => {
    if (!state) return;
    window.hubAPI.setGridOptions({ page: (state.gridPage || 0) + 1 });
  });
  els.btnGridFree.addEventListener('click', () => {
    if (!state) return;
    window.hubAPI.setGridOptions({ freeOnly: !state.gridFreeOnly });
  });
  els.gridDensity.addEventListener('click', (e) => {
    const btn = e.target.closest('.density-btn');
    if (!btn) return;
    window.hubAPI.setGridOptions({ perPage: Number(btn.dataset.per) });
  });
  els.btnGridExit.addEventListener('click', () => window.hubAPI.closeGrid(null));

  // Easy UI Zoom controls
  els.btnUiZoomOut.addEventListener('click', () => window.hubAPI.setUiZoom(-0.05));
  els.btnUiZoomReset.addEventListener('click', () => window.hubAPI.setUiZoom(0));
  els.btnUiZoomIn.addEventListener('click', () => window.hubAPI.setUiZoom(0.05));

  // Scratchpad actions & debounced save
  let scratchSaveTimer = null;
  els.scratchpadInput.addEventListener('input', () => {
    updateScratchpadStats();
    clearTimeout(scratchSaveTimer);
    scratchSaveTimer = setTimeout(() => {
      window.hubAPI.setScratchpadState({ text: els.scratchpadInput.value });
    }, 300);
  });

  els.btnScratchpadCopy.addEventListener('click', async () => {
    if (!els.scratchpadInput.value) return;
    try {
      await navigator.clipboard.writeText(els.scratchpadInput.value);
      showToast('Scratchpad copied');
    } catch {}
  });

  els.btnScratchpadClear.addEventListener('click', () => {
    els.scratchpadInput.value = '';
    updateScratchpadStats();
    window.hubAPI.setScratchpadState({ text: '' });
  });

  els.btnScratchpadClose.addEventListener('click', () => {
    window.hubAPI.setScratchpadState({ open: false });
  });

  // Workspaces
  els.btnSaveWorkspace.addEventListener('click', openSaveWorkspaceModal);
  els.formWorkspace.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = els.workspaceNameInput.value.trim();
    if (!name) return;
    await closeAllModals();
    await window.hubAPI.saveWorkspace(name);
    showToast(`Saved "${name}"`);
  });

  els.accountList.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.account-row') || e.target.closest('.category-header')) return;
    e.preventDefault();
    openEmptyAreaContextMenu(e.clientX, e.clientY);
  });

  window.addEventListener('click', (e) => {
    if (!e.target.closest('#context-menu') && !e.target.closest('.row-more-btn')) hideContextMenu();
  });

  els.btnToggleSidebar.addEventListener('click', () => {
    if (!state) return;
    window.hubAPI.setSidebarState({ sidebarCollapsed: !state.sidebarCollapsed });
  });

  els.searchInput.addEventListener('input', () => {
    searchQuery = els.searchInput.value;
    renderSidebar();
  });

  els.btnQuickSwitch.addEventListener('click', openQuickSwitcher);
  els.btnSidebarAdd.addEventListener('click', () => openAddAccountModal());
  els.emptyBtnAdd.addEventListener('click', () => openAddAccountModal());
  els.btnNewCategory.addEventListener('click', openNewCategoryModal);
  els.emptyBtnCategory.addEventListener('click', openNewCategoryModal);
  els.btnBulkAdd.addEventListener('click', () => openBulkAddModal());
  els.btnSettings.addEventListener('click', openSettingsModal);

  els.btnSleepInactive.addEventListener('click', async () => {
    await window.hubAPI.unloadInactive();
    showToast('Closed unpinned idle tabs');
  });

  els.btnBack.addEventListener('click', () => window.hubAPI.navBack());
  els.btnForward.addEventListener('click', () => window.hubAPI.navForward());
  els.btnReload.addEventListener('click', () => window.hubAPI.navReload());
  els.btnZoomReset.addEventListener('click', () => window.hubAPI.navZoom(0));

  // Cooldown modal
  els.cooldownPresets.addEventListener('click', async (e) => {
    const btn = e.target.closest('.choice-pill');
    if (!btn) return;
    const acctId = els.cooldownAccountId.value;
    const acct = getAccount(acctId);
    if (!acct) return;

    let res;
    if (btn.dataset.mins) {
      res = await window.hubAPI.setCooldown(acctId, Date.now() + Number(btn.dataset.mins) * 60000);
    } else if (btn.dataset.text) {
      res = await window.hubAPI.setCooldownFromText(acctId, btn.dataset.text);
    }
    await closeAllModals();
    if (res && res.ok) {
      showToast(`${acct.name} resets ${res.label}`, 'Next free', () => window.hubAPI.nextAvailable(acct.provider));
    }
  });

  els.formCooldown.addEventListener('submit', async (e) => {
    e.preventDefault();
    const acctId = els.cooldownAccountId.value;
    const acct = getAccount(acctId);
    const text = els.cooldownTextInput.value.trim();
    if (!acct || !text) return;
    const res = await window.hubAPI.setCooldownFromText(acctId, text);
    if (!res || !res.ok) {
      showToast('Could not parse time. Try "4:00 PM" or "3h 20m".');
      return;
    }
    await closeAllModals();
    showToast(`${acct.name} resets ${res.label}`, 'Next free', () => window.hubAPI.nextAvailable(acct.provider));
  });

  els.btnClearCooldown.addEventListener('click', async () => {
    await window.hubAPI.clearCooldown(els.cooldownAccountId.value);
    await closeAllModals();
    showToast('Cooldown cleared');
  });

  // Snippets
  els.snippetSearch.addEventListener('input', renderSnippetList);
  els.btnNewSnippet.addEventListener('click', () => {
    els.snippetId.value = '';
    els.snippetTitle.value = '';
    els.snippetContent.value = '';
    els.formSnippet.classList.remove('hidden');
    els.snippetTitle.focus();
  });
  els.btnCancelSnippet.addEventListener('click', () => els.formSnippet.classList.add('hidden'));
  els.formSnippet.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = els.snippetId.value;
    const title = els.snippetTitle.value.trim();
    const content = els.snippetContent.value;
    if (id) {
      await window.hubAPI.updateSnippet(id, { title, content });
      showToast('Updated snippet');
    } else {
      await window.hubAPI.addSnippet({ title, content });
      showToast('Saved snippet');
    }
    els.formSnippet.classList.add('hidden');
  });

  // Broadcast
  els.broadcastPrompt.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      els.formBroadcast.requestSubmit();
    }
  });

  els.formBroadcast.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ids = Array.from(broadcastSelected);
    const text = els.broadcastPrompt.value.trim();
    if (ids.length === 0) {
      showToast('Pick at least one profile');
      return;
    }
    if (!text) return;
    await closeAllModals();
    const openInGrid = Boolean(els.broadcastOpenGrid && els.broadcastOpenGrid.checked);
    const res = await window.hubAPI.broadcastPrompt({ accountIds: ids, text, openInGrid });
    showToast(`Sent prompt to ${res.count} profile${res.count === 1 ? '' : 's'}`);
  });

  // Settings pills, toggles & backup
  els.settingsZoomPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.choice-pill');
    if (!btn) return;
    window.hubAPI.setUiZoom({ factor: Number(btn.dataset.zoom) });
  });

  els.settingsSleepPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.choice-pill');
    if (!btn) return;
    window.hubAPI.updateSettings({ autoSleepMinutes: Number(btn.dataset.sleep) });
  });

  document.querySelectorAll('.switch[data-setting]').forEach((input) => {
    input.addEventListener('change', () => {
      window.hubAPI.updateSettings({ [input.dataset.setting]: input.checked });
    });
  });

  els.btnExportBackup.addEventListener('click', async () => {
    const res = await window.hubAPI.exportBackup();
    if (res && res.ok) showToast('Backup exported');
  });

  els.btnImportBackup.addEventListener('click', async () => {
    const res = await window.hubAPI.importBackup();
    if (res && res.ok) showToast('Backup restored');
    else if (res && res.error) showToast(`Import failed: ${res.error}`);
  });

  els.btnTestNotify.addEventListener('click', () => {
    window.hubAPI.testNotification();
    showToast('Test alert sent');
  });

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => closeAllModals());
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  els.formAccount.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = els.fieldAccountId.value;
    const provider = getSelectedChoice(els.providerPicker);
    const name = els.fieldName.value.trim();
    const note = els.fieldNote.value.trim();
    const url = els.fieldUrl.value.trim();

    await closeAllModals();
    if (id) {
      await window.hubAPI.updateAccount(id, { provider, name, note, url });
      showToast(`Updated ${name}`);
    } else {
      await window.hubAPI.addAccount({ provider, name, note, url });
      showToast(`Added ${name}`);
    }
  });

  els.formCategory.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = els.catFieldId.value;
    const label = els.catFieldName.value.trim();
    const defaultUrl = els.catFieldUrl.value.trim();
    const color = selectedCatColor;

    await closeAllModals();
    if (id) {
      await window.hubAPI.updateCategory(id, { label, defaultUrl, color });
      showToast(`Updated ${label}`);
    } else {
      await window.hubAPI.addCategory({
        label,
        defaultUrl,
        color,
        createInitialAccount: els.catCreateInitial.checked
      });
      showToast(`Created ${label}`);
    }
  });

  document.querySelectorAll('.quick-counts .choice-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      els.bulkCount.value = btn.dataset.count;
      document.querySelectorAll('.quick-counts .choice-pill').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  els.formBulk.addEventListener('submit', async (e) => {
    e.preventDefault();
    const provider = getSelectedChoice(els.bulkProviderPicker);
    const count = Number(els.bulkCount.value) || 1;
    const prefix = els.bulkPrefix.value.trim();
    await closeAllModals();
    await window.hubAPI.bulkAddAccounts({ provider, count, prefix });
    showToast(`Added ${count} ${getCategory(provider).label} profiles`);
  });

  els.confirmOkBtn.addEventListener('click', async () => {
    const cb = confirmCallback;
    await closeAllModals();
    if (cb) await cb();
  });

  els.switcherInput.addEventListener('input', () => {
    switcherSelectedIdx = 0;
    renderSwitcherResults();
  });

  els.switcherInput.addEventListener('keydown', async (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (switcherFiltered.length > 0) {
        switcherSelectedIdx = (switcherSelectedIdx + 1) % switcherFiltered.length;
        renderSwitcherResults();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (switcherFiltered.length > 0) {
        switcherSelectedIdx = (switcherSelectedIdx - 1 + switcherFiltered.length) % switcherFiltered.length;
        renderSwitcherResults();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = switcherFiltered[switcherSelectedIdx];
      if (chosen) {
        await closeAllModals();
        await window.hubAPI.selectAccount(chosen.id);
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hideContextMenu();
      if (openModalId) {
        e.preventDefault();
        closeAllModals();
      }
    }
  });

  // Resizers (Sidebar, Split View, Scratchpad)
  let resizingMode = null;
  els.sidebarResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    resizingMode = 'sidebar';
    document.body.style.cursor = 'col-resize';
  });
  els.splitResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    resizingMode = 'split';
    document.body.style.cursor = 'col-resize';
  });
  els.scratchpadResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    resizingMode = 'scratchpad';
    document.body.style.cursor = 'col-resize';
  });

  window.addEventListener('mousemove', (e) => {
    if (!resizingMode || !state) return;
    if (resizingMode === 'sidebar') {
      const width = Math.min(380, Math.max(200, Math.round(e.clientX)));
      els.sidebar.style.width = `${width}px`;
      els.sidebar.style.minWidth = `${width}px`;
      els.titlebarLeft.style.width = `${width}px`;
      window.hubAPI.setSidebarState({ sidebarWidth: width });
    } else if (resizingMode === 'split') {
      const rect = els.stageWrap.getBoundingClientRect();
      const leftPad = state.sidebarCollapsed ? 8 : 0;
      const usableW = Math.max(300, rect.width - leftPad - 8);
      const ratio = (e.clientX - rect.left - leftPad) / usableW;
      window.hubAPI.setSplitRatio(Math.min(0.75, Math.max(0.25, ratio)));
    } else if (resizingMode === 'scratchpad') {
      const width = Math.min(480, Math.max(220, Math.round(window.innerWidth - e.clientX - 8)));
      els.scratchpad.style.width = `${width}px`;
      els.scratchpad.style.minWidth = `${width}px`;
      window.hubAPI.setScratchpadState({ width });
    }
  });

  window.addEventListener('mouseup', () => {
    if (resizingMode) {
      resizingMode = null;
      document.body.style.cursor = '';
    }
  });

  window.addEventListener('resize', () => renderNavAndSplit());

  setInterval(() => {
    if (state && state.accounts.some((a) => a.cooldownUntil)) {
      renderTabStrip();
      renderSidebar();
    }
  }, 30000);

  // IPC Subscriptions
  window.hubAPI.onStateUpdate((nextState) => {
    state = nextState;
    renderAll();
  });

  window.hubAPI.onShortcut((action) => {
    if (!state) return;
    if (action.type === 'toggle-quick-switcher') openQuickSwitcher();
    else if (action.type === 'open-snippets') openSnippetsModal();
    else if (action.type === 'open-broadcast') openBroadcastModal();
    else if (action.type === 'next-account') cycleTab(1);
    else if (action.type === 'prev-account') cycleTab(-1);
    else if (action.type === 'select-index') {
      const list = state.tabs && state.tabs.length > 0 ? state.tabs : getVisibleAccounts().map((a) => a.id);
      const targetId = list[action.index];
      if (targetId) window.hubAPI.selectAccount(targetId);
    }
  });

  window.hubAPI.onEvent((ev) => {
    if (!ev) return;
    if (ev.type === 'done') {
      if (!ev.silent) playDoneChime();
      const acct = getAccount(ev.accountId);
      if (acct && state && state.activeAccountId !== ev.accountId && state.splitAccountId !== ev.accountId) {
        showToast(`${acct.name} finished responding`, 'Jump', () => window.hubAPI.selectAccount(acct.id));
      }
    } else if (ev.type === 'limit-detected') {
      showToast(
        `Limit hit on ${ev.accountName} (${ev.label})`,
        'Start & switch',
        async () => {
          await window.hubAPI.setCooldown(ev.accountId, ev.until);
          await window.hubAPI.nextAvailable(ev.provider);
        },
        7000
      );
    } else if (ev.type === 'cooldown-set') {
      const acct = getAccount(ev.accountId);
      showToast(
        `${ev.accountName} resets ${ev.label}`,
        'Next free',
        () => window.hubAPI.nextAvailable(acct ? acct.provider : null)
      );
    } else if (ev.type === 'cooldown-ready') {
      if (!ev.silent) playDoneChime();
      showToast(
        `${ev.accountName} is available again`,
        'Switch',
        () => window.hubAPI.selectAccount(ev.accountId)
      );
    } else if (ev.type === 'open-cooldown-modal') {
      openCooldownModal(ev.accountId, ev.prefillText || '');
    } else if (ev.type === 'chime') {
      playDoneChime();
    } else if (ev.type === 'toast' && ev.message) {
      showToast(ev.message);
    } else if (ev.type === 'confirm-clear-session') {
      const acct = getAccount(ev.accountId);
      if (acct) {
        openConfirm({
          title: 'Clear session',
          message: `Clear cookies for "${acct.name}"? Other profiles remain signed in.`,
          okLabel: 'Clear',
          onConfirm: async () => {
            await window.hubAPI.clearSession(acct.id);
            showToast(`Cleared ${acct.name}`);
          }
        });
      }
    } else if (ev.type === 'edit-account') {
      const acct = getAccount(ev.accountId);
      if (acct) openEditAccountModal(acct);
    }
  });

  window.hubAPI.getState().then((initialState) => {
    state = initialState;
    renderAll();
  });
})();
