const DEFAULT_CATEGORIES = [
  {
    id: 'claude',
    label: 'Claude',
    defaultUrl: 'https://claude.ai',
    color: '#D97757',
    icon: 'claude',
    builtin: true,
    allowedHosts: ['claude.ai', 'anthropic.com', 'console.anthropic.com']
  },
  {
    id: 'gemini',
    label: 'Gemini',
    defaultUrl: 'https://gemini.google.com',
    color: '#5B9BF8',
    icon: 'gemini',
    builtin: true,
    allowedHosts: ['gemini.google.com', 'aistudio.google.com', 'google.com']
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    defaultUrl: 'https://chatgpt.com',
    color: '#10B981',
    icon: 'chatgpt',
    builtin: true,
    allowedHosts: ['chatgpt.com', 'chat.openai.com', 'openai.com', 'auth.openai.com']
  }
];

const CATEGORY_PRESETS = [
  { label: 'Perplexity', defaultUrl: 'https://www.perplexity.ai', color: '#22D3EE' },
  { label: 'DeepSeek', defaultUrl: 'https://chat.deepseek.com', color: '#6366F1' },
  { label: 'Grok', defaultUrl: 'https://grok.com', color: '#E4E4E7' },
  { label: 'Gmail', defaultUrl: 'https://mail.google.com', color: '#F43F5E' },
  { label: 'GitHub', defaultUrl: 'https://github.com', color: '#A1A1AA' },
  { label: 'Discord', defaultUrl: 'https://discord.com/app', color: '#818CF8' },
  { label: 'YouTube', defaultUrl: 'https://www.youtube.com', color: '#EF4444' },
  { label: 'X', defaultUrl: 'https://x.com', color: '#D4D4D8' }
];

const CATEGORY_COLORS = [
  '#D97757',
  '#5B9BF8',
  '#10B981',
  '#A855F7',
  '#F43F5E',
  '#F59E0B',
  '#22D3EE',
  '#EC4899',
  '#818CF8',
  '#E4E4E7'
];

const AUTH_HOSTS = [
  'accounts.google.com',
  'accounts.youtube.com',
  'myaccount.google.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'login.live.com',
  'auth0.com',
  'auth.openai.com',
  'auth.anthropic.com',
  'claude.ai',
  'chatgpt.com',
  'openai.com',
  'gemini.google.com',
  'github.com',
  'challenges.cloudflare.com'
];

module.exports = {
  DEFAULT_CATEGORIES,
  CATEGORY_PRESETS,
  CATEGORY_COLORS,
  AUTH_HOSTS
};
