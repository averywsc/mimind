const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const { DEFAULT_CATEGORIES } = require('./providers');

function generateId(prefix = 'acct') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cloneDefaultCategories() {
  return DEFAULT_CATEGORIES.map((c) => ({ ...c, allowedHosts: [...(c.allowedHosts || [])] }));
}

function createDefaultAccounts(categories) {
  const accounts = [];
  for (const cat of categories) {
    for (let i = 1; i <= 3; i++) {
      const id = generateId('acct');
      accounts.push({
        id,
        provider: cat.id,
        name: `${cat.label} ${i}`,
        note: '',
        url: cat.defaultUrl,
        partition: `persist:${id}`,
        color: cat.color,
        createdAt: Date.now()
      });
    }
  }
  return accounts;
}

class Store {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'hub-state.json');
    this.data = this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts)) {
          let categories = Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : cloneDefaultCategories();

          // Ensure any account pointing to an unknown category has a valid category
          const catIds = new Set(categories.map((c) => c.id));
          for (const acct of parsed.accounts) {
            if (!catIds.has(acct.provider)) {
              const fallbackCat = {
                id: acct.provider,
                label: acct.provider === 'custom' ? 'Custom' : acct.provider,
                defaultUrl: acct.url || 'https://perplexity.ai',
                color: acct.color || '#A855F7',
                icon: 'custom',
                builtin: false,
                allowedHosts: []
              };
              categories.push(fallbackCat);
              catIds.add(fallbackCat.id);
            }
          }

          return {
            categories,
            accounts: parsed.accounts,
            activeAccountId: parsed.activeAccountId || null,
            sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
            sidebarWidth: typeof parsed.sidebarWidth === 'number' ? parsed.sidebarWidth : 264,
            filterProvider: parsed.filterProvider || 'all',
            windowBounds: parsed.windowBounds || { width: 1400, height: 900 }
          };
        }
      }
    } catch (err) {
      console.error('Failed to load store:', err);
    }

    const categories = cloneDefaultCategories();
    const accounts = createDefaultAccounts(categories);
    const initial = {
      categories,
      accounts,
      activeAccountId: accounts[0]?.id || null,
      sidebarCollapsed: false,
      sidebarWidth: 264,
      filterProvider: 'all',
      windowBounds: { width: 1400, height: 900 }
    };
    this.save(initial);
    return initial;
  }

  save(nextData = this.data) {
    this.data = nextData;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to save store:', err);
    }
  }

  getState() {
    return this.data;
  }

  getCategory(categoryId) {
    return this.data.categories.find((c) => c.id === categoryId) || null;
  }

  addCategory({ label, defaultUrl, color }) {
    const cleanLabel = String(label || '').trim() || 'New Category';
    const cleanUrl = this.normalizeUrl(defaultUrl || 'https://www.perplexity.ai');
    let host = '';
    try {
      host = new URL(cleanUrl).hostname.toLowerCase();
    } catch {}

    const category = {
      id: generateId('cat'),
      label: cleanLabel,
      defaultUrl: cleanUrl,
      color: color || '#A855F7',
      icon: 'custom',
      builtin: false,
      allowedHosts: host ? [host] : []
    };
    this.data.categories.push(category);
    this.save();
    return category;
  }

  updateCategory(id, { label, defaultUrl, color }) {
    const idx = this.data.categories.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const current = this.data.categories[idx];
    const nextUrl = defaultUrl !== undefined ? this.normalizeUrl(defaultUrl) : current.defaultUrl;
    let allowedHosts = current.allowedHosts || [];
    try {
      const h = new URL(nextUrl).hostname.toLowerCase();
      if (h && !allowedHosts.includes(h)) {
        allowedHosts = [...allowedHosts, h];
      }
    } catch {}

    const updated = {
      ...current,
      label: label !== undefined ? String(label).trim() || current.label : current.label,
      defaultUrl: nextUrl,
      color: color || current.color,
      allowedHosts
    };
    this.data.categories[idx] = updated;

    // Sync color to accounts in this category that used the old color
    if (color && color !== current.color) {
      for (const acct of this.data.accounts) {
        if (acct.provider === id) {
          acct.color = color;
        }
      }
    }

    this.save();
    return updated;
  }

  deleteCategory(id) {
    const idx = this.data.categories.findIndex((c) => c.id === id);
    if (idx === -1) return { category: null, removedAccounts: [] };
    const [category] = this.data.categories.splice(idx, 1);
    const removedAccounts = this.data.accounts.filter((a) => a.provider === id);
    this.data.accounts = this.data.accounts.filter((a) => a.provider !== id);

    if (this.data.filterProvider === id) {
      this.data.filterProvider = 'all';
    }
    if (removedAccounts.some((a) => a.id === this.data.activeAccountId)) {
      this.data.activeAccountId = this.data.accounts[0]?.id || null;
    }

    this.save();
    return { category, removedAccounts };
  }

  addAccount({ provider, name, note, url, color }) {
    const cat = this.getCategory(provider) || this.data.categories[0];
    const providerId = cat ? cat.id : 'claude';
    const existingForProvider = this.data.accounts.filter((a) => a.provider === providerId).length;
    const id = generateId('acct');
    const cleanUrl = this.normalizeUrl(url || (cat ? cat.defaultUrl : 'https://claude.ai'));
    const labelBase = cat ? cat.label : 'Account';

    const account = {
      id,
      provider: providerId,
      name: (name || '').trim() || `${labelBase} ${existingForProvider + 1}`,
      note: (note || '').trim(),
      url: cleanUrl,
      partition: `persist:${id}`,
      color: color || (cat ? cat.color : '#A855F7'),
      createdAt: Date.now()
    };
    this.data.accounts.push(account);
    this.save();
    return account;
  }

  bulkAddAccounts({ provider, count, prefix }) {
    const cat = this.getCategory(provider) || this.data.categories[0];
    const providerId = cat ? cat.id : 'claude';
    const safeCount = Math.max(1, Math.min(25, Number(count) || 1));
    const existingCount = this.data.accounts.filter((a) => a.provider === providerId).length;
    const labelPrefix = (prefix || '').trim() || (cat ? cat.label : 'Account');
    const created = [];

    for (let i = 1; i <= safeCount; i++) {
      const id = generateId('acct');
      const account = {
        id,
        provider: providerId,
        name: `${labelPrefix} ${existingCount + i}`,
        note: '',
        url: cat ? cat.defaultUrl : 'https://claude.ai',
        partition: `persist:${id}`,
        color: cat ? cat.color : '#A855F7',
        createdAt: Date.now()
      };
      this.data.accounts.push(account);
      created.push(account);
    }
    this.save();
    return created;
  }

  updateAccount(id, updates) {
    const idx = this.data.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const current = this.data.accounts[idx];
    const nextProvider = updates.provider || current.provider;
    const cat = this.getCategory(nextProvider);

    const updated = {
      ...current,
      provider: nextProvider,
      name: updates.name !== undefined ? String(updates.name).trim() || current.name : current.name,
      note: updates.note !== undefined ? String(updates.note).trim() : current.note,
      url: updates.url !== undefined ? this.normalizeUrl(updates.url || (cat ? cat.defaultUrl : current.url)) : current.url,
      color: updates.color || (cat ? cat.color : current.color)
    };
    this.data.accounts[idx] = updated;
    this.save();
    return updated;
  }

  deleteAccount(id) {
    const idx = this.data.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const [removed] = this.data.accounts.splice(idx, 1);
    if (this.data.activeAccountId === id) {
      const next = this.data.accounts[idx] || this.data.accounts[idx - 1] || null;
      this.data.activeAccountId = next ? next.id : null;
    }
    this.save();
    return removed;
  }

  reorderAccounts(orderedIds) {
    const map = new Map(this.data.accounts.map((a) => [a.id, a]));
    const reordered = [];
    for (const id of orderedIds) {
      if (map.has(id)) {
        reordered.push(map.get(id));
        map.delete(id);
      }
    }
    for (const leftover of map.values()) {
      reordered.push(leftover);
    }
    this.data.accounts = reordered;
    this.save();
    return reordered;
  }

  setUIState(partial) {
    Object.assign(this.data, partial);
    this.save();
  }

  normalizeUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return 'https://claude.ai';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  }
}

module.exports = { Store };
