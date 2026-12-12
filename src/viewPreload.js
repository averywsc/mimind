// Runs inside every account tab (isolated world).
// 1. Detects when Claude / ChatGPT / Gemini is actively streaming a response.
// 2. Supports inserting prompt snippets & broadcasting prompts into chat inputs.
// 3. Reads currently selected text for 1-key cooldown capture (Ctrl+Shift+L).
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
  } catch {
    // Ignore transient DOM errors
  }
  return false;
}

let working = false;
let onStreak = 0;
let offStreak = 0;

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
}

setInterval(tick, 450);

window.addEventListener('beforeunload', () => {
  if (working) {
    working = false;
    ipcRenderer.send('mimind:activity', { working: false, reason: 'unload' });
  }
});

// Find the primary chat input editor on Claude, ChatGPT, Gemini, Perplexity, etc.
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

  // ContentEditable (ProseMirror on Claude, ChatGPT, Quill on Gemini)
  const sel = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);

  // execCommand('insertText') triggers ProseMirror / React / Angular listeners reliably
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
