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

  addCategory: (payload) => ipcRenderer.invoke('category:add', payload),
  updateCategory: (id, updates) => ipcRenderer.invoke('category:update', id, updates),
  deleteCategory: (id) => ipcRenderer.invoke('category:delete', id),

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
  }
});
