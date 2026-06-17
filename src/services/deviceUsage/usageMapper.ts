export type AppCategory = 'social' | 'entertainment' | 'productivity' | 'other';

const APP_NAME_MAP: Record<string, string> = {
  'com.whatsapp': 'WhatsApp',
  'com.instagram.android': 'Instagram',
  'com.facebook.katana': 'Facebook',
  'com.google.android.youtube': 'YouTube',
  'com.spotify.music': 'Spotify',
  'com.netflix.mediaclient': 'Netflix',
  'com.zhiliaoapp.musically': 'TikTok',
  'com.twitter.android': 'X (Twitter)',
  'com.snapchat.android': 'Snapchat',
  'com.google.android.gm': 'Gmail',
  'com.google.android.chrome': 'Chrome',
  'com.telegram.messenger': 'Telegram',
  'org.telegram.messenger': 'Telegram',
  'com.discord': 'Discord',
};

const APP_ICON_MAP: Record<string, string> = {
  'com.whatsapp': '💬',
  'com.instagram.android': '📸',
  'com.google.android.youtube': '▶️',
  'com.spotify.music': '🎵',
  'com.netflix.mediaclient': '🎬',
  'com.zhiliaoapp.musically': '🎵',
  'com.twitter.android': '🐦',
  'com.snapchat.android': '👻',
  'com.google.android.gm': '📧',
  'com.google.android.chrome': '🌐',
  'com.telegram.messenger': '✈️',
  'org.telegram.messenger': '✈️',
  'com.discord': '🎮',
  'com.facebook.katana': '👥',
};

const SOCIAL_KEYS = ['whatsapp', 'instagram', 'facebook', 'twitter', 'snapchat', 'telegram', 'discord'];
const ENTERTAINMENT_KEYS = ['youtube', 'netflix', 'musically', 'tiktok', 'spotify'];
const PRODUCTIVITY_KEYS = ['gmail', 'chrome', 'calendar', 'docs'];

const capitalize = (value: string): string => {
  if (!value) return 'App';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
};

export function getAppDisplayName(packageName: string): string {
  if (APP_NAME_MAP[packageName]) {
    return APP_NAME_MAP[packageName];
  }

  const lastPart = packageName.split('.').pop() || 'app';
  const normalized = lastPart.replace(/[_-]/g, ' ').trim();

  return normalized
    .split(' ')
    .filter(Boolean)
    .map(capitalize)
    .join(' ');
}

export function getAppIcon(packageName: string): string {
  return APP_ICON_MAP[packageName] || '📱';
}

export function getAppCategory(packageName: string): AppCategory {
  const target = packageName.toLowerCase();

  if (SOCIAL_KEYS.some((key) => target.includes(key))) {
    return 'social';
  }

  if (ENTERTAINMENT_KEYS.some((key) => target.includes(key))) {
    return 'entertainment';
  }

  if (PRODUCTIVITY_KEYS.some((key) => target.includes(key))) {
    return 'productivity';
  }

  return 'other';
}

export function formatDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);

  if (totalMinutes <= 0) {
    return '0min';
  }

  if (totalMinutes < 60) {
    return `${totalMinutes}min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}min`;
}

export function getTodayRange(): { start: number; end: number } {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  return {
    start: start.getTime(),
    end: now.getTime(),
  };
}

export function getWeekRange(weeksAgo = 0): { start: number; end: number } {
  const now = new Date();
  const shiftedNow = new Date(now.getTime() - weeksAgo * 7 * 24 * 60 * 60 * 1000);
  const start = new Date(shiftedNow.getTime() - 6 * 24 * 60 * 60 * 1000);
  start.setHours(0, 0, 0, 0);

  return {
    start: start.getTime(),
    end: shiftedNow.getTime(),
  };
}

export function getCategoryColor(category: string): string {
  switch (category) {
    case 'social':
      return '#7C6FCD';
    case 'entertainment':
      return '#FF6B6B';
    case 'productivity':
      return '#4ECDC4';
    default:
      return '#6B6B8A';
  }
}
