// Runs inside every account tab (isolated world).
// 1. Detects when Claude / ChatGPT / Gemini is actively streaming a response.
// 2. Detects rate-limit banners with reset times (outside chat messages).
// 3. Supports inserting prompt snippets & broadcasting prompts into chat inputs.
const { ipcRenderer } = require('electron');

const DIRECT_SELECTORS = [
  '[data-testid="stop-button"]',
  '[data-testid="stop-generating-button"]',
  '[data-testid*="stop-streaming" i]',
  'button[aria-label="Stop response"]',
  'button[aria-label="Stop generating"]',
  'button[aria-label="Stop streaming"]',
  'button.send-button.stop',
  'mat-icon[fonticon="stop"]',
  'mat-icon[data-mat-icon-name="stop"]'
].join(',');

const LOOSE_SELECTORS = 'button[aria-label*="stop" i], [role="button"][aria-label*="stop" i], button[title*="stop" i]';
const STOP_LABEL = /^\s*stop\b/i;
const EXCLUDED = /record|shar|listen|voice|dictat|speak|audio|video|camera|read aloud|playback/i;

function isVisible(el) {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
}

function detectWorking() {
  try {
    for (const el of document.querySelectorAll(DIRECT_SELECTORS)) {
      if (isVisible(el)) return true;
    }
    for (const el of document.querySelectorAll(LOOSE_SELECTORS)) {
      const label = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      if (STOP_LABEL.test(label) && !EXCLUDED.test(label) && isVisible(el)) return true;
    }
  } catch {}
  return false;
}

// Auto-detect rate-limit banners (strictly outside user/assistant message bodies)
const LIMIT_BANNER_SELECTORS = [
  '[role="alert"]',
  '[role="status"]',
  '[data-testid*="limit" i]',
  '[data-testid*="banner" i]',
  '[class*="banner" i]',
  '[class*="toast" i]',
  '[class*="limit" i]',
  '[class*="warning" i]',
  '[class*="notice" i]'
].join(',');

const LIMIT_PHRASE = /(reached your .*limit|message limit|usage limit|limit reached|limit will reset|try again after|resets (?:at|in)|out of free|exceeded your|until \d)/i;
const TIME_HINT = /(\d{1,2}:\d{2}|\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)|\d+\s*(?:hours?|hrs?|hr|minutes?|mins?|min|h|m)\b|\btomorrow\b)/i;

let lastReportedLimit = '';
let lastReportedAt = 0;

function isInsideChatMessage(el) {
  return Boolean(
    el.closest(
      '[data-message-author-role], .markdown, .prose, .font-claude-message, message-content, .model-response-text, pre, code'
    )
  );
}

function scanLimitBanner() {
  try {
    const now = Date.now();
    if (now - lastReportedAt < 120000) return;
    const nodes = document.querySelectorAll(LIMIT_BANNER_SELECTORS);
    for (const el of nodes) {
      if (!isVisible(el) || isInsideChatMessage(el)) continue;
      const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 12 || text.length > 260) continue;
      if (LIMIT_PHRASE.test(text) && TIME_HINT.test(text)) {
        if (text !== lastReportedLimit || now - lastReportedAt > 600000) {
          lastReportedLimit = text;
          lastReportedAt = now;
          ipcRenderer.send('mimind:limitDetected', { text });
        }
        return;
      }
    }
  } catch {}
}

let working = false;
let onStreak = 0;
let offStreak = 0;
let tickCount = 0;

function tick() {
  if (detectWorking()) {
    onStreak += 1;
    offStreak = 0;
  } else {
    offStreak += 1;
    onStreak = 0;
  }

  if (!working && onStreak >= 1) {
    working = true;
    ipcRenderer.send('mimind:activity', { working: true });
  } else if (working && offStreak >= 4) {
    working = false;
    ipcRenderer.send('mimind:activity', { working: false });
  }

  tickCount += 1;
  if (tickCount % 7 === 0) {
    scanLimitBanner();
  }
}

setInterval(tick, 450);

window.addEventListener('beforeunload', () => {
  if (working) {
    working = false;
    ipcRenderer.send('mimind:activity', { working: false, reason: 'unload' });
  }
});

function findChatInput() {
  const candidates = [
    '#prompt-textarea',
    'div.ProseMirror[contenteditable="true"]',
    'rich-textarea .ql-editor[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'div[contenteditable="true"][data-placeholder]',
    'textarea[placeholder*="Ask" i]',
    'textarea[placeholder*="Message" i]',
    'textarea[placeholder*="Prompt" i]',
    'textarea:not([readonly]):not([disabled])',
    '[contenteditable="true"]'
  ];

  for (const sel of candidates) {
    const els = document.querySelectorAll(sel);
    for (const el of els) {
      if (isVisible(el)) return el;
    }
  }
  return null;
}

function findSendButton() {
  const selectors = [
    'button[data-testid="send-button"]',
    'button[aria-label="Send message"]',
    'button[aria-label="Send Message"]',
    'button[aria-label="Send prompt"]',
    'button[aria-label="Submit"]',
    'button.send-button:not(.stop)',
    'button[aria-label*="Send" i]'
  ];

  for (const sel of selectors) {
    const els = document.querySelectorAll(sel);
    for (const el of els) {
      if (isVisible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true') {
        return el;
      }
    }
  }
  return null;
}

function insertTextIntoElement(el, text) {
  el.focus();

  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    const current = el.value || '';
    const next = current ? `${current}\n${text}` : text;
    if (setter) setter.call(el, next);
    else el.value = next;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);

  const inserted = document.execCommand('insertText', false, text);
  if (!inserted) {
    el.textContent = (el.textContent ? el.textContent + '\n' : '') + text;
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  }
  return true;
}

ipcRenderer.on('mimind:injectPrompt', (_e, payload) => {
  const text = String((payload && payload.text) || '');
  const submit = Boolean(payload && payload.submit);
  if (!text) return;

  const el = findChatInput();
  if (!el) return;

  insertTextIntoElement(el, text);

  if (submit) {
    setTimeout(() => {
      const btn = findSendButton();
      if (btn) {
        btn.click();
      } else {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      }
    }, 180);
  }
});
