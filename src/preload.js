const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hubAPI', {
  getState: () => ipcRenderer.invoke('hub:getState'),
  selectAccount: (id) => ipcRenderer.invoke('account:select', id),
  addAccount: (payload) => ipcRenderer.invoke('account:add', payload),
  bulkAddAccounts: (payload) => ipcRenderer.invoke('account:bulkAdd', payload),
  updateAccount: (id, updates) => ipcRenderer.invoke('account:update', id, updates),
  deleteAccount: (id) => ipcRenderer.invoke('account:delete', id),
  reorderAccounts: (ids) => ipcRenderer.invoke('account:reorder', ids),
  unloadAccount: (id) => ipcRenderer.invoke('account:unload', id),
  unloadInactive: () => ipcRenderer.invoke('account:unloadInactive'),
  clearSession: (id) => ipcRenderer.invoke('account:clearSession', id),

  // Cooldowns
  setCooldown: (id, untilMs) => ipcRenderer.invoke('cooldown:set', id, untilMs),
  setCooldownFromText: (id, text) => ipcRenderer.invoke('cooldown:fromText', id, text),
  clearCooldown: (id) => ipcRenderer.invoke('cooldown:clear', id),
  nextAvailable: (provider) => ipcRenderer.invoke('cooldown:nextAvailable', provider),
  captureSelectionCooldown: () => ipcRenderer.invoke('cooldown:captureSelection'),

  // Tabs & Split View
  closeTab: (id) => ipcRenderer.invoke('tab:close', id),
  nextReady: () => ipcRenderer.invoke('tab:nextReady'),
  tabContextMenu: (id) => ipcRenderer.invoke('tab:contextMenu', id),
  openSplit: (id) => ipcRenderer.invoke('split:open', id),
  closeSplit: () => ipcRenderer.invoke('split:close'),
  swapSplit: () => ipcRenderer.invoke('split:swap'),
  setSplitRatio: (ratio) => ipcRenderer.invoke('split:setRatio', ratio),

  // Snippets & Broadcast
  addSnippet: (payload) => ipcRenderer.invoke('snippet:add', payload),
  updateSnippet: (id, updates) => ipcRenderer.invoke('snippet:update', id, updates),
  deleteSnippet: (id) => ipcRenderer.invoke('snippet:delete', id),
  insertSnippet: (id, submit) => ipcRenderer.invoke('snippet:insert', id, submit),
  broadcastPrompt: (payload) => ipcRenderer.invoke('broadcast:send', payload),

  // Categories
  addCategory: (payload) => ipcRenderer.invoke('category:add', payload),
  updateCategory: (id, updates) => ipcRenderer.invoke('category:update', id, updates),
  deleteCategory: (id) => ipcRenderer.invoke('category:delete', id),

  // Settings
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  testNotification: () => ipcRenderer.invoke('settings:testNotification'),

  // Navigation
  navBack: () => ipcRenderer.invoke('nav:back'),
  navForward: () => ipcRenderer.invoke('nav:forward'),
  navReload: () => ipcRenderer.invoke('nav:reload'),
  navHome: () => ipcRenderer.invoke('nav:home'),
  navOpenExternal: () => ipcRenderer.invoke('nav:openExternal'),
  navZoom: (payload) => ipcRenderer.invoke('nav:zoom', payload),

  setSidebarState: (payload) => ipcRenderer.invoke('ui:setSidebarState', payload),
  setFilterProvider: (provider) => ipcRenderer.invoke('ui:setFilterProvider', provider),
  setModalOpen: (isOpen) => ipcRenderer.invoke('ui:setModalOpen', isOpen),

  onStateUpdate: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('hub:stateUpdate', handler);
    return () => ipcRenderer.removeListener('hub:stateUpdate', handler);
  },
  onShortcut: (callback) => {
    const handler = (_event, action) => callback(action);
    ipcRenderer.on('hub:shortcut', handler);
    return () => ipcRenderer.removeListener('hub:shortcut', handler);
  },
  onEvent: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('hub:event', handler);
    return () => ipcRenderer.removeListener('hub:event', handler);
  }
});
