(() => {
  let state = null;
  let searchQuery = '';
  let openModalId = null;
  let switcherSelectedIdx = 0;
  let switcherFiltered = [];
  let confirmCallback = null;
  let dragAccountId = null;
  let selectedCatColor = '#A855F7';
  const collapsedCategories = new Set();

  const els = {
    titlebarLeft: document.getElementById('titlebar-left'),
    sidebar: document.getElementById('sidebar'),
    sidebarResizer: document.getElementById('sidebar-resizer'),
    btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
    btnSidebarAdd: document.getElementById('btn-sidebar-add'),
    searchInput: document.getElementById('sidebar-search-input'),
    btnQuickSwitch: document.getElementById('btn-quick-switch'),
    accountList: document.getElementById('account-list'),
    btnNewCategory: document.getElementById('btn-new-category'),
    btnBulkAdd: document.getElementById('btn-bulk-add'),
    btnSleepInactive: document.getElementById('btn-sleep-inactive'),
    ramCountText: document.getElementById('ram-count-text'),

    btnBack: document.getElementById('btn-back'),
    btnForward: document.getElementById('btn-forward'),
    btnReload: document.getElementById('btn-reload'),
    activeDot: document.getElementById('active-dot'),
    inlineTitleInput: document.getElementById('inline-title-input'),
    activeSpinner: document.getElementById('active-spinner'),
    activeHostBtn: document.getElementById('active-host-btn'),
    btnZoomReset: document.getElementById('btn-zoom-reset'),
    btnClearSession: document.getElementById('btn-clear-session'),
    btnOpenExternal: document.getElementById('btn-open-external'),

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

    modalBulk: document.getElementById('modal-bulk'),
    formBulk: document.getElementById('form-bulk'),
    bulkProviderPicker: document.getElementById('bulk-provider-picker'),
    bulkCount: document.getElementById('bulk-count'),
    bulkPrefix: document.getElementById('bulk-prefix'),

    modalSwitcher: document.getElementById('modal-switcher'),
    switcherInput: document.getElementById('switcher-input'),
    switcherResults: document.getElementById('switcher-results'),

    modalConfirm: document.getElementById('modal-confirm'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    confirmOkBtn: document.getElementById('confirm-ok-btn'),

    toast: document.getElementById('toast')
  };

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 1800);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCategory(id) {
    if (!state || !state.categories) {
      return { id: 'custom', label: 'Custom', defaultUrl: 'https://claude.ai', color: '#A855F7', icon: 'custom' };
    }
    return state.categories.find((c) => c.id === id) || state.categories[0];
  }

  // Clean, accurate minimal brand glyphs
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

  function getShortHost(urlStr) {
    try {
      return new URL(urlStr).hostname.replace(/^www\./, '');
    } catch {
      return urlStr || '';
    }
  }

  // Context Menu (stays cleanly within sidebar bounds so WebContentsView never covers it)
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
    edit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    moon: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    logout: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>',
    trash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>'
  };

  // Modals
  async function openModal(modalId) {
    hideContextMenu();
    await closeAllModals(false);
    openModalId = modalId;
    document.getElementById(modalId).classList.remove('hidden');
    await window.hubAPI.setModalOpen(true);
  }

  async function closeAllModals(notifyMain = true) {
    for (const id of ['modal-account', 'modal-category', 'modal-bulk', 'modal-switcher', 'modal-confirm']) {
      document.getElementById(id).classList.add('hidden');
    }
    openModalId = null;
    confirmCallback = null;
    if (notifyMain) {
      await window.hubAPI.setModalOpen(false);
    }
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
    const loadedSet = new Set(state.loadedIds || []);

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
          ${loadedSet.has(account.id) ? '<span class="live-indicator"></span>' : ''}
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
      {
        label: `New ${cat.label} profile`,
        icon: ICONS.plus,
        action: () => quickAddProfileInCategory(cat)
      },
      {
        label: `Bulk add ${cat.label}`,
        icon: ICONS.layers,
        action: () => openBulkAddModal(cat.id)
      },
      { gap: true },
      {
        label: 'Edit category',
        icon: ICONS.edit,
        action: () => openEditCategoryModal(cat)
      },
      {
        label: 'New category',
        icon: ICONS.folder,
        action: () => openNewCategoryModal()
      }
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
    const items = [
      {
        label: 'Edit profile',
        icon: ICONS.edit,
        action: () => openEditAccountModal(account)
      },
      {
        label: `New ${cat.label} profile`,
        icon: ICONS.plus,
        action: () => quickAddProfileInCategory(cat)
      }
    ];

    if (isLoaded) {
      items.push({
        label: 'Sleep (free RAM)',
        icon: ICONS.moon,
        action: async () => {
          await window.hubAPI.unloadAccount(account.id);
          showToast(`${account.name} put to sleep`);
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
      {
        label: 'New profile',
        icon: ICONS.plus,
        action: () => openAddAccountModal(account.provider)
      },
      {
        label: 'New category',
        icon: ICONS.folder,
        action: () => openNewCategoryModal()
      },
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
      {
        label: 'New profile',
        icon: ICONS.plus,
        action: () => openAddAccountModal()
      },
      {
        label: 'Bulk add profiles',
        icon: ICONS.layers,
        action: () => openBulkAddModal()
      },
      {
        label: 'New category',
        icon: ICONS.folder,
        action: () => openNewCategoryModal()
      },
      { gap: true },
      {
        label: 'Sleep idle profiles',
        icon: ICONS.moon,
        action: async () => {
          await window.hubAPI.unloadInactive();
          showToast('Idle profiles unloaded');
        }
      }
    ]);
  }

  function createAccountRow(account, cat, loadedSet) {
    const isActive = account.id === state.activeAccountId;
    const isLoaded = loadedSet.has(account.id);

    const row = document.createElement('div');
    row.className = 'account-row' + (isActive ? ' active' : '');
    row.style.setProperty('--row-accent', cat.color || '#ededef');
    row.draggable = true;
    row.dataset.id = account.id;
    row.title = account.note ? `${account.name} (${account.note})` : account.name;

    row.innerHTML = `
      <div class="acct-text">
        <div class="acct-name">${escapeHtml(account.name)}</div>
        ${account.note ? `<div class="acct-note">${escapeHtml(account.note)}</div>` : ''}
      </div>
      <div class="acct-right">
        ${isLoaded ? '<span class="live-indicator" title="Loaded in memory"></span>' : ''}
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

    row.addEventListener('dragstart', () => {
      dragAccountId = account.id;
    });
    row.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dragAccountId && dragAccountId !== account.id) {
        row.classList.add('drag-over');
      }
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
    els.ramCountText.textContent = loadedSet.size > 1 ? `Sleep (${loadedSet.size})` : 'Sleep';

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
        <button class="cat-quick-add" type="button" title="Add new ${escapeHtml(cat.label)} profile">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
        </button>
      `;

      header.querySelector('.category-toggle').addEventListener('click', () => {
        if (collapsedCategories.has(cat.id)) {
          collapsedCategories.delete(cat.id);
        } else {
          collapsedCategories.add(cat.id);
        }
        renderSidebar();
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
        listWrap.appendChild(createAccountRow(account, cat, loadedSet));
      }
      section.appendChild(listWrap);
      els.accountList.appendChild(section);
    }

    if (!renderedAny) {
      els.accountList.innerHTML = '<div class="empty-list-hint">No matching profiles.<br/>Right-click to add one.</div>';
    }
  }

  function renderTopbar() {
    if (!state) return;
    const active = state.accounts.find((a) => a.id === state.activeAccountId);
    const meta = state.activeMeta;

    if (!active) {
      els.activeDot.style.background = '#63636c';
      if (document.activeElement !== els.inlineTitleInput) {
        els.inlineTitleInput.value = 'No profile selected';
      }
      els.inlineTitleInput.disabled = true;
      els.activeHostBtn.textContent = '';
      els.activeSpinner.classList.add('hidden');
      els.btnBack.disabled = true;
      els.btnForward.disabled = true;
      els.btnReload.disabled = true;
      els.btnClearSession.disabled = true;
      els.btnOpenExternal.disabled = true;
      els.btnZoomReset.classList.add('hidden');
      return;
    }

    const cat = getCategory(active.provider);
    els.activeDot.style.background = active.color || cat.color;
    els.inlineTitleInput.disabled = false;
    if (document.activeElement !== els.inlineTitleInput) {
      els.inlineTitleInput.value = active.name;
    }
    const currentUrl = (meta && meta.url) || active.url;
    els.activeHostBtn.textContent = active.note || getShortHost(currentUrl);
    els.activeHostBtn.dataset.url = currentUrl;
    els.activeSpinner.classList.toggle('hidden', !(meta && meta.loading));

    els.btnBack.disabled = !(meta && meta.canGoBack);
    els.btnForward.disabled = !(meta && meta.canGoForward);
    els.btnReload.disabled = false;
    els.btnClearSession.disabled = false;
    els.btnOpenExternal.disabled = false;

    const zoomPct = Math.round(((meta && meta.zoomFactor) || 1) * 100);
    els.btnZoomReset.textContent = `${zoomPct}%`;
    els.btnZoomReset.classList.toggle('hidden', zoomPct === 100);
  }

  function renderAll() {
    renderSidebar();
    renderTopbar();
    if (openModalId === 'modal-switcher') {
      renderSwitcherResults();
    }
  }

  function cycleAccount(direction) {
    const visible = getVisibleAccounts();
    if (visible.length === 0) return;
    const currIdx = visible.findIndex((a) => a.id === state.activeAccountId);
    const nextIdx = currIdx === -1 ? 0 : (currIdx + direction + visible.length) % visible.length;
    window.hubAPI.selectAccount(visible[nextIdx].id);
  }

  async function commitInlineRename() {
    if (!state || !state.activeAccountId) return;
    const active = state.accounts.find((a) => a.id === state.activeAccountId);
    if (!active) return;
    const nextName = els.inlineTitleInput.value.trim();
    if (nextName && nextName !== active.name) {
      await window.hubAPI.updateAccount(active.id, { name: nextName });
      showToast(`Renamed to ${nextName}`);
    } else {
      els.inlineTitleInput.value = active.name;
    }
  }

  // Bindings
  els.inlineTitleInput.addEventListener('blur', commitInlineRename);
  els.inlineTitleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      els.inlineTitleInput.blur();
    } else if (e.key === 'Escape') {
      const active = state && state.accounts.find((a) => a.id === state.activeAccountId);
      if (active) els.inlineTitleInput.value = active.name;
      els.inlineTitleInput.blur();
    }
  });

  els.accountList.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.account-row') || e.target.closest('.category-header')) return;
    e.preventDefault();
    openEmptyAreaContextMenu(e.clientX, e.clientY);
  });

  window.addEventListener('click', (e) => {
    if (!e.target.closest('#context-menu') && !e.target.closest('.row-more-btn')) {
      hideContextMenu();
    }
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

  els.btnSleepInactive.addEventListener('click', async () => {
    await window.hubAPI.unloadInactive();
    showToast('Idle profiles unloaded');
  });

  els.btnBack.addEventListener('click', () => window.hubAPI.navBack());
  els.btnForward.addEventListener('click', () => window.hubAPI.navForward());
  els.btnReload.addEventListener('click', () => window.hubAPI.navReload());
  els.btnZoomReset.addEventListener('click', () => window.hubAPI.navZoom(0));
  els.btnOpenExternal.addEventListener('click', () => window.hubAPI.navOpenExternal());

  els.activeHostBtn.addEventListener('click', async () => {
    const url = els.activeHostBtn.dataset.url;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Copied URL');
    } catch {}
  });

  els.btnClearSession.addEventListener('click', () => {
    if (!state || !state.activeAccountId) return;
    const active = state.accounts.find((a) => a.id === state.activeAccountId);
    if (!active) return;
    openConfirm({
      title: 'Clear session',
      message: `Clear cookies for "${active.name}"? Other profiles remain signed in.`,
      okLabel: 'Clear',
      onConfirm: async () => {
        await window.hubAPI.clearSession(active.id);
        showToast(`Cleared ${active.name}`);
      }
    });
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

  // Resizer
  let resizing = false;
  els.sidebarResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    resizing = true;
    document.body.style.cursor = 'col-resize';
  });

  window.addEventListener('mousemove', (e) => {
    if (!resizing) return;
    const width = Math.min(380, Math.max(200, e.clientX));
    els.sidebar.style.width = `${width}px`;
    els.sidebar.style.minWidth = `${width}px`;
    els.titlebarLeft.style.width = `${width}px`;
    window.hubAPI.setSidebarState({ sidebarWidth: width });
  });

  window.addEventListener('mouseup', () => {
    if (!resizing) return;
    resizing = false;
    document.body.style.cursor = '';
  });

  // IPC Subscriptions
  window.hubAPI.onStateUpdate((nextState) => {
    state = nextState;
    renderAll();
  });

  window.hubAPI.onShortcut((action) => {
    if (!state) return;
    if (action.type === 'toggle-quick-switcher') {
      openQuickSwitcher();
    } else if (action.type === 'next-account') {
      cycleAccount(1);
    } else if (action.type === 'prev-account') {
      cycleAccount(-1);
    } else if (action.type === 'select-index') {
      const visible = getVisibleAccounts();
      const target = visible[action.index];
      if (target) {
        window.hubAPI.selectAccount(target.id);
      }
    }
  });

  window.hubAPI.getState().then((initialState) => {
    state = initialState;
    renderAll();
  });
})();
