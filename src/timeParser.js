// Parses natural reset time strings copied/highlighted from Claude, ChatGPT, Gemini, etc.
// Examples:
//   "Your limit will reset at 4:00 PM"
//   "Resets in 3 hours 20 minutes"
//   "Try again after 14:30"
//   "Resets tomorrow at 9:00 AM"
//   "4h 15m", "45m", "2 hours", "7pm"

const MONTH_MAP = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11
};

function parseResetTime(rawText, nowMs = Date.now()) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  const now = new Date(nowMs);
  const lower = text.toLowerCase();

  // 1. Relative durations: "3 hours 20 minutes", "4h 15m", "in 45 mins", "2 hrs", "1.5 hours"
  const durRegex = /(\d+(?:\.\d+)?)\s*(days?|d\b|hours?|hrs?|hr\b|h\b|minutes?|mins?|min\b|m\b|seconds?|secs?|sec\b|s\b)/gi;
  let totalMs = 0;
  let durMatches = 0;
  let m;
  while ((m = durRegex.exec(lower)) !== null) {
    // Avoid matching clock times like "4:00 pm" where "m" could be misread
    const idx = m.index;
    const before = lower.slice(Math.max(0, idx - 3), idx);
    const after = lower.slice(idx + m[0].length, idx + m[0].length + 4);
    if (before.includes(':') || /^\s*(am|pm)\b/.test(after)) continue;

    const val = parseFloat(m[1]);
    const unit = m[2];
    if (unit.startsWith('d')) totalMs += val * 86400000;
    else if (unit.startsWith('h')) totalMs += val * 3600000;
    else if (unit.startsWith('m')) totalMs += val * 60000;
    else if (unit.startsWith('s')) totalMs += val * 1000;
    durMatches += 1;
  }

  // Only accept relative match if there's no explicit clock time (or relative is clearly present without am/pm)
  const hasExplicitClock = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:am|pm)\b/i.test(lower);
  if (durMatches > 0 && totalMs >= 30000 && !hasExplicitClock) {
    const until = nowMs + Math.round(totalMs);
    return { until, label: formatResetLabel(until, nowMs) };
  }

  // 2. Explicit clock time: "4:00 PM", "4 pm", "14:30", "tomorrow at 9:15 AM", "Mar 15 at 2:00 PM"
  const clockMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i)
    || lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);

  const isTomorrow = /\btomorrow\b/i.test(lower);

  // Optional explicit month + day: "Mar 15" or "15 Mar"
  let explicitDate = null;
  const md1 = lower.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/i);
  const md2 = lower.match(/\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i);
  if (md1) {
    explicitDate = { month: MONTH_MAP[md1[1].toLowerCase()], day: parseInt(md1[2], 10) };
  } else if (md2) {
    explicitDate = { month: MONTH_MAP[md2[2].toLowerCase()], day: parseInt(md2[1], 10) };
  }

  if (clockMatch) {
    let hours = parseInt(clockMatch[1], 10);
    const minutes = clockMatch[2] ? parseInt(clockMatch[2], 10) : 0;
    const meridiem = clockMatch[3] ? clockMatch[3].replace(/\./g, '').toLowerCase() : null;

    if (meridiem) {
      if (hours < 1 || hours > 12 || minutes > 59) return null;
      if (meridiem === 'pm' && hours !== 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
    } else if (hours > 23 || minutes > 59) {
      return null;
    }

    const target = new Date(nowMs);
    if (explicitDate) {
      target.setMonth(explicitDate.month, explicitDate.day);
      target.setHours(hours, minutes, 0, 0);
      if (target.getTime() <= nowMs - 60000) {
        target.setFullYear(target.getFullYear() + 1);
      }
    } else {
      target.setHours(hours, minutes, 0, 0);
      if (isTomorrow) {
        if (target.getDate() === now.getDate()) {
          target.setDate(target.getDate() + 1);
        }
      } else if (target.getTime() <= nowMs + 30000) {
        // Time already passed today -> roll to tomorrow
        target.setDate(target.getDate() + 1);
      }
    }

    const until = target.getTime();
    return { until, label: formatResetLabel(until, nowMs) };
  }

  // 3. Bare "tomorrow" without clock time -> next day at 9:00 AM
  if (isTomorrow) {
    const target = new Date(nowMs);
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
    const until = target.getTime();
    return { until, label: formatResetLabel(until, nowMs) };
  }

  // 4. Bare relative fallback if clock regex didn't catch anything
  if (durMatches > 0 && totalMs >= 30000) {
    const until = nowMs + Math.round(totalMs);
    return { until, label: formatResetLabel(until, nowMs) };
  }

  return null;
}

function formatRemaining(untilMs, nowMs = Date.now()) {
  const diff = Math.max(0, untilMs - nowMs);
  if (diff <= 0) return '0m';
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

function formatResetLabel(untilMs, nowMs = Date.now()) {
  const d = new Date(untilMs);
  const now = new Date(nowMs);
  const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const rem = formatRemaining(untilMs, nowMs);
  return sameDay ? `${timeStr} (${rem})` : `Tomorrow ${timeStr} (${rem})`;
}

module.exports = { parseResetTime, formatRemaining, formatResetLabel };
