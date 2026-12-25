'use strict';

const STORAGE_KEY = 'daily_flow_liquid_glass_v2';
const APP_VERSION = '5.3.6';
const dirtyDayChannels = new Set(['yesterday', 'today', 'tomorrow']);
const dirtyTabViews = new Set(['stats', 'settings']);
function markSecondaryTabsDirty(tabs = ['stats', 'settings']) {
  tabs.forEach((t) => dirtyTabViews.add(t));
}
let lastIslandLayoutSig = '';
let pendingNativeNotifPermResolver = null;
let pendingNativeNotifPermTimer = null;
let syncViewportCallback = null;
const nativeViewportInsets = { top: 0, bottom: 0, ime: 0 };
let nativeInsetsRafPending = false;
let audioCtx = null;
let bottomNavSettleTimer = null;
let homeMoreMenuCloseTimer = null;
let memoryFallbackStorage = null;
let suppressNextCardClick = false;
let dayPagerCleanupTimer = null;
let pendingDayPagerCommitKey = null;
let activeAmbientCleanup = null;
let activeAmbientGainNode = null;
let cmdSelectedIndex = 0;
let currentCmdItems = [];
let draggedTaskId = null;
let syncBackLayerCallback = null;
let composerShutterController = null;
let mainStageDepthTimer = null;
let storageQuotaWarned = false;
let pendingOfflineFocusCompletionMinutes = null;
let isSubmittingComposer = false;
let composerFormDirty = true;
let composerFormSyncSignature = '';
let hasInitializedApp = false;
let islandTeardropTimer = null;
let islandTeardropRaf = null;
let islandContentMorphTimer = null;
let islandLastSatelliteVisible = false;
let islandLastVisualMode = 'idle';
let islandCollapsedFromExpandedAt = 0;
let islandDemoActive = false;
let islandDemoForceHide = false;
let islandDemoTimer = null;
let islandDemoFinishTimer = null;
let lastTimelineNowMinuteKey = '';
let deferredTaskListRerenderTimer = null;
let cachedMotionScaleFactor = 1;
let deferredBackLayerTimer = null;
let deferredStorageSizeTimer = null;
let pendingTabCommitRafId = null;

/* ==================== کانال‌ها و شناسه‌های موتور نوتیفیکیشن بومی ==================== */
const NOTIFICATION_CHANNELS = {
  tasks: 'daily_flow_reminders',
  focus: 'daily_flow_focus',
  daily: 'daily_flow_daily_streak',
};
const FOCUS_TIMER_NOTIF_ID = 'focus_timer_session_end';
const DAILY_STREAK_NOTIF_ID = 'daily_streak_evening_reminder';
const inPageScheduledTimers = new Map();

/* تابع کشسانی لبه iOS Rubber-Banding برای حس لمسی واقعی هنگام کشیدن بیش از حد */
function computeIosRubberBand(offset, dimension = 64) {
  const absOffset = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;
  const damped = (absOffset * dimension * 0.52) / (absOffset + dimension);
  return sign * damped;
}

const DEFAULT_FOLDERS = [
  { name: 'شخصی', emoji: '', icon: 'user', dotColor: '#0F766E', builtIn: true },
  { name: 'کار', emoji: '', icon: 'briefcase', dotColor: '#2563EB', builtIn: true },
  { name: 'یادگیری', emoji: '', icon: 'book', dotColor: '#7C3AED', builtIn: true },
  { name: 'سلامتی', emoji: '', icon: 'leaf', dotColor: '#16A34A', builtIn: true },
];

const NOTE_TAGS = {
  general: {
    key: 'general',
    label: 'عمومی',
    emoji: '📝',
    icon: 'doc-text',
    badgeClass: 'bg-white/10 text-slate-300 border-white/15',
  },
  idea: {
    key: 'idea',
    label: 'ایده',
    emoji: '💡',
    icon: 'lightbulb',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  },
  quote: {
    key: 'quote',
    label: 'نقل‌قول',
    emoji: '💬',
    icon: 'quote',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  },
  later: {
    key: 'later',
    label: 'مراجعه بعدی',
    emoji: '🔖',
    icon: 'bookmark',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
  },
};

const ACCENT_PALETTES = {
  mint: {
    label: 'کاج',
    hex: '#4FD1C5',
    strong: '#2CB5A8',
    rgb: '79, 209, 197',
    lightHex: '#0F766E',
    lightStrong: '#115E59',
    lightRgb: '15, 118, 110',
  },
  ocean: {
    label: 'اقیانوسی',
    hex: '#60A5FA',
    strong: '#3B82F6',
    rgb: '96, 165, 250',
    lightHex: '#2563EB',
    lightStrong: '#1D4ED8',
    lightRgb: '37, 99, 235',
  },
  violet: {
    label: 'بنفش',
    hex: '#A78BFA',
    strong: '#8B5CF6',
    rgb: '167, 139, 250',
    lightHex: '#7C3AED',
    lightStrong: '#6D28D9',
    lightRgb: '124, 58, 237',
  },
  amber: {
    label: 'کهربایی',
    hex: '#FBBF24',
    strong: '#F59E0B',
    rgb: '251, 191, 36',
    lightHex: '#D97706',
    lightStrong: '#B45309',
    lightRgb: '217, 119, 6',
  },
  emerald: {
    label: 'زمردی',
    hex: '#34D399',
    strong: '#10B981',
    rgb: '52, 211, 153',
    lightHex: '#059669',
    lightStrong: '#047857',
    lightRgb: '5, 150, 105',
  },
};

const LEGACY_WORLD_ALIASES = {
  glacier: 'misty',
  aurora: 'ember',
};

const ALIVE_WORLDS = {
  porcelain: {
    id: 'porcelain',
    label: 'سرامیک گرم',
    shortLabel: 'سرامیک',
    isLight: true,
    bgHex: '#F6F5F2',
    defaultAccent: 'mint',
    icon: 'sun',
    desc: 'بوم کاغذی-سرامیکی روشن با خطوط ظریف و کنتراست آرام',
  },
  misty: {
    id: 'misty',
    label: 'مه کوهستان',
    shortLabel: 'مه کوهستان',
    isLight: false,
    bgHex: '#12171D',
    defaultAccent: 'mint',
    icon: 'gem',
    desc: 'فضای دودی سرد کوهستانی با عمق آرام و شیشه خوانا',
  },
  graphite: {
    id: 'graphite',
    label: 'خاکستر نرم',
    shortLabel: 'خاکستر',
    isLight: false,
    bgHex: '#141415',
    defaultAccent: 'mint',
    icon: 'moon',
    desc: 'گرافیت خنثی و دقیق برای استفاده طولانی بدون خستگی چشم',
  },
  pine: {
    id: 'pine',
    label: 'کاج شب',
    shortLabel: 'کاج شب',
    isLight: false,
    bgHex: '#0E1514',
    defaultAccent: 'emerald',
    icon: 'leaf',
    desc: 'ته‌رنگ سبز کاج تاریک و آرام در پس‌زمینه',
  },
  tide: {
    id: 'tide',
    label: 'اقیانوس آرام',
    shortLabel: 'اقیانوس',
    isLight: false,
    bgHex: '#0E151E',
    defaultAccent: 'ocean',
    icon: 'waves',
    desc: 'آبی تیره ساحلی با آرامش بالا برای تمرکز شبانه',
  },
  ember: {
    id: 'ember',
    label: 'غروب آرام',
    shortLabel: 'غروب',
    isLight: false,
    bgHex: '#171312',
    defaultAccent: 'amber',
    icon: 'orbit',
    desc: 'زغالی گرم غروب با ته‌نور ملایم بدون خیرگی',
  },
};

function normalizeAliveWorldId(rawId) {
  const mapped = LEGACY_WORLD_ALIASES[rawId] || rawId;
  return ALIVE_WORLDS[mapped] ? mapped : null;
}

const WORLD_WALLPAPER_FILES = {
  porcelain: { sharp: './wallpapers/porcelain.webp', soft: './wallpapers/porcelain-soft.webp', mist: './wallpapers/porcelain-mist.webp' },
  misty: { sharp: './wallpapers/misty.webp', soft: './wallpapers/misty-soft.webp', mist: './wallpapers/misty-mist.webp' },
  graphite: { sharp: './wallpapers/graphite.webp', soft: './wallpapers/graphite-soft.webp', mist: './wallpapers/graphite-mist.webp' },
  pine: { sharp: './wallpapers/pine.webp', soft: './wallpapers/pine-soft.webp', mist: './wallpapers/pine-mist.webp' },
  tide: { sharp: './wallpapers/tide.webp', soft: './wallpapers/tide-soft.webp', mist: './wallpapers/tide-mist.webp' },
  ember: { sharp: './wallpapers/ember.webp', soft: './wallpapers/ember-soft.webp', mist: './wallpapers/ember-mist.webp' },
};

const RADAR_AXES = {
  mind: {
    key: 'mind',
    label: 'ذهن',
    emoji: '🧠',
    icon: 'brain',
    tip: 'مطالعه، یادگیری، مدیتیشن، نوشتن و تمرین‌های تمرکز ذهن',
  },
  efficiency: {
    key: 'efficiency',
    label: 'کارایی',
    emoji: '🚀',
    icon: 'bolt',
    tip: 'پروژه‌های کاری، برنامه‌ریزی، تحویل به‌موقع و خروجی‌های کلیدی',
  },
  discipline: {
    key: 'discipline',
    label: 'انضباط',
    emoji: '🛡️',
    icon: 'shield',
    tip: 'عادت‌های روزانه تکراری، نظم شخصی، پایبندی و تداوم استریک',
  },
  body: {
    key: 'body',
    label: 'جسم',
    emoji: '💪',
    icon: 'pulse',
    tip: 'ورزش، تغذیه سالم، نوشیدن آب، خواب منظم و تحرک بدنی',
  },
};

/* ==================== موتور یکپارچه آیکون‌های برداری پویا (SF Symbols / Telegram Minimal SVG) ==================== */
const EXTRA_SF_SVG_PATHS = {
  moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />',
  plus: '<path d="M12 5v14M5 12h14" />',
  pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1.2" /><rect x="14" y="5" width="3.5" height="14" rx="1.2" />',
  chart: '<path d="M4.5 19.5V12m5 7.5V7.5m5 12v-5.5m5 5.5V4.5" />',
  settings: '<circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />',
  edit: '<path d="M16.5 4.5 19.5 7.5 8 19H5v-3L16.5 4.5Z" />',
  bell: '<path d="M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z" /><path d="M10.3 19.5a1.9 1.9 0 0 0 3.4 0" />',
  'bell-off': '<path d="M18 8.5a6 6 0 0 0-9.3-5M6.3 7.2A6 6 0 0 0 6 8.5c0 6-2.5 7.5-2.5 7.5h12.8" /><path d="M10.3 19.5a1.9 1.9 0 0 0 3.4 0M3.5 3.5l17 17" />',
  warning: '<path d="M12 4.2 3.4 19h17.2L12 4.2Z" /><path d="M12 9.8v4.2M12 16.8h.01" />',
  undo: '<path d="M9 7 4.5 11.5 9 16" /><path d="M5 11.5h9.2a4.8 4.8 0 0 1 0 9.6H12" />',
  refresh: '<path d="M20 7.5A8.2 8.2 0 0 0 5.6 6.2M4 16.5a8.2 8.2 0 0 0 14.4 1.3" /><path d="M16.5 7.5H20V4M7.5 16.5H4V20" />',
  mobile: '<rect x="6.5" y="3" width="11" height="18" rx="2.2" /><path d="M11 17.5h2" />',
  scale: '<path d="M12 4.5v15M7 19.5h10M5 8.5h14M6.5 8.5 4 14h5l-2.5-5.5ZM17.5 8.5 15 14h5l-2.5-5.5Z" />',
};

const TOAST_ICON_SF_MAP = {
  '✨': { name: 'sparkles', cls: 'text-[#7fd5d8]' },
  '🎉': { name: 'sparkles', cls: 'text-emerald-300' },
  '✅': { name: 'check-circle', cls: 'text-emerald-300' },
  '⚠️': { name: 'warning', cls: 'text-amber-300' },
  '🗑️': { name: 'trash', cls: 'text-rose-300' },
  '🧹': { name: 'trash', cls: 'text-rose-300' },
  '↩️': { name: 'undo', cls: 'text-[#7fd5d8]' },
  '🔄': { name: 'refresh', cls: 'text-[#7fd5d8]' },
  '⏰': { name: 'alarm', cls: 'text-sky-300' },
  '🎯': { name: 'target', cls: 'text-[#7fd5d8]' },
  '☀️': { name: 'sun', cls: 'text-amber-300' },
  '🌅': { name: 'sunrise', cls: 'text-amber-300' },
  '📓': { name: 'notebook', cls: 'text-[#7fd5d8]' },
  '📋': { name: 'copy', cls: 'text-[#7fd5d8]' },
  '💾': { name: 'save', cls: 'text-[#7fd5d8]' },
  '🔔': { name: 'bell', cls: 'text-[#7fd5d8]' },
  '🔕': { name: 'bell-off', cls: 'text-[#93a3a5]' },
  '📲': { name: 'mobile', cls: 'text-[#7fd5d8]' },
  '📁': { name: 'folder', cls: 'text-[#7fd5d8]' },
  '🖼️': { name: 'photo', cls: 'text-[#7fd5d8]' },
};

function renderSfIconHtml(name, sizeClass = 'w-3.5 h-3.5', extraClass = '') {
  const cls = `sf-icon ${sizeClass} shrink-0 pointer-events-none${extraClass ? ` ${extraClass}` : ''}`;
  if (EXTRA_SF_SVG_PATHS[name]) {
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA_SF_SVG_PATHS[name]}</svg>`;
  }
  return `<svg class="${cls}" aria-hidden="true"><use href="#sf-${escapeHtml(name)}" /></svg>`;
}

function renderToastIconHtml(rawIcon, sizeClass = 'w-4 h-4') {
  const key = String(rawIcon || '✨').trim();
  const mapped = TOAST_ICON_SF_MAP[key];
  if (mapped) {
    return renderSfIconHtml(mapped.name, sizeClass, mapped.cls);
  }
  return renderSfIconHtml('sparkles', sizeClass, 'text-[#7fd5d8]');
}

const state = {
  tasks: [],
  selectedDayView: 'today',
  taskViewMode: 'list',
  filter: 'all',
  folderFilter: 'all',
  searchQuery: '',
  selectedCategory: 'شخصی',
  activeTab: 'tasks',
  focusedTaskId: null,
  focusDurationMinutes: 25,
  focusSeconds: 25 * 60,
  focusRemainingMs: 25 * 60 * 1000,
  focusEndTimestamp: null,
  focusLastRenderedSecond: 25 * 60,
  focusRunning: false,
  focusIntervalId: null,
  focusHistory: {},
  ambientMode: 'off',
  ambientVolume: 45,
  zenMode: false,
  islandMode: 'idle',
  islandSeparation: 'teardrop',
  islandProgressRing: true,
  islandContentBlur: true,
  islandMorphHaptics: true,
  activeIslandToast: null,
  toastTimeout: null,
  toastActionCallback: null,
  pendingUpdateWorker: null,
  pendingUpdateVersionMeta: null,
  isApplyingUpdate: false,
  undoSnapshot: null,
  moveUndoSnapshot: null,
  noteUndoSnapshot: null,
  soundEnabled: true,
  dailyReminderEnabled: false,
  dailyReminderTime: '21:00',
  gpuQualityMode: 'auto',
  motionProfile: 'hyper',
  detectedHz: 120,
  activeGpuTier: 'ultra',
  autoSortCompleted: false,
  privacyBlur: false,
  dailyGoal: 5,
  accentTheme: 'mint',
  colorMode: 'light',
  aliveWorld: 'porcelain',
  lastDarkWorld: 'misty',
  glassStyle: 'tinted',
  reduceTransparency: false,
  wallpaperEnabled: false,
  wallpaperDepth: 'soft',
  wallpaperSource: 'theme',
  cardRadius: 16,
  customFolders: [],
  quickNotes: [],
  notebookFilter: 'all',
  notebookSearchQuery: '',
  editingNoteId: null,
  draftNoteTag: 'general',
  draftNotePinned: false,
  dailyHistory: {},
  clearedCompletedHistory: {},
  lastHabitResetDay: '',
  weeklyChartMode: 'tasks',
  selectedHeatmapDayKey: '',
  selectedRadarAxis: 'all',
  radarCurrentScores: { mind: 20, efficiency: 20, discipline: 20, body: 20 },
  radarAnimFrame: null,
  editingTaskId: null,
  editingTaskDayView: 'today',
  inspectedTaskId: null,
  draftEditCategory: 'شخصی',
  draftEditDay: 'today',
  draftEditUrgent: false,
  draftEditHabit: false,
  draftEditReminderTime: '',
  draftFolderEmoji: '🎓',
  composerSubtasks: [],
  composerDay: 'today',
  composerCategory: 'شخصی',
  composerAutoComplete: true,
  composerUrgent: false,
  composerHabit: false,
  composerReminderTime: '',
  profile: {
    name: 'دوست من',
    bio: 'تمرکز عمیق و پیشرفت روزانه',
    avatar: '🧑‍💻',
    photoDataUrl: '',
  },
  streak: {
    count: 1,
    lastActiveDay: '',
  },
  draftAvatar: '🧑‍💻',
  draftPhotoDataUrl: '',
};

/* ==================== لایه ارتباطی یکپارچه نوتیفیکیشن (APK بومی + مرورگر) ==================== */
function hasNativeSchedulerBridge() {
  return Boolean(
    window.AndroidNative &&
      typeof window.AndroidNative.scheduleNotification === 'function' &&
      typeof window.AndroidNative.showInstantNotification === 'function'
  );
}

function getNotificationPermissionStatus() {
  if (window.AndroidNative) {
    if (typeof window.AndroidNative.hasNotificationPermission === 'function') {
      try {
        return window.AndroidNative.hasNotificationPermission() ? 'granted' : 'denied';
      } catch (e) {
        return 'denied';
      }
    }
    return 'needs_apk_update';
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

async function requestAppNotificationPermission() {
  if (window.AndroidNative) {
    if (getNotificationPermissionStatus() === 'granted') {
      updateNotificationSettingsUI();
      return true;
    }
    if (typeof window.AndroidNative.requestNotificationPermission === 'function') {
      return new Promise((resolve) => {
        if (pendingNativeNotifPermTimer) {
          clearTimeout(pendingNativeNotifPermTimer);
          pendingNativeNotifPermTimer = null;
        }
        if (typeof pendingNativeNotifPermResolver === 'function') {
          try {
            pendingNativeNotifPermResolver(getNotificationPermissionStatus() === 'granted');
          } catch (e) {}
        }
        pendingNativeNotifPermResolver = (granted) => {
          if (pendingNativeNotifPermTimer) {
            clearTimeout(pendingNativeNotifPermTimer);
            pendingNativeNotifPermTimer = null;
          }
          pendingNativeNotifPermResolver = null;
          resolve(Boolean(granted));
        };
        pendingNativeNotifPermTimer = setTimeout(() => {
          pendingNativeNotifPermTimer = null;
          if (pendingNativeNotifPermResolver) {
            const done = pendingNativeNotifPermResolver;
            pendingNativeNotifPermResolver = null;
            done(getNotificationPermissionStatus() === 'granted');
          }
        }, 12000);
        try {
          window.AndroidNative.requestNotificationPermission();
        } catch (e) {
          if (pendingNativeNotifPermResolver) {
            const done = pendingNativeNotifPermResolver;
            pendingNativeNotifPermResolver = null;
            done(false);
          }
        }
      });
    }
    updateNotificationSettingsUI();
    return getNotificationPermissionStatus() === 'granted';
  }
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  try {
    const res = await Notification.requestPermission();
    updateNotificationSettingsUI();
    return res === 'granted';
  } catch (e) {
    return false;
  }
}

function canScheduleExactAlarmsStatus() {
  if (window.AndroidNative && typeof window.AndroidNative.canScheduleExactAlarms === 'function') {
    try {
      return Boolean(window.AndroidNative.canScheduleExactAlarms());
    } catch (e) {
      return true;
    }
  }
  return true;
}

function showInstantAppNotification({ idKey, title, body, channelId }) {
  const safeId = String(idKey || `instant_${Date.now()}`);
  const safeTitle = String(title || 'Daily Flow');
  const safeBody = String(body || '');
  const safeChannel = channelId || NOTIFICATION_CHANNELS.tasks;

  if (window.AndroidNative && typeof window.AndroidNative.showInstantNotification === 'function') {
    try {
      return Boolean(
        window.AndroidNative.showInstantNotification(safeId, safeTitle, safeBody, safeChannel)
      );
    } catch (e) {}
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready
          .then((reg) => {
            if (reg && typeof reg.showNotification === 'function') {
              reg.showNotification(safeTitle, {
                body: safeBody,
                icon: './icon-192.png',
                badge: './icon-192.png',
                tag: safeId,
              });
            }
          })
          .catch(() => {});
        return true;
      }
      new Notification(safeTitle, { body: safeBody, icon: './icon-192.png', tag: safeId });
      return true;
    } catch (e) {}
  }

  return false;
}

function cancelAppNotification(idKey) {
  const safeId = String(idKey || '');
  if (!safeId) return;

  if (inPageScheduledTimers.has(safeId)) {
    clearTimeout(inPageScheduledTimers.get(safeId));
    inPageScheduledTimers.delete(safeId);
  }

  if (window.AndroidNative && typeof window.AndroidNative.cancelNotification === 'function') {
    try {
      window.AndroidNative.cancelNotification(safeId);
    } catch (e) {}
  }
}

function scheduleAppNotification({ idKey, triggerAtMillis, title, body, channelId, repeatDaily = false }) {
  const safeId = String(idKey || '');
  const targetMs = Number(triggerAtMillis) || 0;
  if (!safeId || targetMs <= Date.now() + 1000) {
    cancelAppNotification(safeId);
    return false;
  }

  if (inPageScheduledTimers.has(safeId)) {
    clearTimeout(inPageScheduledTimers.get(safeId));
    inPageScheduledTimers.delete(safeId);
  }

  const safeTitle = String(title || 'Daily Flow');
  const safeBody = String(body || '');
  const safeChannel = channelId || NOTIFICATION_CHANNELS.tasks;
  let scheduledNative = false;

  if (window.AndroidNative && typeof window.AndroidNative.scheduleNotification === 'function') {
    try {
      scheduledNative = Boolean(
        window.AndroidNative.scheduleNotification(
          safeId,
          Math.round(targetMs),
          safeTitle,
          safeBody,
          safeChannel,
          Boolean(repeatDaily)
        )
      );
    } catch (e) {
      scheduledNative = false;
    }
  }

  const delayMs = targetMs - Date.now();
  if (!scheduledNative && delayMs > 0 && delayMs <= 24 * 60 * 60 * 1000) {
    const tid = setTimeout(() => {
      inPageScheduledTimers.delete(safeId);
      showInstantAppNotification({
        idKey: safeId,
        title: safeTitle,
        body: safeBody,
        channelId: safeChannel,
      });
      if (repeatDaily) {
        scheduleAppNotification({
          idKey: safeId,
          triggerAtMillis: targetMs + 24 * 60 * 60 * 1000,
          title: safeTitle,
          body: safeBody,
          channelId: safeChannel,
          repeatDaily: true,
        });
      }
    }, delayMs);
    inPageScheduledTimers.set(safeId, tid);
  }

  return scheduledNative || inPageScheduledTimers.has(safeId);
}

/* ==================== زمان‌بندی یادآور روزانه و حفظ استریک ==================== */
function parseReminderTimeParts(timeStr) {
  const clean = normalizeReminderTime(timeStr) || '21:00';
  const [hStr, mStr] = clean.split(':');
  return {
    hour: Number(hStr) || 21,
    minute: Number(mStr) || 0,
  };
}

function syncDailyStreakReminderNotification(silent = true, fromStartup = false) {
  if (!state.dailyReminderEnabled) {
    cancelAppNotification(DAILY_STREAK_NOTIF_ID);
    updateNotificationSettingsUI();
    return false;
  }

  const normalizedTime = normalizeReminderTime(state.dailyReminderTime) || '21:00';
  state.dailyReminderTime = normalizedTime;
  const { hour, minute } = parseReminderTimeParts(normalizedTime);

  const todayTasks = getTasksForDayView('today');
  const remainingCount = todayTasks.filter((t) => !t.completed).length;
  const allTodayCompleted = todayTasks.length > 0 && remainingCount === 0;
  const userName = (state.profile && state.profile.name) || 'دوست من';
  const streakDays = toPersianDigits(state.streak.count || 1);

  const now = new Date();
  const target = new Date();
  target.setHours(hour, minute, 0, 0);

  if (target.getTime() <= now.getTime() + 2000 || allTodayCompleted) {
    target.setDate(target.getDate() + 1);
  }

  const title = '🔥 یادآور برنامه روزانه و حفظ استریک';
  const body =
    remainingCount > 0 && !allTodayCompleted
      ? `${userName}، هنوز ${toPersianDigits(remainingCount)} کار از برنامه امروزت باقی مانده. برای حفظ استریک ${streakDays} روزه سر بزن.`
      : `${userName}، وقت مرور برنامه روزانه و حفظ استریک ${streakDays} روزه است.`;

  const ok = scheduleAppNotification({
    idKey: DAILY_STREAK_NOTIF_ID,
    triggerAtMillis: target.getTime(),
    title,
    body,
    channelId: NOTIFICATION_CHANNELS.daily,
    repeatDaily: true,
  });

  updateNotificationSettingsUI();
  if (!silent && !fromStartup) {
    triggerIslandToast(
      '⏰',
      `یادآور روزانه روی ساعت ${toPersianDigits(normalizedTime)} تنظیم شد`
    );
  }
  return ok;
}

function syncPersianTimePill(pillId, displayId, rawTime, emptyLabel = 'تنظیم ساعت') {
  const pillEl = document.getElementById(pillId);
  const displayEl = document.getElementById(displayId);
  const norm = normalizeReminderTime(rawTime);
  if (displayEl) {
    displayEl.textContent = norm ? toPersianDigits(norm) : emptyLabel;
  }
  if (pillEl) {
    pillEl.classList.toggle('has-time', Boolean(norm));
  }
}

function updateNotificationSettingsUI() {
  const permStatus = getNotificationPermissionStatus();
  const permValEl = document.getElementById('tg-val-notif-permission');
  const permSubEl = document.getElementById('tg-notif-permission-subtext');
  if (permValEl) {
    if (permStatus === 'granted') {
      permValEl.textContent = 'فعال ✓';
    } else if (permStatus === 'needs_apk_update') {
      permValEl.textContent = 'نیاز به APK جدید';
    } else if (permStatus === 'denied') {
      permValEl.textContent = 'غیرفعال — فعال‌سازی ‹';
    } else {
      permValEl.textContent = 'نیاز به مجوز ‹';
    }
  }
  if (permSubEl) {
    permSubEl.textContent =
      permStatus === 'granted'
        ? 'نوتیفیکیشن یادآور کارها و پایان تمرکز آماده ارسال است'
        : 'برای دریافت یادآور در حالت قفل گوشی مجوز اعلان را فعال کن';
  }

  const dailySwitch = document.getElementById('tg-switch-daily-reminder');
  const dailyInput = document.getElementById('daily-reminder-time-input');
  const dailySub = document.getElementById('tg-daily-reminder-subtext');
  const dailyNormTime = normalizeReminderTime(state.dailyReminderTime) || '21:00';
  setTgSwitchState(dailySwitch, Boolean(state.dailyReminderEnabled), false);
  if (dailyInput && document.activeElement !== dailyInput) {
    dailyInput.value = dailyNormTime;
  }
  syncPersianTimePill('daily-reminder-time-pill', 'daily-reminder-time-display', dailyNormTime, '۲۱:۰۰');
  if (dailySub) {
    const fmtTime = toPersianDigits(dailyNormTime);
    dailySub.textContent = state.dailyReminderEnabled
      ? `فعال — یادآوری روزانه ساعت ${fmtTime}`
      : 'یادآوری روزانه اگر کار انجام‌نشده باقی مانده باشد';
  }

  const exactValEl = document.getElementById('tg-val-exact-alarm');
  if (exactValEl) {
    const canExact = canScheduleExactAlarmsStatus();
    exactValEl.textContent = canExact ? 'دقیق ✓' : 'تنظیم مجوز ‹';
  }
}

/* ==================== بازیابی تسک متمرکز در کل کارها (باگ ۴) ==================== */
function getFocusedTaskForDisplay() {
  if (state.focusedTaskId) {
    const raw = state.tasks.find((t) => t.id === state.focusedTaskId);
    if (raw) {
      const targetDayKey = raw.isHabit ? getTodayKey() : raw.scheduledDate || getTodayKey();
      const dayState = getTaskStateForDayKey(raw, targetDayKey);
      return {
        ...raw,
        completed: dayState.completed,
        subtasks: dayState.subtasks,
        _viewDayKey: targetDayKey,
      };
    }
  }
  return getSmartFocusCandidate();
}

/* ==================== اتصال تایمر تمرکز به نوتیفیکیشن بومی ==================== */
function cancelFocusEndNotification() {
  cancelAppNotification(FOCUS_TIMER_NOTIF_ID);
}

function scheduleFocusEndNotification() {
  if (!state.focusRunning || typeof state.focusEndTimestamp !== 'number') {
    cancelFocusEndNotification();
    return;
  }
  if (state.focusEndTimestamp <= Date.now() + 1500) {
    cancelFocusEndNotification();
    return;
  }

  const focusedTask = getFocusedTaskForDisplay();
  const minsLabel = toPersianDigits(state.focusDurationMinutes || 25);
  const title = 'پایان جلسه تمرکز';
  const body = focusedTask
    ? `جلسه ${minsLabel} دقیقه‌ای روی «${focusedTask.title}» پایان یافت.`
    : `جلسه تمرکز ${minsLabel} دقیقه‌ای کامل شد.`;

  scheduleAppNotification({
    idKey: FOCUS_TIMER_NOTIF_ID,
    triggerAtMillis: state.focusEndTimestamp,
    title,
    body,
    channelId: NOTIFICATION_CHANNELS.focus,
    repeatDaily: false,
  });
}

/* ==================== زمان‌بندی و لغو یادآور ساعت‌دار کارها ==================== */
function normalizeReminderTime(rawTime) {
  const clean = String(rawTime || '').trim();
  const match = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return '';
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function hasTodayTimePassed(timeStr) {
  const norm = normalizeReminderTime(timeStr);
  if (!norm) return false;
  const { hour, minute } = parseReminderTimeParts(norm);
  const candidate = new Date();
  candidate.setHours(hour, minute, 0, 0);
  return candidate.getTime() <= Date.now() + 5000;
}

function getTaskReminderAlarmKey(taskId) {
  return `task_reminder_${String(taskId || '')}`;
}

function parseDateKeyToLocalDate(dayKey) {
  const parts = String(dayKey || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
}

function cancelTaskReminderNotification(taskId) {
  if (!taskId) return;
  cancelAppNotification(getTaskReminderAlarmKey(taskId));
}

function scheduleTaskReminderNotification(task) {
  if (!task || !task.id) return false;
  const alarmKey = getTaskReminderAlarmKey(task.id);
  const reminderTime = normalizeReminderTime(task.reminderTime);

  // باگ ۲: تفکیک عادت‌ها از کارهای یک‌باره تا تیک زدن عادت امروز آلارم فردای آن را لغو نکند
  if (!reminderTime) {
    cancelAppNotification(alarmKey);
    return false;
  }

  if (!task.isHabit && task.completed) {
    cancelAppNotification(alarmKey);
    return false;
  }

  const { hour, minute } = parseReminderTimeParts(reminderTime);
  const now = Date.now();
  const todayKey = getTodayKey();
  const userName = (state.profile && state.profile.name) || 'دوست من';
  const title = `⏰ یادآور کار: ${task.title}`;
  const body = task.description
    ? `${task.description}`
    : `${userName}، وقت انجام «${task.title}» (${getFolderDisplay(task.category)}) رسیده است.`;

  if (task.isHabit) {
    const target = new Date();
    target.setHours(hour, minute, 0, 0);
    if (task.completed || target.getTime() <= now + 1000) {
      target.setDate(target.getDate() + 1);
    }
    return scheduleAppNotification({
      idKey: alarmKey,
      triggerAtMillis: target.getTime(),
      title,
      body,
      channelId: NOTIFICATION_CHANNELS.tasks,
      repeatDaily: true,
    });
  }

  const targetDayKey = task.scheduledDate || todayKey;
  if (targetDayKey < todayKey) {
    cancelAppNotification(alarmKey);
    return false;
  }

  const targetDate = parseDateKeyToLocalDate(targetDayKey);
  targetDate.setHours(hour, minute, 0, 0);

  if (targetDate.getTime() <= now + 1000) {
    cancelAppNotification(alarmKey);
    return false;
  }

  return scheduleAppNotification({
    idKey: alarmKey,
    triggerAtMillis: targetDate.getTime(),
    title,
    body,
    channelId: NOTIFICATION_CHANNELS.tasks,
    repeatDaily: false,
  });
}

function syncAllTaskReminderNotifications() {
  if (!Array.isArray(state.tasks)) return;
  state.tasks.forEach((task) => {
    scheduleTaskReminderNotification(task);
  });
}

/* ==================== ابزارهای فیزیک مایع (Liquid Squash & Stretch Helpers) ==================== */
function setTgSwitchState(switchEl, isOn, animate = false) {
  if (!switchEl) return;
  const wasOn = switchEl.classList.contains('is-on');
  const nextOn = Boolean(isOn);
  switchEl.classList.toggle('is-on', nextOn);
  const knob = switchEl.querySelector('.tg-switch-knob');
  if (!knob) return;

  if (animate && wasOn !== nextOn) {
    knob.classList.remove('is-morphing-on', 'is-morphing-off');
    requestAnimationFrame(() => {
      if (!knob.isConnected) return;
      knob.classList.add(nextOn ? 'is-morphing-on' : 'is-morphing-off');
    });
  } else if (!animate) {
    knob.classList.remove('is-morphing-on', 'is-morphing-off');
  }
}

function hasFlowMotion() {
  return Boolean(window.FlowMotion && typeof window.FlowMotion.animate === 'function');
}

function syncFlowMotionRuntime() {
  if (!hasFlowMotion()) return;
  const scale = getMotionScaleFactor();
  window.FlowMotion.configure({
    profile: state.motionProfile || 'hyper',
    gpuTier: state.activeGpuTier || 'ultra',
    motionScale: scale,
  });
}

function updateMotionProfileSettingsUI() {
  /* کنترل انیمیشن به‌صورت یکپارچه از طریق «حالت سبک و ذخیره باتری» و تنظیمات سیستم‌عامل انجام می‌شود */
}

function applyMotionProfilePreferences() {
  const profile = ['hyper', 'balanced', 'calm'].includes(state.motionProfile)
    ? state.motionProfile
    : 'hyper';
  state.motionProfile = profile;
  document.documentElement.dataset.motionProfile = profile;
  syncFlowMotionRuntime();
  updateMotionProfileSettingsUI();
}

function setMotionProfile(profile) {
  if (!['hyper', 'balanced', 'calm'].includes(profile)) return;
  state.motionProfile = profile;
  applyMotionProfilePreferences();
  saveState();
}

function triggerFabLiquidPop(btnEl) {
  if (!btnEl) return;
  if (hasFlowMotion()) {
    window.FlowMotion.fabPop(btnEl);
    return;
  }
  btnEl.classList.remove('is-liquid-popping');
  void btnEl.offsetWidth;
  btnEl.classList.add('is-liquid-popping');
}

function syncDynamicPillIndicator({ barId, indicatorId, blobId, btnSelector, activeValue, dataAttr, stepDistance = 0, animateStretch = false, fromScrub = false }) {
  const bar = document.getElementById(barId);
  const indicator = document.getElementById(indicatorId);
  const blob = document.getElementById(blobId);
  if (!bar || !indicator) return;

  const buttons = Array.from(bar.querySelectorAll(btnSelector));
  let activeBtn = null;

  buttons.forEach((btn) => {
    const isTarget = btn.dataset[dataAttr] === activeValue;
    if (isTarget) activeBtn = btn;
    btn.classList.toggle('is-active', isTarget);
    btn.classList.toggle('font-bold', isTarget);
    btn.classList.toggle('text-[#0b1617]', isTarget);
    btn.classList.toggle('text-[#93a3a5]', !isTarget);
  });

  if (!activeBtn) return;

  const applyPosition = () => {
    const w = activeBtn.offsetWidth;
    const x = activeBtn.offsetLeft;
    if (w > 0) {
      indicator.style.width = `${w}px`;
      indicator.style.transform = `translate3d(${x}px, 0, 0)`;
    }
  };

  if (activeBtn.offsetWidth > 0) {
    applyPosition();
  } else {
    requestAnimationFrame(applyPosition);
  }

  if (animateStretch && stepDistance > 0 && blob) {
    triggerBlobStretch(blob, stepDistance);
  }

  if (!fromScrub && activeBtn.offsetWidth > 0) {
    try {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    } catch (e) {}
  }
}

/* ==================== نگهبان تطبیقی نامرئی عملکرد برای همه گوشی‌ها (۶۰ / ۹۰ / ۱۲۰ هرتز — Frame-Rate Agnostic) ==================== */
function getDevicePerformanceBaseline() {
  const prefersReducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const prefersReducedTransparency = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-transparency: reduce)').matches
  );
  const cores = Number(navigator.hardwareConcurrency) || 6;
  const memGb = Number(navigator.deviceMemory) || 6;
  const isLowEndHardware = cores <= 4 || memGb <= 3;
  return {
    prefersReducedMotion,
    prefersReducedTransparency,
    isLowEndHardware,
  };
}

function applyAdaptiveRenderCalibration(forcedTier = null) {
  const root = document.documentElement;
  const body = document.body;
  const hw = getDevicePerformanceBaseline();
  const isLiteMode = Boolean(state.reduceTransparency);

  /* زمان‌بندی انیمیشن‌ها بر پایه زمان واقعی ثابت می‌ماند تا روی ۶۰، ۹۰ و ۱۲۰ هرتز بدون اعوجاج نرخ فریم روان باشد */
  cachedMotionScaleFactor = 1;
  root.style.setProperty('--motion-scale', '1');

  let tier = forcedTier;
  if (!tier) {
    if (isLiteMode || hw.prefersReducedTransparency || hw.prefersReducedMotion) {
      tier = 'performance';
    } else if (hw.isLowEndHardware) {
      tier = 'balanced';
    } else {
      tier = 'ultra';
    }
  }

  state.activeGpuTier = tier;
  state.motionProfile = isLiteMode || hw.prefersReducedMotion ? 'calm' : 'hyper';
  root.dataset.motionProfile = state.motionProfile;
  body.dataset.liteMode = isLiteMode ? 'true' : 'false';
  body.classList.remove('gpu-tier-ultra', 'gpu-tier-balanced', 'gpu-tier-performance');
  body.classList.add(`gpu-tier-${tier}`);

  if (tier === 'performance') {
    if (typeof stopIslandTeardropAnimation === 'function') {
      stopIslandTeardropAnimation();
    }
  }

  syncFlowMotionRuntime();
  updateGpuSettingsLabels();
}

function updateGpuSettingsLabels() {
  const demoNotice = document.getElementById('tg-island-demo-notice');
  if (demoNotice) {
    demoNotice.classList.toggle('hidden', state.activeGpuTier !== 'performance');
  }
}

function initAdaptiveRenderEngine() {
  applyAdaptiveRenderCalibration();
  if (!window.matchMedia) return;

  const recalibrate = () => applyAdaptiveRenderCalibration();
  ['(prefers-reduced-motion: reduce)', '(prefers-reduced-transparency: reduce)'].forEach((q) => {
    try {
      const mql = window.matchMedia(q);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', recalibrate);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(recalibrate);
      }
    } catch (e) {}
  });
}

/* ==================== موتور بازتاب نور شیشه‌ای با سنسور ژیروسکوپ (بهینه‌شده برای ۱۲۰ هرتز بدون بازرندر اضافه) ==================== */
function initGyroscopeSpecularEngine() {
  const islandEl = document.getElementById('dynamic-island');
  if (!islandEl) return;

  let targetX = 50;
  let currentX = 50;
  let lastPaintedX = 50;
  let baseGamma = null;
  let rafId = null;
  let lastPaintTs = 0;
  let interactionPauseUntil = 0;

  const SPECULAR_FRAME_INTERVAL_MS = 32; // حداکثر ~۳۰ فریم در ثانیه برای نور لبه‌ای آیلند (کاهش ۷۵٪ بازرندر)
  const TILT_DEADZONE_DEG = 1.6;
  const TARGET_CHANGE_EPS = 1.4;
  const PAINT_STEP_EPS = 1.0;

  const cancelPendingFrame = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const isGyroPaused = (now = performance.now()) => {
    if (document.hidden) return true;
    if (state.activeGpuTier === 'performance') return true;
    if (now < interactionPauseUntil) return true;
    if (state.islandMode !== 'idle') return true;
    if (
      islandEl.classList.contains('is-island-pulling') ||
      islandEl.classList.contains('is-hidden-for-sheet')
    ) {
      return true;
    }
    if (typeof isAnyModalOpen === 'function' && isAnyModalOpen()) return true;
    return false;
  };

  const pauseForInteraction = (ms = 260) => {
    interactionPauseUntil = Math.max(interactionPauseUntil, performance.now() + ms);
    cancelPendingFrame();
  };

  const renderSpecularStep = (now) => {
    rafId = null;
    if (isGyroPaused(now)) return;

    if (now - lastPaintTs < SPECULAR_FRAME_INTERVAL_MS) {
      rafId = requestAnimationFrame(renderSpecularStep);
      return;
    }

    const dx = targetX - currentX;
    if (Math.abs(dx) < 0.35) {
      currentX = targetX;
    } else {
      currentX += dx * 0.22;
      rafId = requestAnimationFrame(renderSpecularStep);
    }

    const islandSpecular = 50 + (currentX - 50) * 0.55;
    if (Math.abs(islandSpecular - lastPaintedX) >= PAINT_STEP_EPS) {
      lastPaintedX = islandSpecular;
      lastPaintTs = now;
      islandEl.style.setProperty('--island-specular-x', `${Math.round(islandSpecular)}%`);
    }
  };

  const scheduleSpecularUpdate = () => {
    if (rafId || isGyroPaused()) return;
    rafId = requestAnimationFrame(renderSpecularStep);
  };

  const handleOrientation = (e) => {
    if (isGyroPaused()) return;
    if (typeof e.gamma !== 'number' || !Number.isFinite(e.gamma)) return;

    if (baseGamma === null) {
      baseGamma = e.gamma;
      return;
    }

    const rawDelta = e.gamma - baseGamma;
    // نادیده گرفتن لرزش‌های ریز دست (Deadzone) برای جلوگیری از بیدار ماندن حلقه rAF
    if (Math.abs(rawDelta) < TILT_DEADZONE_DEG) return;

    baseGamma = baseGamma * 0.99 + e.gamma * 0.01;
    const clampedDelta = Math.max(-28, Math.min(28, e.gamma - baseGamma));
    const nextTargetX = 50 + (clampedDelta / 28) * 38;

    if (Math.abs(nextTargetX - targetX) < TARGET_CHANGE_EPS) return;
    targetX = nextTargetX;
    scheduleSpecularUpdate();
  };

  window.addEventListener('deviceorientation', handleOrientation, { passive: true });

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || isGyroPaused()) return;
      const vw = Math.max(1, window.innerWidth);
      const nextTargetX = 20 + (e.clientX / vw) * 60;
      if (Math.abs(nextTargetX - targetX) < TARGET_CHANGE_EPS) return;
      targetX = nextTargetX;
      scheduleSpecularUpdate();
    },
    { passive: true }
  );

  // توقف خودکار محاسبات نور حین اسکرول و لمس صفحه تا ۱۰۰٪ توان GPU صرف نرمی حرکت شود
  window.addEventListener('scroll', () => pauseForInteraction(240), { passive: true });
  document.addEventListener('touchstart', () => pauseForInteraction(320), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelPendingFrame();
  });

  if (
    typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission === 'function'
  ) {
    const unlockIosGyro = () => {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    };
    document.addEventListener('pointerdown', unlockIosGyro, { once: true, passive: true });
  }
}

/* ==================== توابع کمکی تاریخ شمسی و قالب‌بندی ==================== */
function toPersianDigits(val) {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(val).replace(/\d/g, (d) => map[Number(d)]);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getDayKeyFromDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getTodayKey() {
  return getDayKeyFromDate(new Date());
}

function getOffsetDayKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getDayKeyFromDate(d);
}

function getDayKeyForView(dayView) {
  if (dayView === 'yesterday') return getOffsetDayKey(-1);
  if (dayView === 'tomorrow') return getOffsetDayKey(1);
  return getTodayKey();
}

function getDayViewFromKey(dayKey) {
  const today = getTodayKey();
  const yesterday = getOffsetDayKey(-1);
  const tomorrow = getOffsetDayKey(1);
  if (dayKey === yesterday) return 'yesterday';
  if (dayKey === tomorrow) return 'tomorrow';
  if (dayKey === today) return 'today';
  return 'today';
}

function getDayViewMeta(dayView) {
  if (dayView === 'yesterday') {
    return { key: 'yesterday', label: 'دیروز', icon: 'clock-rewind', badge: 'دیروز', dayKey: getOffsetDayKey(-1) };
  }
  if (dayView === 'tomorrow') {
    return { key: 'tomorrow', label: 'فردا', icon: 'sunrise', badge: 'فردا', dayKey: getOffsetDayKey(1) };
  }
  return { key: 'today', label: 'امروز', icon: 'sun', badge: 'امروز', dayKey: getTodayKey() };
}

function getCalendarDaysDiff(fromKey, toKey) {
  if (!fromKey || !toKey) return 0;
  const fromParts = String(fromKey).split('-').map(Number);
  const toParts = String(toKey).split('-').map(Number);
  if (fromParts.length !== 3 || toParts.length !== 3) return 0;
  const fromDate = new Date(fromParts[0], fromParts[1] - 1, fromParts[2], 12, 0, 0);
  const toDate = new Date(toParts[0], toParts[1] - 1, toParts[2], 12, 0, 0);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) return 0;
  return Math.round((toDate.getTime() - fromDate.getTime()) / 86400000);
}

function gregorianToJalali(gy, gm, gd) {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

function formatJalaliForDateObj(dateObj) {
  const weekdays = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'];
  const months = [
    'فروردین',
    'اردیبهشت',
    'خرداد',
    'تیر',
    'مرداد',
    'شهریور',
    'مهر',
    'آبان',
    'آذر',
    'دی',
    'بهمن',
    'اسفند',
  ];
  const [, jm, jd] = gregorianToJalali(dateObj.getFullYear(), dateObj.getMonth() + 1, dateObj.getDate());
  const weekday = weekdays[dateObj.getDay()];
  return `${weekday}، ${toPersianDigits(jd)} ${months[jm - 1]}`;
}

function formatJalaliToday() {
  return formatJalaliForDateObj(new Date());
}

function formatJalaliForDayView(dayView) {
  const d = new Date();
  if (dayView === 'yesterday') d.setDate(d.getDate() - 1);
  if (dayView === 'tomorrow') d.setDate(d.getDate() + 1);
  return formatJalaliForDateObj(d);
}

function formatJalaliDateTime(timestamp) {
  const ts = Number(timestamp) || Date.now();
  const d = new Date(ts);
  const now = new Date();
  const months = [
    'فروردین',
    'اردیبهشت',
    'خرداد',
    'تیر',
    'مرداد',
    'شهریور',
    'مهر',
    'آبان',
    'آذر',
    'دی',
    'بهمن',
    'اسفند',
  ];
  const timeStr = `${toPersianDigits(String(d.getHours()).padStart(2, '0'))}:${toPersianDigits(
    String(d.getMinutes()).padStart(2, '0')
  )}`;

  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (isSameDay) {
    return `امروز، ساعت ${timeStr}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();

  if (isYesterday) {
    return `دیروز، ساعت ${timeStr}`;
  }

  const [, jm, jd] = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${toPersianDigits(jd)} ${months[jm - 1]}، ساعت ${timeStr}`;
}

function normalizeNoteEntry(rawNote, fallbackIndex = 0) {
  if (!rawNote || typeof rawNote !== 'object') return null;
  const text = String(rawNote.text || '').trim();
  const title = String(rawNote.title || '').trim();
  if (!text && !title) return null;
  const createdAt = Number(rawNote.createdAt) || Date.now() - fallbackIndex * 1000;
  return {
    id: String(rawNote.id || `note_${createdAt}_${Math.random().toString(36).slice(2, 6)}`),
    title,
    text,
    tag: NOTE_TAGS[rawNote.tag] ? rawNote.tag : 'general',
    pinned: Boolean(rawNote.pinned),
    createdAt,
    updatedAt: Number(rawNote.updatedAt) || createdAt,
  };
}

function getRecent7DaysMeta() {
  const shortDays = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'];
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = getDayKeyFromDate(d);
    const focusRec = (state.focusHistory && state.focusHistory[key]) || {};
    result.push({
      key,
      label: i === 0 ? 'امروز' : shortDays[d.getDay()],
      count: Number(state.dailyHistory[key] || 0),
      focusMinutes: Number(focusRec.minutes || 0),
      focusSessions: Number(focusRec.sessions || 0),
      isToday: i === 0,
    });
  }
  return result;
}

function getRecent28DaysMeta() {
  const result = [];
  const goalBase = Math.max(2, Number(state.dailyGoal) || 5);
  for (let i = 27; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = getDayKeyFromDate(d);
    const [, , jd] = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const tasksDone = Number(state.dailyHistory[key] || 0);
    const focusRec = (state.focusHistory && state.focusHistory[key]) || {};
    const focusMinutes = Number(focusRec.minutes || 0);
    const focusSessions = Number(focusRec.sessions || 0);
    const scoreUnits = tasksDone + focusMinutes / 25;
    let level = 0;
    if (scoreUnits > 0) {
      const ratio = scoreUnits / goalBase;
      if (ratio >= 1) level = 4;
      else if (ratio >= 0.65) level = 3;
      else if (ratio >= 0.35) level = 2;
      else level = 1;
    }
    result.push({
      key,
      jalaliDayNum: jd,
      jalaliFull: formatJalaliForDateObj(d),
      tasksDone,
      focusMinutes,
      focusSessions,
      level,
      isToday: i === 0,
    });
  }
  return result;
}

/* ==================== مدیریت داده‌ها، روزها و ذخیره‌سازی ==================== */
function isTaskScheduledForDayKey(task, targetDayKey) {
  if (!task) return false;
  const todayKey = getTodayKey();
  const taskDay = task.scheduledDate || todayKey;

  if (task.isHabit) {
    const createdDay = task.createdAt ? getDayKeyFromDate(new Date(task.createdAt)) : todayKey;
    const effectiveStartDay = createdDay < taskDay ? createdDay : taskDay;
    return targetDayKey >= effectiveStartDay;
  }

  return taskDay === targetDayKey;
}

function getTaskStateForDayKey(task, targetDayKey) {
  const todayKey = getTodayKey();
  const rawSubs = Array.isArray(task.subtasks) ? task.subtasks : [];

  if (task.isHabit && targetDayKey !== todayKey) {
    const record = task.habitHistory && task.habitHistory[targetDayKey];
    const doneSubIds = Array.isArray(record?.doneSubIds) ? record.doneSubIds : [];
    return {
      completed: Boolean(record?.completed),
      subtasks: rawSubs.map((s) => ({
        ...s,
        completed: doneSubIds.includes(s.id),
      })),
    };
  }

  return {
    completed: Boolean(task.completed),
    subtasks: rawSubs,
  };
}

function getTasksForDayView(dayView) {
  const targetDayKey = getDayKeyForView(dayView);
  return state.tasks
    .filter((t) => isTaskScheduledForDayKey(t, targetDayKey))
    .map((t) => {
      const dayState = getTaskStateForDayKey(t, targetDayKey);
      return {
        ...t,
        completed: dayState.completed,
        subtasks: dayState.subtasks,
        _viewDayKey: targetDayKey,
      };
    });
}

function syncHabitDaySnapshot(task, dayKey) {
  if (!task || !task.isHabit) return;
  if (!task.habitHistory || typeof task.habitHistory !== 'object') {
    task.habitHistory = {};
  }
  const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
  task.habitHistory[dayKey] = {
    completed: Boolean(task.completed),
    doneSubIds: subs.filter((s) => s.completed).map((s) => s.id),
  };
}

function getDefaultSampleTasks() {
  const now = Date.now();
  const todayKey = getTodayKey();
  return [
    {
      id: 'sample_1',
      title: 'برنامه ورزش و تمرین روزانه',
      description: 'گرم کردن بدن + تمرین‌های اصلی قدرتی و هوازی',
      category: 'سلامتی',
      urgent: false,
      isHabit: true,
      reminderTime: '',
      autoCompleteSubtasks: true,
      completed: false,
      scheduledDate: todayKey,
      habitHistory: {},
      subtasks: [
        { id: 'sub_s1', title: '۱۰ دقیقه نرم‌دوی و حرکات کششی', completed: true },
        { id: 'sub_s2', title: '۳ ست شنا سوئدی و پلانک', completed: false },
        { id: 'sub_s3', title: 'نوشیدن دو لیوان آب خنک', completed: false },
      ],
      createdAt: now - 3600000,
    },
    {
      id: 'sample_2',
      title: 'مرور اولویت‌های کاری و ارسال گزارش',
      description: 'تکمیل گزارش پیشرفت پروژه قبل از ظهر',
      category: 'کار',
      urgent: true,
      isHabit: false,
      reminderTime: '',
      autoCompleteSubtasks: true,
      completed: false,
      scheduledDate: todayKey,
      subtasks: [],
      createdAt: now - 2400000,
    },
    {
      id: 'sample_3',
      title: 'مطالعه ۲۰ صفحه کتاب تخصصی',
      description: 'یادداشت‌برداری از نکات کلیدی فصل جدید',
      category: 'یادگیری',
      urgent: false,
      isHabit: true,
      reminderTime: '',
      autoCompleteSubtasks: true,
      completed: false,
      scheduledDate: todayKey,
      habitHistory: {},
      subtasks: [],
      createdAt: now - 1200000,
    },
  ];
}

function saveState() {
  markSecondaryTabsDirty();
  const today = getTodayKey();
  const yesterday = getOffsetDayKey(-1);

  // باگ ۶: حفظ آمار ۷ روز گذشته در برابر پاک‌سازی کارهای تکمیل‌شده با جمع کردن شمارنده clearedCompletedHistory
  if (!state.clearedCompletedHistory || typeof state.clearedCompletedHistory !== 'object') {
    state.clearedCompletedHistory = {};
  }

  const todayTasks = getTasksForDayView('today');
  const clearedToday = Number(state.clearedCompletedHistory[today] || 0);
  state.dailyHistory[today] = todayTasks.filter((t) => t.completed).length + clearedToday;

  const yesterdayTasks = getTasksForDayView('yesterday');
  const clearedYesterday = Number(state.clearedCompletedHistory[yesterday] || 0);
  if (
    yesterdayTasks.length > 0 ||
    clearedYesterday > 0 ||
    state.dailyHistory[yesterday] !== undefined
  ) {
    state.dailyHistory[yesterday] =
      yesterdayTasks.filter((t) => t.completed).length + clearedYesterday;
  }

  const payload = {
    tasks: state.tasks,
    taskViewMode: state.taskViewMode,
    weeklyChartMode: state.weeklyChartMode,
    selectedCategory: state.selectedCategory,
    focusedTaskId: state.focusedTaskId,
    focusDurationMinutes: state.focusDurationMinutes,
    focusRemainingMs: state.focusRemainingMs,
    focusEndTimestamp: state.focusEndTimestamp,
    focusHistory: state.focusHistory,
    soundEnabled: state.soundEnabled,
    ambientVolume: state.ambientVolume,
    dailyReminderEnabled: state.dailyReminderEnabled,
    dailyReminderTime: state.dailyReminderTime,
    gpuQualityMode: state.gpuQualityMode,
    motionProfile: state.motionProfile,
    islandSeparation: state.islandSeparation,
    islandProgressRing: state.islandProgressRing,
    islandContentBlur: state.islandContentBlur,
    islandMorphHaptics: state.islandMorphHaptics,
    autoSortCompleted: state.autoSortCompleted,
    privacyBlur: state.privacyBlur,
    dailyGoal: state.dailyGoal,
    accentTheme: state.accentTheme,
    colorMode: state.colorMode,
    aliveWorld: state.aliveWorld,
    lastDarkWorld: state.lastDarkWorld,
    glassStyle: state.glassStyle,
    reduceTransparency: state.reduceTransparency,
    wallpaperEnabled: state.wallpaperEnabled,
    wallpaperDepth: state.wallpaperDepth,
    wallpaperSource: state.wallpaperSource,
    cardRadius: state.cardRadius,
    customFolders: state.customFolders,
    quickNotes: state.quickNotes,
    dailyHistory: state.dailyHistory,
    clearedCompletedHistory: state.clearedCompletedHistory,
    lastHabitResetDay: state.lastHabitResetDay,
    profile: state.profile,
    streak: state.streak,
  };

  const serialized = JSON.stringify(payload);
  memoryFallbackStorage = serialized;

  // باگ ۹: مدیریت خطای پر شدن سهمیه localStorage، آزادسازی کش کمکی و هشدار شفاف به کاربر
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
    storageQuotaWarned = false;
  } catch (e) {
    const isQuotaError =
      e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    let recovered = false;
    if (isQuotaError) {
      try {
        localStorage.removeItem('daily_flow_offline_tw_css_v1');
        localStorage.setItem(STORAGE_KEY, serialized);
        recovered = true;
        storageQuotaWarned = false;
      } catch (retryErr) {
        recovered = false;
      }
    }
    if (!recovered && !storageQuotaWarned) {
      storageQuotaWarned = true;
      if (typeof triggerIslandToast === 'function' && document.getElementById('dynamic-island')) {
        triggerIslandToast('⚠️', 'حافظه ذخیره پر شده است؛ لطفاً پشتیبان بگیرید', {
          duration: 4500,
        });
      }
    }
  }
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (e) {
    raw = memoryFallbackStorage;
  }

  const today = getTodayKey();

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.tasks)) state.tasks = parsed.tasks;
      if (parsed.taskViewMode === 'list' || parsed.taskViewMode === 'timeline') {
        state.taskViewMode = parsed.taskViewMode;
      }
      if (parsed.weeklyChartMode === 'tasks' || parsed.weeklyChartMode === 'focus') {
        state.weeklyChartMode = parsed.weeklyChartMode;
      }
      if (typeof parsed.selectedCategory === 'string') state.selectedCategory = parsed.selectedCategory;
      if (typeof parsed.focusedTaskId === 'string') state.focusedTaskId = parsed.focusedTaskId;
      if (parsed.focusHistory && typeof parsed.focusHistory === 'object') {
        state.focusHistory = parsed.focusHistory;
      }
      if (typeof parsed.focusDurationMinutes === 'number' && parsed.focusDurationMinutes > 0) {
        state.focusDurationMinutes = parsed.focusDurationMinutes;
        state.focusSeconds = parsed.focusDurationMinutes * 60;
        state.focusRemainingMs = parsed.focusDurationMinutes * 60 * 1000;
        state.focusLastRenderedSecond = state.focusSeconds;
      }

      // باگ ۳: ثبت دقیق جلسه تمرکز کامل‌شده در زمان بسته بودن برنامه
      if (typeof parsed.focusEndTimestamp === 'number' && parsed.focusEndTimestamp > 0) {
        if (parsed.focusEndTimestamp > Date.now()) {
          state.focusEndTimestamp = parsed.focusEndTimestamp;
          state.focusRemainingMs = Math.max(0, parsed.focusEndTimestamp - Date.now());
          state.focusSeconds = Math.ceil(state.focusRemainingMs / 1000);
          state.focusLastRenderedSecond = state.focusSeconds;
          state.focusRunning = true;
        } else {
          const finishedMins = Math.max(1, Number(state.focusDurationMinutes) || 25);
          const completionDayKey = getDayKeyFromDate(new Date(parsed.focusEndTimestamp));
          if (!state.focusHistory || typeof state.focusHistory !== 'object') {
            state.focusHistory = {};
          }
          const prevRec = state.focusHistory[completionDayKey] || { sessions: 0, minutes: 0 };
          state.focusHistory[completionDayKey] = {
            sessions: (Number(prevRec.sessions) || 0) + 1,
            minutes: (Number(prevRec.minutes) || 0) + finishedMins,
          };
          pendingOfflineFocusCompletionMinutes = finishedMins;
          state.focusEndTimestamp = null;
          state.focusRunning = false;
          state.focusRemainingMs = finishedMins * 60 * 1000;
          state.focusSeconds = finishedMins * 60;
          state.focusLastRenderedSecond = state.focusSeconds;
        }
      } else {
        state.focusEndTimestamp = null;
        if (typeof parsed.focusRemainingMs === 'number' && parsed.focusRemainingMs > 0) {
          state.focusRemainingMs = parsed.focusRemainingMs;
          state.focusSeconds = Math.ceil(parsed.focusRemainingMs / 1000);
          state.focusLastRenderedSecond = state.focusSeconds;
        }
      }

      if (typeof parsed.soundEnabled === 'boolean') state.soundEnabled = parsed.soundEnabled;
      if (typeof parsed.ambientVolume === 'number' && Number.isFinite(parsed.ambientVolume)) {
        state.ambientVolume = Math.max(10, Math.min(100, Math.round(parsed.ambientVolume)));
      }
      if (typeof parsed.dailyReminderEnabled === 'boolean') {
        state.dailyReminderEnabled = parsed.dailyReminderEnabled;
      }
      if (typeof parsed.dailyReminderTime === 'string') {
        state.dailyReminderTime = normalizeReminderTime(parsed.dailyReminderTime) || '21:00';
      }
      if (['auto', 'ultra', 'balanced', 'performance'].includes(parsed.gpuQualityMode)) {
        state.gpuQualityMode = parsed.gpuQualityMode;
      }
      if (['hyper', 'balanced', 'calm'].includes(parsed.motionProfile)) {
        state.motionProfile = parsed.motionProfile;
      }
      if (['teardrop', 'pop', 'slide'].includes(parsed.islandSeparation)) {
        state.islandSeparation = parsed.islandSeparation;
      }
      if (typeof parsed.islandProgressRing === 'boolean') {
        state.islandProgressRing = parsed.islandProgressRing;
      }
      if (typeof parsed.islandContentBlur === 'boolean') {
        state.islandContentBlur = parsed.islandContentBlur;
      }
      if (typeof parsed.islandMorphHaptics === 'boolean') {
        state.islandMorphHaptics = parsed.islandMorphHaptics;
      }
      if (typeof parsed.autoSortCompleted === 'boolean') state.autoSortCompleted = parsed.autoSortCompleted;
      if (typeof parsed.privacyBlur === 'boolean') state.privacyBlur = parsed.privacyBlur;
      if (typeof parsed.dailyGoal === 'number' && parsed.dailyGoal > 0) state.dailyGoal = parsed.dailyGoal;
      if (ACCENT_PALETTES[parsed.accentTheme]) state.accentTheme = parsed.accentTheme;
      if (parsed.colorMode === 'light' || parsed.colorMode === 'dark') state.colorMode = parsed.colorMode;
      const normLastDark = normalizeAliveWorldId(parsed.lastDarkWorld);
      if (normLastDark && !ALIVE_WORLDS[normLastDark].isLight) {
        state.lastDarkWorld = normLastDark;
      }
      const normWorld = normalizeAliveWorldId(parsed.aliveWorld);
      if (normWorld) {
        state.aliveWorld = normWorld;
        state.colorMode = ALIVE_WORLDS[normWorld].isLight ? 'light' : 'dark';
        if (!ALIVE_WORLDS[normWorld].isLight) {
          state.lastDarkWorld = normWorld;
        }
      } else {
        state.aliveWorld = state.colorMode === 'light' ? 'porcelain' : (state.lastDarkWorld || 'misty');
      }
      if (parsed.glassStyle === 'clear' || parsed.glassStyle === 'tinted') {
        state.glassStyle = parsed.glassStyle;
      }
      if (typeof parsed.reduceTransparency === 'boolean') {
        state.reduceTransparency = parsed.reduceTransparency;
      }
      if (typeof parsed.wallpaperEnabled === 'boolean') {
        state.wallpaperEnabled = parsed.wallpaperEnabled;
      }
      if (['sharp', 'soft', 'mist'].includes(parsed.wallpaperDepth)) {
        state.wallpaperDepth = parsed.wallpaperDepth;
      }
      if (parsed.wallpaperSource === 'custom' || parsed.wallpaperSource === 'theme') {
        state.wallpaperSource = parsed.wallpaperSource;
      }
      if (typeof parsed.cardRadius === 'number') {
        state.cardRadius = Math.max(12, Math.min(24, parsed.cardRadius));
      }
      if (Array.isArray(parsed.customFolders)) state.customFolders = parsed.customFolders;
      if (Array.isArray(parsed.quickNotes)) {
        state.quickNotes = parsed.quickNotes
          .map((n, idx) => normalizeNoteEntry(n, idx))
          .filter(Boolean);
      }
      if (parsed.dailyHistory && typeof parsed.dailyHistory === 'object') state.dailyHistory = parsed.dailyHistory;
      if (parsed.clearedCompletedHistory && typeof parsed.clearedCompletedHistory === 'object') {
        state.clearedCompletedHistory = parsed.clearedCompletedHistory;
      }
      if (typeof parsed.lastHabitResetDay === 'string') state.lastHabitResetDay = parsed.lastHabitResetDay;
      if (parsed.profile && typeof parsed.profile === 'object') {
        state.profile = { ...state.profile, ...parsed.profile };
      }
      if (parsed.streak && typeof parsed.streak === 'object') {
        state.streak = { ...state.streak, ...parsed.streak };
      }
    } catch (e) {
      state.tasks = getDefaultSampleTasks();
    }
  } else {
    state.tasks = getDefaultSampleTasks();
  }

  const fallbackDayForLegacy = state.lastHabitResetDay || today;
  state.tasks.forEach((task) => {
    if (!task.scheduledDate) {
      task.scheduledDate = fallbackDayForLegacy;
    }
    task.reminderTime = normalizeReminderTime(task.reminderTime);
    if (task.isHabit && (!task.habitHistory || typeof task.habitHistory !== 'object')) {
      task.habitHistory = {};
    }
  });

  if (state.lastHabitResetDay && state.lastHabitResetDay !== today) {
    const prevDay = state.lastHabitResetDay;
    state.tasks.forEach((task) => {
      if (task.isHabit) {
        if (!task.habitHistory[prevDay]) {
          syncHabitDaySnapshot(task, prevDay);
        }
        const todayRecord = task.habitHistory[today];
        if (todayRecord) {
          task.completed = Boolean(todayRecord.completed);
          const doneIds = Array.isArray(todayRecord.doneSubIds) ? todayRecord.doneSubIds : [];
          if (Array.isArray(task.subtasks)) {
            task.subtasks.forEach((s) => {
              s.completed = doneIds.includes(s.id);
            });
          }
        } else {
          task.completed = false;
          if (Array.isArray(task.subtasks)) {
            task.subtasks.forEach((s) => {
              s.completed = false;
            });
          }
        }
        task.scheduledDate = today;
      }
    });
  }
  state.lastHabitResetDay = today;

  if (state.streak.lastActiveDay !== today) {
    const diffDays = getCalendarDaysDiff(state.streak.lastActiveDay, today);
    if (diffDays === 1) {
      state.streak.count = Math.max(1, (state.streak.count || 1) + 1);
    } else {
      state.streak.count = 1;
    }
    state.streak.lastActiveDay = today;
  }

  const smartInitial = getFocusedTaskForDisplay();
  state.focusedTaskId = smartInitial ? smartInitial.id : null;

  saveState();
}

/* ==================== همگام‌سازی خودکار هنگام عبور از نیمه‌شب (۰۰:۰۰) ==================== */
function checkAndHandleMidnightRollover() {
  const today = getTodayKey();
  if (!state.lastHabitResetDay || state.lastHabitResetDay === today) return false;

  const prevDay = state.lastHabitResetDay;
  state.tasks.forEach((task) => {
    if (task.isHabit) {
      if (!task.habitHistory || typeof task.habitHistory !== 'object') {
        task.habitHistory = {};
      }
      if (!task.habitHistory[prevDay]) {
        syncHabitDaySnapshot(task, prevDay);
      }
      const todayRecord = task.habitHistory[today];
      if (todayRecord) {
        task.completed = Boolean(todayRecord.completed);
        const doneIds = Array.isArray(todayRecord.doneSubIds) ? todayRecord.doneSubIds : [];
        if (Array.isArray(task.subtasks)) {
          task.subtasks.forEach((s) => {
            s.completed = doneIds.includes(s.id);
          });
        }
      } else {
        task.completed = false;
        if (Array.isArray(task.subtasks)) {
          task.subtasks.forEach((s) => {
            s.completed = false;
          });
        }
      }
      task.scheduledDate = today;
    }
  });

  state.lastHabitResetDay = today;

  if (state.streak.lastActiveDay !== today) {
    const diffDays = getCalendarDaysDiff(state.streak.lastActiveDay, today);
    if (diffDays === 1) {
      state.streak.count = Math.max(1, (state.streak.count || 1) + 1);
    } else {
      state.streak.count = 1;
    }
    state.streak.lastActiveDay = today;
  }

  const nextCandidate = getSmartFocusCandidate();
  state.focusedTaskId = nextCandidate ? nextCandidate.id : null;

  saveState();
  syncAllTaskReminderNotifications();
  if (state.dailyReminderEnabled) {
    syncDailyStreakReminderNotification(true, true);
  }
  renderTasks();
  // باگ ۱۷: به‌روزرسانی برچسب زمانی یادداشت‌ها و وضعیت تایمر تمرکز پس از تغییر روز
  renderQuickNotes();
  renderNotebookModalList();
  updateFocusUI();
  updateHeaderAndProgress();
  if (state.activeTab === 'stats' || state.activeTab === 'settings') {
    renderSecondaryTabViews();
  }
  return true;
}

function getAllFolders() {
  return [...DEFAULT_FOLDERS, ...state.customFolders];
}

function getFolderMeta(folderName) {
  const target = folderName || 'شخصی';
  const found = getAllFolders().find((f) => f.name === target);
  if (found) return found;
  return { name: target, emoji: '', icon: 'folder', dotColor: '#71717A', builtIn: false };
}

function getFolderDisplay(folderName) {
  const found = getFolderMeta(folderName);
  if (found.builtIn || !found.emoji) return found.name;
  return `${found.emoji} ${found.name}`;
}

function getCategoryBadgeStyle(cat) {
  switch (cat) {
    case 'کار':
      return 'bg-sky-500/15 text-sky-300 border-sky-400/30';
    case 'یادگیری':
      return 'bg-violet-500/15 text-violet-300 border-violet-400/30';
    case 'سلامتی':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
    default:
      return 'bg-[#7fd5d8]/15 text-[#7fd5d8] border-[#7fd5d8]/30';
  }
}

function getAliveWorldMeta(worldId = state.aliveWorld) {
  const norm = normalizeAliveWorldId(worldId);
  if (norm) return ALIVE_WORLDS[norm];
  return state.colorMode === 'light' ? ALIVE_WORLDS.porcelain : ALIVE_WORLDS.misty;
}

function setAliveWorld(worldId, options = {}) {
  const normId = normalizeAliveWorldId(worldId);
  const world = normId ? ALIVE_WORLDS[normId] : null;
  if (!world) return;
  const syncAccent = Boolean(options.syncAccent);
  const notify = Boolean(options.notify);

  state.aliveWorld = world.id;
  state.colorMode = world.isLight ? 'light' : 'dark';
  if (!world.isLight) {
    state.lastDarkWorld = world.id;
  }
  if (syncAccent && ACCENT_PALETTES[world.defaultAccent]) {
    state.accentTheme = world.defaultAccent;
  }

  applyThemePreferences();
  saveState();

  if (notify && typeof triggerIslandToast === 'function') {
    triggerIslandToast('✨', `پس‌زمینه: ${world.label}`);
  }
}

function syncGlassStyleUI(options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const animateSwitch = Boolean(options.animateSwitch);
  const style = state.glassStyle === 'clear' ? 'clear' : 'tinted';
  const reduced = Boolean(state.reduceTransparency);

  document.body.dataset.glassStyle = style;
  document.body.dataset.reduceTransparency = reduced ? 'true' : 'false';
  document.body.dataset.liteMode = reduced ? 'true' : 'false';

  const valEl = document.getElementById('tg-val-glass-style');
  if (valEl) {
    valEl.textContent = reduced ? 'حالت سبک' : style === 'clear' ? 'شفاف' : 'مات';
  }

  const previewBadge = document.getElementById('tg-preview-glass-badge');
  if (previewBadge) {
    previewBadge.textContent = reduced
      ? 'حالت سبک فعال'
      : style === 'clear'
      ? 'شیشه شفاف'
      : 'شیشه مات';
  }

  const indicator = document.getElementById('glass-style-indicator');
  if (indicator && !fromScrub) {
    const idx = style === 'tinted' ? 1 : 0;
    indicator.style.transform = `translate3d(${-idx * 100}%, 0, 0)`;
  }

  document.querySelectorAll('[data-glass-style-btn]').forEach((btn) => {
    const active = btn.dataset.glassStyleBtn === style;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  setTgSwitchState(
    document.getElementById('tg-switch-reduce-transparency'),
    reduced,
    animateSwitch
  );
}

function setGlassStyle(nextStyle, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const resolved = nextStyle === 'clear' ? 'clear' : 'tinted';
  const changed = resolved !== state.glassStyle;
  const oldIdx = state.glassStyle === 'tinted' ? 1 : 0;
  const newIdx = resolved === 'tinted' ? 1 : 0;

  state.glassStyle = resolved;
  syncGlassStyleUI({ fromScrub, animateSwitch: false });

  if (changed) {
    saveState();
    if (!fromScrub) {
      triggerBlobStretch(document.getElementById('glass-style-blob'), 1);
      playTactileSound('nav-step', newIdx - oldIdx);
      triggerHaptic(6);
    }
  }
}

function setReduceTransparency(enabled, options = {}) {
  const nextVal = Boolean(enabled);
  const changed = nextVal !== state.reduceTransparency;
  state.reduceTransparency = nextVal;
  syncGlassStyleUI({ fromScrub: false, animateSwitch: options.animate !== false });
  applyAdaptiveRenderCalibration();
  if (changed) {
    saveState();
    playTactileSound('pop');
    triggerHaptic(6);
  }
}

function setColorMode(mode) {
  const nextIsLight = mode === 'light';
  const normLastDark = normalizeAliveWorldId(state.lastDarkWorld);
  const fallbackDark =
    normLastDark && !ALIVE_WORLDS[normLastDark].isLight ? normLastDark : 'misty';
  const targetWorldId = nextIsLight ? 'porcelain' : fallbackDark;
  if (state.aliveWorld === targetWorldId && (state.colorMode === 'light') === nextIsLight) {
    return;
  }
  setAliveWorld(targetWorldId, { syncAccent: false, notify: false });
  playTactileSound('pop');
  triggerHaptic(7);
}

function toggleColorMode() {
  setColorMode(state.colorMode !== 'light' ? 'light' : 'dark');
}

/* ==================== موتور والپیپر ازپیش‌پخته‌شده (۱۸ فایل WebP + پخت سه‌گانه تصویر گالری در IndexedDB — صفر بلور زنده پس‌زمینه) ==================== */
const WallpaperEngine = (() => {
  const DB_NAME = 'daily_flow_media_v1';
  const STORE_NAME = 'media';
  const LEGACY_CUSTOM_KEY = 'custom_wallpaper';
  const CUSTOM_KEYS = {
    sharp: 'custom_wallpaper_sharp',
    soft: 'custom_wallpaper_soft',
    mist: 'custom_wallpaper_mist',
  };

  let activeSlot = 'a';
  let currentUrl = '';
  let loadGen = 0;
  const customBlobUrls = { sharp: '', soft: '', mist: '' };
  let customHydrated = false;
  let canvasFilterSupported = null;

  const openMediaDb = () =>
    new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('NO_INDEXEDDB'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB_OPEN_FAILED'));
    });

  const saveCustomVariants = async (variants) => {
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (variants.sharp) store.put(variants.sharp, CUSTOM_KEYS.sharp);
      if (variants.soft) store.put(variants.soft, CUSTOM_KEYS.soft);
      if (variants.mist) store.put(variants.mist, CUSTOM_KEYS.mist);
      try {
        store.delete(LEGACY_CUSTOM_KEY);
      } catch (e) {}
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('IDB_PUT_FAILED'));
      };
    });
  };

  const loadCustomVariants = async () => {
    try {
      const db = await openMediaDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const rSharp = store.get(CUSTOM_KEYS.sharp);
        const rSoft = store.get(CUSTOM_KEYS.soft);
        const rMist = store.get(CUSTOM_KEYS.mist);
        const rLegacy = store.get(LEGACY_CUSTOM_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve({
            sharp: rSharp.result || null,
            soft: rSoft.result || null,
            mist: rMist.result || null,
            legacy: rLegacy.result || null,
          });
        };
        tx.onerror = () => {
          db.close();
          resolve({ sharp: null, soft: null, mist: null, legacy: null });
        };
      });
    } catch (e) {
      return { sharp: null, soft: null, mist: null, legacy: null };
    }
  };

  const deleteCustomVariants = async () => {
    try {
      const db = await openMediaDb();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.delete(CUSTOM_KEYS.sharp);
        store.delete(CUSTOM_KEYS.soft);
        store.delete(CUSTOM_KEYS.mist);
        store.delete(LEGACY_CUSTOM_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      });
    } catch (e) {}
  };

  const revokeAllCustomUrls = () => {
    ['sharp', 'soft', 'mist'].forEach((k) => {
      if (customBlobUrls[k]) {
        try {
          URL.revokeObjectURL(customBlobUrls[k]);
        } catch (e) {}
        customBlobUrls[k] = '';
      }
    });
  };

  const checkCanvasFilterSupport = () => {
    if (canvasFilterSupported !== null) return canvasFilterSupported;
    try {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 4;
      const ctx = c.getContext('2d');
      canvasFilterSupported = Boolean(ctx && 'filter' in ctx);
    } catch (e) {
      canvasFilterSupported = false;
    }
    return canvasFilterSupported;
  };

  /* الگوریتم سریع ۲گذره Box-Blur پشتیبان برای مرورگرهایی که ctx.filter ندارند (اجرا زیر ۱۵ms روی تصویر کوچک‌شده) */
  const applyFallbackCanvasBlur = (ctx, w, h, radius) => {
    const r = Math.max(1, Math.min(20, Math.round(radius)));
    const imgData = ctx.getImageData(0, 0, w, h);
    const src = imgData.data;
    const tmp = new Uint8ClampedArray(src.length);
    const runPass = (inArr, outArr) => {
      // Horizontal
      for (let y = 0; y < h; y++) {
        const row = y * w * 4;
        for (let x = 0; x < w; x++) {
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          const x0 = Math.max(0, x - r);
          const x1 = Math.min(w - 1, x + r);
          for (let xi = x0; xi <= x1; xi++) {
            const p = row + xi * 4;
            sr += inArr[p];
            sg += inArr[p + 1];
            sb += inArr[p + 2];
            cnt++;
          }
          const dst = row + x * 4;
          outArr[dst] = sr / cnt;
          outArr[dst + 1] = sg / cnt;
          outArr[dst + 2] = sb / cnt;
          outArr[dst + 3] = 255;
        }
      }
      // Vertical
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          const y0 = Math.max(0, y - r);
          const y1 = Math.min(h - 1, y + r);
          for (let yi = y0; yi <= y1; yi++) {
            const p = (yi * w + x) * 4;
            sr += outArr[p];
            sg += outArr[p + 1];
            sb += outArr[p + 2];
            cnt++;
          }
          const dst = (y * w + x) * 4;
          inArr[dst] = sr / cnt;
          inArr[dst + 1] = sg / cnt;
          inArr[dst + 2] = sb / cnt;
          inArr[dst + 3] = 255;
        }
      }
    };
    runPass(src, tmp);
    runPass(src, tmp);
    ctx.putImageData(imgData, 0, 0);
  };

  const canvasToWebpOrJpeg = (canvas, quality) =>
    new Promise((resolve, reject) => {
      canvas.toBlob(
        (webpBlob) => {
          if (webpBlob && webpBlob.size > 0) {
            resolve(webpBlob);
          } else {
            canvas.toBlob(
              (jpgBlob) => {
                if (jpgBlob && jpgBlob.size > 0) resolve(jpgBlob);
                else reject(new Error('BLOB_ENCODE_FAILED'));
              },
              'image/jpeg',
              quality
            );
          }
        },
        'image/webp',
        quality
      );
    });

  const renderBakedVariantBlob = async (img, maxW, maxH, blurPx, quality) => {
    const iw = img.width || 1080;
    const ih = img.height || 1920;
    const scale = Math.min(1, maxW / iw, maxH / ih);
    const tw = Math.max(1, Math.round(iw * scale));
    const th = Math.max(1, Math.round(ih * scale));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('NO_2D_CTX');

    const pad = blurPx > 0 ? Math.ceil(blurPx * 1.4) : 0;
    if (blurPx > 0 && checkCanvasFilterSupport()) {
      ctx.filter = `blur(${blurPx}px) saturate(108%)`;
      ctx.drawImage(img, -pad, -pad, tw + pad * 2, th + pad * 2);
      ctx.filter = 'none';
    } else {
      ctx.drawImage(img, -pad, -pad, tw + pad * 2, th + pad * 2);
      if (blurPx > 0) {
        applyFallbackCanvasBlur(ctx, tw, th, blurPx);
      }
    }
    return canvasToWebpOrJpeg(canvas, quality);
  };

  const decodeSourceToImage = (blobOrFile) =>
    new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(blobOrFile);
      const img = new Image();
      img.onload = () => {
        try {
          URL.revokeObjectURL(objUrl);
        } catch (e) {}
        resolve(img);
      };
      img.onerror = () => {
        try {
          URL.revokeObjectURL(objUrl);
        } catch (e) {}
        reject(new Error('IMG_DECODE_FAILED'));
      };
      img.src = objUrl;
    });

  const bakeAllThreeVariantsFromSource = async (blobOrFile) => {
    const img = await decodeSourceToImage(blobOrFile);
    const sharp = await renderBakedVariantBlob(img, 1080, 1920, 0, 0.88);
    const soft = await renderBakedVariantBlob(img, 420, 747, 7.0, 0.85);
    const mist = await renderBakedVariantBlob(img, 280, 498, 10.5, 0.82);
    return { sharp, soft, mist };
  };

  const getEffectiveDepth = () => {
    const baseDepth = ['sharp', 'soft', 'mist'].includes(state.wallpaperDepth)
      ? state.wallpaperDepth
      : 'soft';
    if (state.zenMode && state.activeTab === 'focus') {
      if (baseDepth === 'mist') return 'soft';
      if (baseDepth === 'soft') return 'sharp';
    }
    return baseDepth;
  };

  const hasCustomLoaded = () => Boolean(customBlobUrls.sharp || customBlobUrls.soft || customBlobUrls.mist);

  const getActiveUrl = () => {
    if (!state.wallpaperEnabled) return '';
    const effDepth = getEffectiveDepth();
    if (state.wallpaperSource === 'custom' && hasCustomLoaded()) {
      return customBlobUrls[effDepth] || customBlobUrls.soft || customBlobUrls.sharp || '';
    }
    const worldId = normalizeAliveWorldId(state.aliveWorld) || 'porcelain';
    const worldSet = WORLD_WALLPAPER_FILES[worldId] || WORLD_WALLPAPER_FILES.porcelain;
    return worldSet[effDepth] || worldSet.soft || worldSet.sharp;
  };

  const crossfadeToUrl = (url) => {
    const imgA = document.getElementById('df-wallpaper-img-a');
    const imgB = document.getElementById('df-wallpaper-img-b');
    const previewBg = document.getElementById('appearance-live-wallpaper-bg');

    if (previewBg) {
      previewBg.style.backgroundImage = url ? `url("${url}")` : '';
    }
    if (!imgA || !imgB) return;

    if (!url) {
      currentUrl = '';
      imgA.classList.remove('is-active');
      imgB.classList.remove('is-active');
      return;
    }

    if (
      !currentUrl &&
      imgA.classList.contains('is-active') &&
      imgA.getAttribute('src') === url
    ) {
      activeSlot = 'a';
      currentUrl = url;
      return;
    }

    if (url === currentUrl) return;

    const myGen = ++loadGen;
    const nextSlot = activeSlot === 'a' ? 'b' : 'a';
    const nextEl = nextSlot === 'a' ? imgA : imgB;
    const prevEl = activeSlot === 'a' ? imgA : imgB;

    const commitSwap = () => {
      if (myGen !== loadGen) return;
      currentUrl = url;
      activeSlot = nextSlot;
      nextEl.classList.add('is-active');
      prevEl.classList.remove('is-active');
    };

    nextEl.onload = () => {
      if (typeof nextEl.decode === 'function') {
        nextEl.decode().then(commitSwap).catch(commitSwap);
      } else {
        commitSwap();
      }
    };
    nextEl.onerror = () => {
      if (myGen !== loadGen) return;
      if (state.wallpaperSource === 'custom') {
        state.wallpaperSource = 'theme';
        syncUI({ fromScrub: false, animateSwitch: false });
      }
    };
    nextEl.src = url;
    if (nextEl.complete && nextEl.naturalWidth > 0) {
      if (typeof nextEl.decode === 'function') {
        nextEl.decode().then(commitSwap).catch(commitSwap);
      } else {
        commitSwap();
      }
    }
  };

  const syncUI = (options = {}) => {
    const fromScrub = Boolean(options.fromScrub);
    const animateSwitch = Boolean(options.animateSwitch);
    const enabled = Boolean(state.wallpaperEnabled);
    const depth = ['sharp', 'soft', 'mist'].includes(state.wallpaperDepth)
      ? state.wallpaperDepth
      : 'soft';
    const source = state.wallpaperSource === 'custom' && hasCustomLoaded() ? 'custom' : 'theme';

    state.wallpaperDepth = depth;
    document.body.dataset.wallpaperEnabled = enabled ? 'true' : 'false';
    document.body.dataset.wallpaperDepth = depth;
    document.body.dataset.wallpaperSource = source;

    setTgSwitchState(document.getElementById('tg-switch-wallpaper'), enabled, animateSwitch);

    const optionsWrap = document.getElementById('tg-wallpaper-options-wrap');
    if (optionsWrap) {
      optionsWrap.classList.toggle('hidden', !enabled);
      optionsWrap.classList.toggle('flex', enabled);
    }

    const subEl = document.getElementById('tg-wallpaper-subtext');
    if (subEl) {
      if (!enabled) {
        subEl.textContent = 'خاموش — پس‌زمینه ساده اتمسفریک';
      } else if (source === 'custom') {
        subEl.textContent = 'فعال — تصویر دلخواه (پخته‌شده در ۳ عمق)';
      } else {
        const wMeta = getAliveWorldMeta(state.aliveWorld);
        subEl.textContent = `فعال — والپیپر اختصاصی «${wMeta.label}»`;
      }
    }

    const depthLabels = { sharp: 'واضح', soft: 'نرم', mist: 'محو' };
    const depthValEl = document.getElementById('tg-val-wallpaper-depth');
    if (depthValEl) {
      depthValEl.textContent = depthLabels[depth] || 'نرم';
    }

    const depthOrder = ['sharp', 'soft', 'mist'];
    const depthIdx = Math.max(0, depthOrder.indexOf(depth));
    const depthInd = document.getElementById('wallpaper-depth-indicator');
    if (depthInd && !fromScrub) {
      depthInd.style.transform = `translate3d(${-depthIdx * 100}%, 0, 0)`;
    }

    document.querySelectorAll('[data-wallpaper-depth-btn]').forEach((btn) => {
      const isAct = btn.dataset.wallpaperDepthBtn === depth;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-checked', isAct ? 'true' : 'false');
    });

    const resetBtn = document.getElementById('wallpaper-reset-custom-btn');
    if (resetBtn) {
      resetBtn.classList.toggle('hidden', source !== 'custom');
    }

    crossfadeToUrl(getActiveUrl());
  };

  const assignCustomBlobUrls = (variants) => {
    revokeAllCustomUrls();
    ['sharp', 'soft', 'mist'].forEach((k) => {
      if (variants[k] instanceof Blob && variants[k].size > 0) {
        customBlobUrls[k] = URL.createObjectURL(variants[k]);
      }
    });
  };

  const hydrateCustomFromStorage = async () => {
    if (customHydrated) return;
    customHydrated = true;
    const stored = await loadCustomVariants();

    if (stored.sharp instanceof Blob && stored.soft instanceof Blob && stored.mist instanceof Blob) {
      assignCustomBlobUrls(stored);
      if (state.wallpaperEnabled && state.wallpaperSource === 'custom') {
        syncUI({ fromScrub: false, animateSwitch: false });
      }
      return;
    }

    // ارتقای خودکار یک‌باره عکس دلخواه ذخیره‌شده در نسخه v5.2.0 به ۳ نسخه ازپیش‌پخته‌شده
    const upgradeBase = stored.sharp || stored.legacy;
    if (upgradeBase instanceof Blob && upgradeBase.size > 0) {
      try {
        const baked = await bakeAllThreeVariantsFromSource(upgradeBase);
        await saveCustomVariants(baked);
        assignCustomBlobUrls(baked);
        if (state.wallpaperEnabled && state.wallpaperSource === 'custom') {
          syncUI({ fromScrub: false, animateSwitch: false });
        }
        return;
      } catch (e) {}
    }

    if (state.wallpaperSource === 'custom') {
      state.wallpaperSource = 'theme';
      if (state.wallpaperEnabled) {
        syncUI({ fromScrub: false, animateSwitch: false });
      }
    }
  };

  const applyCustomFile = async (file) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      triggerIslandToast('⚠️', 'لطفاً یک فایل تصویری معتبر انتخاب کن');
      return false;
    }
    try {
      const baked = await bakeAllThreeVariantsFromSource(file);
      await saveCustomVariants(baked);
      assignCustomBlobUrls(baked);
      customHydrated = true;
      state.wallpaperEnabled = true;
      state.wallpaperSource = 'custom';
      syncUI({ fromScrub: false, animateSwitch: true });
      saveState();
      playTactileSound('complete');
      triggerHaptic(8);
      triggerIslandToast('🖼️', 'والپیپر دلخواه در هر ۳ حالت آماده شد');
      return true;
    } catch (err) {
      triggerIslandToast('⚠️', 'پردازش یا ذخیره تصویر ناموفق بود');
      return false;
    }
  };

  const resetCustomToTheme = async () => {
    await deleteCustomVariants();
    revokeAllCustomUrls();
    state.wallpaperSource = 'theme';
    syncUI({ fromScrub: false, animateSwitch: false });
    saveState();
    playTactileSound('pop');
    triggerHaptic(6);
    triggerIslandToast('✨', 'والپیپر اختصاصی تم فعال شد');
  };

  return {
    syncUI,
    hydrateCustomFromStorage,
    applyCustomFile,
    resetCustomToTheme,
  };
})();

function setWallpaperEnabled(enabled, options = {}) {
  const nextVal = Boolean(enabled);
  const changed = nextVal !== state.wallpaperEnabled;
  state.wallpaperEnabled = nextVal;
  WallpaperEngine.syncUI({ fromScrub: false, animateSwitch: options.animate !== false });
  if (changed) {
    saveState();
    playTactileSound('pop');
    triggerHaptic(7);
  }
}

function setWallpaperDepth(depth, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const resolved = ['sharp', 'soft', 'mist'].includes(depth) ? depth : 'soft';
  const depthOrder = ['sharp', 'soft', 'mist'];
  const oldIdx = depthOrder.indexOf(state.wallpaperDepth);
  const newIdx = depthOrder.indexOf(resolved);
  const changed = resolved !== state.wallpaperDepth;

  state.wallpaperDepth = resolved;
  WallpaperEngine.syncUI({ fromScrub, animateSwitch: false });
  if (changed) {
    saveState();
    if (!fromScrub) {
      triggerBlobStretch(document.getElementById('wallpaper-depth-blob'), Math.max(1, Math.abs(newIdx - oldIdx)));
      playTactileSound('nav-step', newIdx - oldIdx);
      triggerHaptic(6);
    }
  }
}

function applyThemePreferences() {
  const world = getAliveWorldMeta(state.aliveWorld);
  state.aliveWorld = world.id;
  const isLight = Boolean(world.isLight);
  state.colorMode = isLight ? 'light' : 'dark';
  if (!isLight) {
    state.lastDarkWorld = world.id;
  }

  const activeBg = world.bgHex;
  document.body.dataset.aliveWorld = world.id;
  document.body.classList.toggle('theme-light', isLight);
  document.documentElement.style.backgroundColor = activeBg;
  document.body.style.backgroundColor = activeBg;

  const themeMeta = document.getElementById('meta-theme-color');
  const themeMetaDark = document.getElementById('meta-theme-color-dark');
  if (themeMeta) {
    themeMeta.setAttribute('content', activeBg);
  }
  if (themeMetaDark) {
    themeMetaDark.setAttribute('content', activeBg);
  }

  try {
    if (window.AndroidNative) {
      if (typeof window.AndroidNative.setSystemBarThemeWithColor === 'function') {
        window.AndroidNative.setSystemBarThemeWithColor(isLight, activeBg);
      } else if (typeof window.AndroidNative.setSystemBarTheme === 'function') {
        window.AndroidNative.setSystemBarTheme(isLight);
      }
    }
  } catch (e) {}

  const palette = ACCENT_PALETTES[state.accentTheme] || ACCENT_PALETTES.mint;
  const root = document.documentElement;
  const clampedRadius = Math.max(12, Math.min(24, Number(state.cardRadius) || 16));
  state.cardRadius = clampedRadius;
  root.style.setProperty('--mint-accent', isLight ? palette.lightHex : palette.hex);
  root.style.setProperty('--mint-accent-strong', isLight ? palette.lightStrong : palette.strong);
  root.style.setProperty('--mint-accent-rgb', isLight ? palette.lightRgb : palette.rgb);
  root.style.setProperty('--mint-contrast-text', isLight ? '#ffffff' : '#0b1617');
  root.style.setProperty('--card-radius', `${clampedRadius}px`);

  syncGlassStyleUI({ fromScrub: false, animateSwitch: false });
  WallpaperEngine.syncUI({ fromScrub: false, animateSwitch: false });

  const summaryEl = document.getElementById('tg-val-appearance-summary');
  if (summaryEl) {
    summaryEl.textContent = `${world.shortLabel || (isLight ? 'روز' : 'شب')}، ${palette.label} ‹`;
  }

  const worldValEl = document.getElementById('tg-val-alive-world');
  if (worldValEl) {
    worldValEl.textContent = world.label;
  }

  const accentNameEl = document.getElementById('tg-val-accent-name');
  if (accentNameEl) {
    accentNameEl.textContent = palette.label;
  }

  const dayNightLabel = document.getElementById('tg-day-night-label');
  if (dayNightLabel) {
    dayNightLabel.textContent = isLight
      ? 'تغییر به حالت شب'
      : 'تغییر به حالت روز';
  }

  const topModeBtn = document.getElementById('tg-top-mode-btn');
  if (topModeBtn) {
    topModeBtn.title = isLight ? 'تغییر به حالت شب' : 'تغییر به حالت روز';
    topModeBtn.innerHTML = renderSfIconHtml(
      isLight ? 'sun' : 'moon',
      'w-4 h-4',
      isLight ? 'text-amber-500' : 'text-white'
    );
  }

  const railThemeBtn = document.getElementById('rail-theme-btn');
  if (railThemeBtn) {
    railThemeBtn.title = isLight ? 'تغییر به حالت شب' : 'تغییر به حالت روز';
    railThemeBtn.innerHTML = renderSfIconHtml(
      isLight ? 'sun' : 'moon',
      'w-4 h-4',
      isLight ? 'text-amber-500' : 'text-slate-200'
    );
  }

  const homeMenuThemeIcon = document.getElementById('home-menu-theme-icon');
  if (homeMenuThemeIcon) {
    homeMenuThemeIcon.innerHTML = renderSfIconHtml(
      isLight ? 'sun' : 'moon',
      'w-4 h-4',
      ''
    );
  }

  document.querySelectorAll('[data-popover-theme]').forEach((btn) => {
    const active = btn.dataset.popoverTheme === (isLight ? 'light' : 'dark');
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  const radiusVal = document.getElementById('card-radius-val');
  const radiusSlider = document.getElementById('card-radius-slider');
  if (radiusVal) radiusVal.textContent = `${toPersianDigits(clampedRadius)} پیکسل`;
  if (radiusSlider) radiusSlider.value = String(clampedRadius);

  document.querySelectorAll('.accent-card-btn').forEach((btn) => {
    const active = btn.dataset.accent === state.accentTheme;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.style.borderColor = '';
    btn.style.backgroundColor = '';
  });

  document.querySelectorAll('[data-alive-world-btn]').forEach((btn) => {
    const active = btn.dataset.aliveWorldBtn === world.id;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });
}
/* ==================== موتور صدا، ویبره و صدای محیطی ==================== */
function ensureAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTactileSound(type, directionStep = 0) {
  if (!state.soundEnabled) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'complete') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'delete') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.1);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (type === 'nav-step') {
      const clampedStep = Math.max(-3, Math.min(3, Number(directionStep) || 0));
      const baseFreq = 640 + clampedStep * 68;
      const endFreq = baseFreq + (clampedStep >= 0 ? 115 : -85);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(320, endFreq), now + 0.065);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (type === 'scrub-tick') {
      const clampedStep = Math.max(-2, Math.min(2, Number(directionStep) || 0));
      const tickFreq = 740 + clampedStep * 55;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tickFreq, now);
      osc.frequency.exponentialRampToValueAtTime(tickFreq + 50, now + 0.024);
      gain.gain.setValueAtTime(0.024, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.start(now);
      osc.stop(now + 0.028);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.05);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  } catch (e) {}
}

function triggerHaptic(ms = 10) {
  if (!state.soundEnabled) return;
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) {}
}

function syncIslandAmbientButtonUI() {
  const cycleBtn = document.getElementById('island-ambient-cycle-btn');
  if (!cycleBtn) return;
  const ambientMeta = {
    off: { icon: 'speaker-slash', label: '' },
    rain: { icon: 'cloud-rain', label: 'باران' },
    brown: { icon: 'waves', label: 'عمیق' },
    nature: { icon: 'leaf', label: 'طبیعت' },
  };
  const info = ambientMeta[state.ambientMode] || ambientMeta.off;
  cycleBtn.classList.add('gap-1');
  cycleBtn.innerHTML = info.label
    ? `${renderSfIconHtml(info.icon, 'w-3.5 h-3.5')}<span>${info.label}</span>`
    : renderSfIconHtml(info.icon, 'w-3.5 h-3.5');
  cycleBtn.classList.toggle('text-[#7fd5d8]', state.ambientMode !== 'off');
  cycleBtn.classList.toggle('border-[#7fd5d8]/40', state.ambientMode !== 'off');
}

function getAmbientGainValue(volumePct = state.ambientVolume) {
  const clamped = Math.max(10, Math.min(100, Number(volumePct) || 45));
  return Number(((clamped / 100) * 0.1).toFixed(4));
}

function syncFocusAmbientPanelUI() {
  const ambientNames = {
    off: 'خاموش',
    rain: 'صدای باران',
    brown: 'نویز عمیق',
    nature: 'نسیم طبیعت',
  };
  const activeBadge = document.getElementById('focus-ambient-active-badge');
  const volRow = document.getElementById('focus-ambient-volume-row');
  const volSlider = document.getElementById('focus-ambient-volume-slider');
  const volVal = document.getElementById('focus-ambient-volume-val');
  const volPct = Math.max(10, Math.min(100, Math.round(Number(state.ambientVolume) || 45)));
  const isPlayingSound = Boolean(state.ambientMode && state.ambientMode !== 'off');

  if (activeBadge) {
    activeBadge.textContent = ambientNames[state.ambientMode] || 'خاموش';
  }
  if (volRow) {
    volRow.classList.toggle('is-visible', isPlayingSound);
    volRow.classList.toggle('hidden', !isPlayingSound);
  }
  if (volSlider && document.activeElement !== volSlider) {
    volSlider.value = String(volPct);
  }
  if (volVal) {
    volVal.textContent = `${toPersianDigits(volPct)}٪`;
  }
}

function setAmbientVolume(volumePct, options = {}) {
  const clamped = Math.max(10, Math.min(100, Math.round(Number(volumePct) || 45)));
  state.ambientVolume = clamped;
  const gainVal = getAmbientGainValue(clamped);

  if (activeAmbientGainNode) {
    try {
      if (audioCtx && audioCtx.state === 'running' && typeof activeAmbientGainNode.gain.setTargetAtTime === 'function') {
        activeAmbientGainNode.gain.setTargetAtTime(gainVal, audioCtx.currentTime, 0.04);
      } else {
        activeAmbientGainNode.gain.value = gainVal;
      }
    } catch (e) {}
  }

  syncFocusAmbientPanelUI();
  if (options.persist) {
    saveState();
  }
}

function setAmbientMode(mode) {
  state.ambientMode = mode || 'off';
  if (activeAmbientCleanup) {
    try {
      activeAmbientCleanup();
    } catch (e) {}
    activeAmbientCleanup = null;
  }
  activeAmbientGainNode = null;

  document.querySelectorAll('.ambient-chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.ambient === state.ambientMode);
  });

  syncIslandAmbientButtonUI();
  syncFocusAmbientPanelUI();
  syncDynamicIslandSatellite();

  if (state.ambientMode === 'off') return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  try {
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (state.ambientMode === 'brown') {
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.6;
      } else if (state.ambientMode === 'rain') {
        output[i] = white * 0.35;
      } else {
        output[i] = (lastOut + 0.05 * white) / 1.05;
        lastOut = output[i];
        output[i] *= 1.4;
      }
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = state.ambientMode === 'nature' ? 'bandpass' : 'lowpass';
    filter.frequency.value = state.ambientMode === 'rain' ? 950 : state.ambientMode === 'nature' ? 520 : 280;

    const gainNode = ctx.createGain();
    gainNode.gain.value = getAmbientGainValue(state.ambientVolume);
    activeAmbientGainNode = gainNode;

    whiteNoise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);
    whiteNoise.start(0);

    // باگ ۱۷: جداسازی try/catch برای stop و disconnect جهت جلوگیری از نشت حافظه صوتی
    activeAmbientCleanup = () => {
      if (activeAmbientGainNode === gainNode) {
        activeAmbientGainNode = null;
      }
      try {
        whiteNoise.stop();
      } catch (e) {}
      try {
        whiteNoise.disconnect();
      } catch (e) {}
      try {
        filter.disconnect();
      } catch (e) {}
      try {
        gainNode.disconnect();
      } catch (e) {}
    };
  } catch (e) {}
}

function spawnCelebrationSparkles() {
  if (hasFlowMotion()) {
    window.FlowMotion.sparkleBurst();
    return;
  }
  const colors = ['#7fd5d8', '#34d399', '#fbbf24', '#60a5fa', '#c084fc'];
  const cx = window.innerWidth / 2;
  const cy = 140;
  for (let i = 0; i < 16; i++) {
    const dot = document.createElement('span');
    dot.className = 'sparkle-particle';
    const angle = (Math.PI * 2 * i) / 16;
    const dist = 55 + Math.random() * 85;
    dot.style.left = `${cx}px`;
    dot.style.top = `${cy}px`;
    dot.style.backgroundColor = colors[i % colors.length];
    dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 840);
  }
}

/* ==================== داینامیک آیلند، کپسول زنده دوگانه و تایمر تمرکز ==================== */
function getSmartFocusCandidate() {
  const todayTasks = getTasksForDayView('today');
  if (todayTasks.length === 0) return null;
  const current = todayTasks.find((t) => t.id === state.focusedTaskId);
  if (current && !current.completed) return current;
  const activeTasks = todayTasks.filter((t) => !t.completed);
  return activeTasks.find((t) => t.urgent) || activeTasks[0] || current || todayTasks[0];
}

function advanceSmartFocusTask(cycleNext = false, directionStep = 1) {
  const todayTasks = getTasksForDayView('today');
  const activeTasks = todayTasks.filter((t) => !t.completed);
  const pool = activeTasks.length > 0 ? activeTasks : todayTasks;
  if (pool.length === 0) {
    state.focusedTaskId = null;
    if (state.focusRunning) scheduleFocusEndNotification();
    return null;
  }
  if (cycleNext) {
    const curIdx = pool.findIndex((t) => t.id === state.focusedTaskId);
    const step = directionStep < 0 ? -1 : 1;
    const baseIdx = curIdx === -1 ? 0 : curIdx;
    const nextIdx = (baseIdx + step + pool.length) % pool.length;
    const nextTask = pool[nextIdx];
    state.focusedTaskId = nextTask.id;

    const idleLabel = document.getElementById('island-idle-label');
    if (idleLabel) {
      idleLabel.classList.remove('is-sliding-next', 'is-sliding-prev');
      void idleLabel.offsetWidth;
      idleLabel.classList.add(step >= 0 ? 'is-sliding-next' : 'is-sliding-prev');
    }
    if (state.focusRunning) scheduleFocusEndNotification();
    return nextTask;
  }
  const nextSmart = activeTasks.find((t) => t.urgent) || activeTasks[0] || pool[0];
  state.focusedTaskId = nextSmart.id;
  if (state.focusRunning) scheduleFocusEndNotification();
  return nextSmart;
}

function clearIslandAnimationClasses(shell) {
  if (!shell) return;
  shell.classList.remove('is-popping');
}

function isIslandSettingsSubpageOpen() {
  if (state.activeTab !== 'settings') return false;
  const sub = document.getElementById('tg-island-subpage');
  return Boolean(sub && !sub.classList.contains('hidden'));
}

function syncDynamicIslandHiddenState(forceComposerFullscreen = null) {
  const islandEl = document.getElementById('dynamic-island');
  if (!islandEl) return;
  const hiddenByComposer =
    forceComposerFullscreen !== null
      ? Boolean(forceComposerFullscreen && window.innerWidth < 640)
      : Boolean(
          window.innerWidth < 640 &&
            composerShutterController &&
            typeof composerShutterController.isFullscreenMode === 'function' &&
            composerShutterController.isFullscreenMode()
        );
  const hiddenBySettings = state.activeTab === 'settings' && !isIslandSettingsSubpageOpen();
  const hiddenByZen = Boolean(state.zenMode && state.activeTab === 'focus');
  const shouldHide = hiddenByComposer || hiddenBySettings || hiddenByZen;
  if (shouldHide && state.islandMode === 'expanded') {
    setIslandMode('idle', { skipMorph: true });
  }
  islandEl.classList.toggle('is-hidden-for-sheet', shouldHide);
  const scrimEl = document.getElementById('status-bar-scrim') || document.querySelector('.status-bar-scrim');
  if (scrimEl) scrimEl.classList.toggle('is-island-hidden', shouldHide);
  syncDynamicIslandSatellite();
}

/* ==================== حالت تمام‌صفحه ذِن (Phase 5 — Deep Focus Zen Mode) ==================== */
function setZenMode(enabled, options = {}) {
  const silent = Boolean(options.silent);
  const nextZen = Boolean(enabled);

  if (nextZen && state.activeTab !== 'focus') {
    switchTab('focus');
  }

  const changed = state.zenMode !== nextZen;
  state.zenMode = nextZen;
  document.body.classList.toggle('is-zen-mode', nextZen);

  const zenBtn = document.getElementById('focus-zen-toggle-btn');
  const zenLabel = document.getElementById('focus-zen-toggle-label');
  if (zenBtn) {
    zenBtn.classList.toggle('is-active', nextZen);
    zenBtn.setAttribute('aria-pressed', nextZen ? 'true' : 'false');
  }
  if (zenLabel) {
    zenLabel.textContent = nextZen ? 'خروج از ذِن' : 'حالت ذِن';
  }

  syncDynamicIslandHiddenState();
  WallpaperEngine.syncUI({ fromScrub: false, animateSwitch: false });
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }

  if (changed && !silent) {
    playTactileSound('pop');
    triggerHaptic(8);
  }
}

/* ==================== تنظیمات و موتور جیوه‌ای داینامیک آیلند (Teardrop / Pop / Slide + Ring + Content Blur + Morph Haptics) ==================== */
function getIslandStageEl() {
  return document.getElementById('island-stage') || document.querySelector('.island-stage');
}

function getMotionScaleFactor() {
  return cachedMotionScaleFactor > 0 ? cachedMotionScaleFactor : 1;
}

function clearIslandTeardropPaths() {
  const mergedPath = document.getElementById('island-teardrop-merged');
  const mainPath = document.getElementById('island-teardrop-main');
  const satPath = document.getElementById('island-teardrop-sat');
  if (mergedPath) mergedPath.setAttribute('d', '');
  if (mainPath) mainPath.setAttribute('d', '');
  if (satPath) satPath.setAttribute('d', '');
}

function stopIslandTeardropAnimation() {
  if (islandTeardropTimer) {
    clearTimeout(islandTeardropTimer);
    islandTeardropTimer = null;
  }
  if (islandTeardropRaf) {
    cancelAnimationFrame(islandTeardropRaf);
    islandTeardropRaf = null;
  }
  const stage = getIslandStageEl();
  const shell = document.getElementById('dynamic-island');
  const satellite = document.getElementById('island-satellite');
  const idleLayer = document.getElementById('island-idle-layer');
  const toastLayer = document.getElementById('island-toast-layer');
  if (stage) {
    stage.classList.remove('is-teardrop-morphing', 'is-teardrop-js-driven', 'is-teardrop-pending');
    stage.style.removeProperty('--td-svg-opacity');
    stage.style.removeProperty('--td-shell-opacity');
  }
  if (shell && !shell.classList.contains('is-island-pulling')) {
    shell.style.transform = '';
  }
  if (satellite) {
    satellite.style.transform = '';
    satellite.style.opacity = '';
  }
  if (idleLayer) idleLayer.style.width = '';
  if (toastLayer) toastLayer.style.width = '';
  clearIslandTeardropPaths();
}

function updateDynamicIslandSettingsUI(animateSwitches = false) {
  const sepMode = ['teardrop', 'pop', 'slide'].includes(state.islandSeparation)
    ? state.islandSeparation
    : 'teardrop';
  const sepLabels = {
    teardrop: 'قطره‌ای',
    pop: 'جهشی',
    slide: 'لغزشی',
  };
  const sepDescriptions = {
    teardrop: 'قطره دوم با کشش سطحی از دل آیلند بیرون کشیده شده و هنگام توقف دوباره در آن ذوب می‌شود.',
    pop: 'کپسول دوم با جهش فنری درجا در جایگاه نهایی ظاهر و محو می‌شود.',
    slide: 'کپسول دوم به‌آرامی و بدون جهش از پشت لبه آیلند به بیرون می‌لغزد.',
  };

  const summaryEl = document.getElementById('tg-val-island-summary');
  if (summaryEl) {
    summaryEl.textContent = `${sepLabels[sepMode] || 'قطره‌ای'} ‹`;
  }

  const descEl = document.getElementById('tg-island-sep-desc');
  if (descEl) {
    descEl.textContent = sepDescriptions[sepMode] || sepDescriptions.teardrop;
  }

  document.querySelectorAll('.island-sep-card-btn').forEach((btn) => {
    const active = btn.dataset.islandSep === sepMode;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  });

  setTgSwitchState(
    document.getElementById('tg-switch-island-ring'),
    state.islandProgressRing !== false,
    animateSwitches
  );
  setTgSwitchState(
    document.getElementById('tg-switch-island-blur'),
    state.islandContentBlur !== false,
    animateSwitches
  );
  setTgSwitchState(
    document.getElementById('tg-switch-island-haptics'),
    state.islandMorphHaptics !== false,
    animateSwitches
  );

  const demoNotice = document.getElementById('tg-island-demo-notice');
  if (demoNotice) {
    demoNotice.classList.toggle('hidden', state.activeGpuTier !== 'performance');
  }
}

function applyDynamicIslandPreferences() {
  const stage = getIslandStageEl();
  if (!stage) return;
  const sepMode = ['teardrop', 'pop', 'slide'].includes(state.islandSeparation)
    ? state.islandSeparation
    : 'teardrop';
  stage.dataset.islandSeparation = sepMode;
  stage.dataset.islandProgressRing = state.islandProgressRing !== false ? 'true' : 'false';
  stage.dataset.islandContentBlur = state.islandContentBlur !== false ? 'true' : 'false';

  if (sepMode !== 'teardrop') {
    stopIslandTeardropAnimation();
  }
  updateDynamicIslandSettingsUI(false);
}

function setIslandSeparationMode(mode) {
  if (!['teardrop', 'pop', 'slide'].includes(mode)) return;
  state.islandSeparation = mode;
  applyDynamicIslandPreferences();
  saveState();
}

function setIslandProgressRingEnabled(enabled) {
  state.islandProgressRing = Boolean(enabled);
  applyDynamicIslandPreferences();
  updateDynamicIslandSettingsUI(true);
  syncDynamicIslandSatellite();
  saveState();
}

function setIslandContentBlurEnabled(enabled) {
  state.islandContentBlur = Boolean(enabled);
  applyDynamicIslandPreferences();
  updateDynamicIslandSettingsUI(true);
  saveState();
}

function setIslandMorphHapticsEnabled(enabled) {
  state.islandMorphHaptics = Boolean(enabled);
  updateDynamicIslandSettingsUI(true);
  saveState();
}

function stopDynamicIslandLiveDemo(silent = false) {
  if (islandDemoTimer) {
    clearTimeout(islandDemoTimer);
    islandDemoTimer = null;
  }
  if (islandDemoFinishTimer) {
    clearTimeout(islandDemoFinishTimer);
    islandDemoFinishTimer = null;
  }
  const wasActive = islandDemoActive || islandDemoForceHide;
  islandDemoActive = false;
  islandDemoForceHide = false;

  const demoBtn = document.getElementById('tg-island-demo-btn');
  if (demoBtn) {
    demoBtn.classList.remove('is-demo-running');
    demoBtn.textContent = 'تست زنده';
  }

  if (wasActive && !silent) {
    syncDynamicIslandSatellite();
  }
}

function runDynamicIslandLiveDemo() {
  stopDynamicIslandLiveDemo(true);

  if (state.islandMode === 'expanded') {
    setIslandMode('idle', { skipMorph: true });
  }

  const demoBtn = document.getElementById('tg-island-demo-btn');
  if (demoBtn) {
    demoBtn.classList.add('is-demo-running');
    demoBtn.textContent = 'در حال نمایش...';
  }

  const scale = getMotionScaleFactor();
  const hasRealLive = Boolean(state.focusRunning || state.ambientMode !== 'off');

  if (hasRealLive) {
    /* در صورت فعال بودن تایمر یا صدا، بدون دست زدن به وضعیت واقعی یک چرخه ادغام و جداسازی نمایش داده می‌شود */
    islandDemoForceHide = true;
    syncDynamicIslandSatellite();

    islandDemoTimer = setTimeout(() => {
      islandDemoTimer = null;
      islandDemoForceHide = false;
      syncDynamicIslandSatellite();

      islandDemoFinishTimer = setTimeout(() => {
        islandDemoFinishTimer = null;
        if (demoBtn) {
          demoBtn.classList.remove('is-demo-running');
          demoBtn.textContent = 'تست زنده';
        }
      }, Math.round(700 * scale));
    }, Math.round(820 * scale));
  } else {
    islandDemoActive = true;
    syncDynamicIslandSatellite();

    islandDemoTimer = setTimeout(() => {
      islandDemoTimer = null;
      islandDemoActive = false;
      syncDynamicIslandSatellite();

      islandDemoFinishTimer = setTimeout(() => {
        islandDemoFinishTimer = null;
        if (demoBtn) {
          demoBtn.classList.remove('is-demo-running');
          demoBtn.textContent = 'تست زنده';
        }
      }, Math.round(680 * scale));
    }, Math.round(1350 * scale));
  }
}

function openAppearanceSettingsSubpage(sourceEl = null) {
  const trigger = sourceEl instanceof Element ? sourceEl : document.getElementById('tg-row-appearance');
  const triggerRect = trigger ? trigger.getBoundingClientRect() : null;
  document.getElementById('tg-settings-main')?.classList.add('hidden');
  document.getElementById('tg-island-subpage')?.classList.add('hidden');
  document.getElementById('tg-island-subpage')?.classList.remove('flex');
  const sub = document.getElementById('tg-appearance-subpage');
  sub?.classList.remove('hidden');
  sub?.classList.add('flex');
  applyThemePreferences();
  updateGpuSettingsLabels();
  updateMotionProfileSettingsUI();
  requestAnimationFrame(() => {
    const selectedWorldCard = document.querySelector('#alive-worlds-gallery .alive-world-card.is-selected');
    if (selectedWorldCard && typeof selectedWorldCard.scrollIntoView === 'function') {
      try {
        selectedWorldCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      } catch (e) {}
    }
  });
  if (sub) {
    GlassMorphEngine.morphSubpage(sub, { reverse: false, sourceRect: triggerRect });
  }
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
  playTactileSound('pop');
}

function closeAppearanceSettingsSubpage(silent = false) {
  const sub = document.getElementById('tg-appearance-subpage');
  if (sub) GlassMorphEngine.stop(sub);
  sub?.classList.add('hidden');
  sub?.classList.remove('flex');
  const mainEl = document.getElementById('tg-settings-main');
  mainEl?.classList.remove('hidden');
  if (mainEl) {
    GlassMorphEngine.morphSubpage(mainEl, { reverse: true });
  }
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
  if (!silent) {
    playTactileSound('pop');
  }
}

function openIslandSettingsSubpage(sourceEl = null) {
  const trigger = sourceEl instanceof Element ? sourceEl : document.getElementById('tg-row-island');
  const triggerRect = trigger ? trigger.getBoundingClientRect() : null;
  document.getElementById('tg-settings-main')?.classList.add('hidden');
  document.getElementById('tg-appearance-subpage')?.classList.add('hidden');
  document.getElementById('tg-appearance-subpage')?.classList.remove('flex');
  const sub = document.getElementById('tg-island-subpage');
  sub?.classList.remove('hidden');
  sub?.classList.add('flex');
  updateDynamicIslandSettingsUI(false);
  syncDynamicIslandHiddenState();
  syncDynamicIslandExpandedHeight();
  if (sub) {
    GlassMorphEngine.morphSubpage(sub, { reverse: false, sourceRect: triggerRect });
  }
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
  playTactileSound('pop');
}

function closeIslandSettingsSubpage(silent = false) {
  stopDynamicIslandLiveDemo(true);
  const sub = document.getElementById('tg-island-subpage');
  if (sub) GlassMorphEngine.stop(sub);
  sub?.classList.add('hidden');
  sub?.classList.remove('flex');
  const mainEl = document.getElementById('tg-settings-main');
  mainEl?.classList.remove('hidden');
  syncDynamicIslandHiddenState();
  if (mainEl) {
    GlassMorphEngine.morphSubpage(mainEl, { reverse: true });
  }
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
  if (!silent) {
    playTactileSound('pop');
  }
}

function triggerIslandMorphHaptic(pattern = 8) {
  if (!hasInitializedApp || state.islandMorphHaptics === false) return;
  triggerHaptic(pattern);
}

/* ==================== هندسه برداری خالص Teardrop (بدون فیلتر بلور — ۱۲۰ فریم واقعی) ==================== */
function buildVectorPillWithLeftTip(left, right, cy, r, tip) {
  const c1x = left + r;
  const c2x = right - r;
  const top = cy - r;
  const bot = cy + r;
  if (Math.abs(tip) < 0.05) {
    return (
      `M ${c1x.toFixed(2)} ${top.toFixed(2)} ` +
      `L ${c2x.toFixed(2)} ${top.toFixed(2)} ` +
      `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${c2x.toFixed(2)} ${bot.toFixed(2)} ` +
      `L ${c1x.toFixed(2)} ${bot.toFixed(2)} ` +
      `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${c1x.toFixed(2)} ${top.toFixed(2)} Z`
    );
  }
  const k = 0.5523;
  const tipX = left - tip;
  const tipKy = r * Math.max(0.28, k - tip * 0.036);
  const capKx = r * k;
  return (
    `M ${c1x.toFixed(2)} ${top.toFixed(2)} ` +
    `L ${c2x.toFixed(2)} ${top.toFixed(2)} ` +
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${c2x.toFixed(2)} ${bot.toFixed(2)} ` +
    `L ${c1x.toFixed(2)} ${bot.toFixed(2)} ` +
    `C ${(c1x - capKx).toFixed(2)} ${bot.toFixed(2)} ${tipX.toFixed(2)} ${(cy + tipKy).toFixed(2)} ${tipX.toFixed(2)} ${cy.toFixed(2)} ` +
    `C ${tipX.toFixed(2)} ${(cy - tipKy).toFixed(2)} ${(c1x - capKx).toFixed(2)} ${top.toFixed(2)} ${c1x.toFixed(2)} ${top.toFixed(2)} Z`
  );
}

function buildVectorDropletWithRightTail(cx, cy, rx, ry, tail) {
  const top = cy - ry;
  const bot = cy + ry;
  if (Math.abs(tail) < 0.05) {
    return (
      `M ${cx.toFixed(2)} ${top.toFixed(2)} ` +
      `A ${rx.toFixed(2)} ${ry.toFixed(2)} 0 0 1 ${cx.toFixed(2)} ${bot.toFixed(2)} ` +
      `A ${rx.toFixed(2)} ${ry.toFixed(2)} 0 0 1 ${cx.toFixed(2)} ${top.toFixed(2)} Z`
    );
  }
  const k = 0.5523;
  const apexX = cx + rx + tail;
  const tailKy = ry * Math.max(0.22, k - tail * 0.044);
  const capKx = rx * k;
  return (
    `M ${cx.toFixed(2)} ${top.toFixed(2)} ` +
    `C ${(cx + capKx).toFixed(2)} ${top.toFixed(2)} ${apexX.toFixed(2)} ${(cy - tailKy).toFixed(2)} ${apexX.toFixed(2)} ${cy.toFixed(2)} ` +
    `C ${apexX.toFixed(2)} ${(cy + tailKy).toFixed(2)} ${(cx + capKx).toFixed(2)} ${bot.toFixed(2)} ${cx.toFixed(2)} ${bot.toFixed(2)} ` +
    `A ${rx.toFixed(2)} ${ry.toFixed(2)} 0 0 1 ${cx.toFixed(2)} ${top.toFixed(2)} Z`
  );
}

function buildVectorMergedTeardrop(mainLeft, mainRight, cy, rMain, satCx, satRx, satRy, pinch) {
  const c1x = mainLeft + rMain;
  const c2x = mainRight - rMain;
  const d = c1x - satCx;
  const topM = cy - rMain;
  const botM = cy + rMain;

  if (d <= 0.6) {
    return (
      `M ${c1x.toFixed(2)} ${topM.toFixed(2)} ` +
      `L ${c2x.toFixed(2)} ${topM.toFixed(2)} ` +
      `A ${rMain.toFixed(2)} ${rMain.toFixed(2)} 0 0 1 ${c2x.toFixed(2)} ${botM.toFixed(2)} ` +
      `L ${c1x.toFixed(2)} ${botM.toFixed(2)} ` +
      `A ${rMain.toFixed(2)} ${rMain.toFixed(2)} 0 0 1 ${c1x.toFixed(2)} ${topM.toFixed(2)} Z`
    );
  }

  const topS = cy - satRy;
  const botS = cy + satRy;
  const midX = satCx + d * 0.48;
  const minR = Math.min(rMain, satRy);
  const waistY = Math.max(1.8, Math.min(minR, minR * (1 - 0.89 * Math.pow(pinch, 1.35))));
  const spanL = Math.max(0.4, midX - satCx);
  const spanR = Math.max(0.4, c1x - midX);
  const hl = spanL * 0.56;
  const hr = spanR * 0.56;

  return (
    `M ${c1x.toFixed(2)} ${topM.toFixed(2)} ` +
    `L ${c2x.toFixed(2)} ${topM.toFixed(2)} ` +
    `A ${rMain.toFixed(2)} ${rMain.toFixed(2)} 0 0 1 ${c2x.toFixed(2)} ${botM.toFixed(2)} ` +
    `L ${c1x.toFixed(2)} ${botM.toFixed(2)} ` +
    `C ${(c1x - hr).toFixed(2)} ${botM.toFixed(2)} ${(midX + hr).toFixed(2)} ${(cy + waistY).toFixed(2)} ${midX.toFixed(2)} ${(cy + waistY).toFixed(2)} ` +
    `C ${(midX - hl).toFixed(2)} ${(cy + waistY).toFixed(2)} ${(satCx + hl).toFixed(2)} ${botS.toFixed(2)} ${satCx.toFixed(2)} ${botS.toFixed(2)} ` +
    `A ${satRx.toFixed(2)} ${satRy.toFixed(2)} 0 0 1 ${satCx.toFixed(2)} ${topS.toFixed(2)} ` +
    `C ${(satCx + hl).toFixed(2)} ${topS.toFixed(2)} ${(midX - hl).toFixed(2)} ${(cy - waistY).toFixed(2)} ${midX.toFixed(2)} ${(cy - waistY).toFixed(2)} ` +
    `C ${(midX + hr).toFixed(2)} ${(cy - waistY).toFixed(2)} ${(c1x - hr).toFixed(2)} ${topM.toFixed(2)} ${c1x.toFixed(2)} ${topM.toFixed(2)} Z`
  );
}

/* اندازه‌گیری دقیق پیکسلی از DOM واقعی برای حذف کامل هرگونه پرش یا پله در لحظه پایان حرکت */
function computeIslandTeardropMetrics(isToastMode) {
  const stage = getIslandStageEl();
  const shell = document.getElementById('dynamic-island');
  const vw = Math.max(320, window.innerWidth || (stage && stage.clientWidth) || 390);
  const shellWidth = (shell && shell.offsetWidth) || Math.min(vw * 0.92, 344);
  const satW = 44;
  const satGap = 12;
  const satRadius = satW / 2;
  const svgCenterX = 190;
  const svgTopY = 20;

  const pillH = isToastMode ? 48 : 44;
  const pillRadius = pillH / 2;
  const satY = isToastMode ? 2 : 0;
  const cy = svgTopY + pillRadius;

  /* عرض دقیق حالت تک‌تایی مطابق clip-path واقعی CSS */
  const idleTargetW = Math.min(shellWidth, 226);
  const idleInsetX = Math.max(0, Math.round((shellWidth - idleTargetW) / 2));
  const singleW = isToastMode
    ? Math.max(120, shellWidth - 8)
    : Math.max(120, shellWidth - idleInsetX * 2);

  /* عرض دقیق حالت دوتایی مطابق --island-split-inset-x / --island-split-toast-inset-x */
  const rawSplitW = isToastMode
    ? Math.min(Math.max(228, Math.min(vw * 0.68, 276)), vw * 0.94 - satW - satGap)
    : Math.min(Math.max(178, Math.min(vw * 0.54, 218)), vw * 0.94 - satW - satGap);
  const splitInsetX = Math.max(0, Math.round((shellWidth - Math.min(shellWidth, rawSplitW)) / 2));
  const splitW = Math.max(120, shellWidth - splitInsetX * 2);

  const shiftXSplit = (satW + satGap) / 2;
  const finalCenterDist = pillRadius + satRadius + satGap;
  const snapCenterDist = pillRadius + satRadius + 8.0;

  return {
    satW,
    satGap,
    satRadius,
    svgCenterX,
    svgTopY,
    pillH,
    pillRadius,
    satY,
    cy,
    singleW,
    splitW,
    shiftXSplit,
    finalCenterDist,
    snapCenterDist,
  };
}

/* موتور برداری خالص Teardrop بدون بوردر (خروج واقعی از دل آیلند -> گردن کشسان -> قطع -> Crossfade نرم ۱:۱) */
function playIslandTeardropAnimation(isSeparating, startDelayMs = 0) {
  const stage = getIslandStageEl();
  const shell = document.getElementById('dynamic-island');
  const satellite = document.getElementById('island-satellite');
  const idleLayer = document.getElementById('island-idle-layer');
  const toastLayer = document.getElementById('island-toast-layer');
  const mergedPath = document.getElementById('island-teardrop-merged');
  const mainPath = document.getElementById('island-teardrop-main');
  const satPath = document.getElementById('island-teardrop-sat');
  if (!stage || !shell || !satellite || !mergedPath || !mainPath || !satPath) return;

  if (
    state.islandSeparation !== 'teardrop' ||
    state.activeGpuTier === 'performance' ||
    document.body.classList.contains('island-legacy-box') ||
    stage.classList.contains('is-sheet-hidden') ||
    stage.classList.contains('is-island-expanded')
  ) {
    stopIslandTeardropAnimation();
    return;
  }

  stopIslandTeardropAnimation();

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smoothstep = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const launchPhysicsLoop = () => {
    islandTeardropTimer = null;
    if (
      state.islandSeparation !== 'teardrop' ||
      state.activeGpuTier === 'performance' ||
      stage.classList.contains('is-sheet-hidden') ||
      stage.classList.contains('is-island-expanded')
    ) {
      stopIslandTeardropAnimation();
      return;
    }

    const isToastMode = state.islandMode === 'toast';
    const m = computeIslandTeardropMetrics(isToastMode);
    const scale = getMotionScaleFactor();
    const durationMs = Math.max(300, Math.round((isSeparating ? 620 : 560) * scale));
    const uSnapSep = 0.48;
    const uSettleSep = 0.85;
    const uFuseMerge = 0.30;
    let startTs = null;
    let pinchHapticFired = false;

    const paintFrame = (u) => {
      let d = 0;
      let rx = m.satRadius;
      let ry = m.satRadius;
      let pinch = 0;
      let isConnected = true;
      let tailSat = 0;
      let tailMain = 0;
      let mainT = 0;
      let mainBulge = 0;
      let satOpacity = 0;

      if (isSeparating) {
        if (u <= uSnapSep) {
          /* فاز ۱: تورم و خروج واقعی از مرکز قوس چپ آیلند (d: 0 -> snapCenterDist) با باریک شدن گردن */
          const p = u / uSnapSep;
          d = m.snapCenterDist * (p * p * (3 - 2 * p));
          pinch = smoothstep(0.24, 1.0, p);
          const stretch = Math.sin(p * Math.PI * 0.5) * 2.5;
          rx = m.satRadius + stretch;
          ry = m.satRadius - stretch * 0.55;
          isConnected = true;
        } else {
          /* فاز ۲: قطع ناگهانی گردن و جمع شدن نوک قطره + آرام‌گیری کامل تا u = 0.85 */
          const p = clamp01((u - uSnapSep) / (uSettleSep - uSnapSep));
          const kick = Math.sin(p * Math.PI) * 2.8 * Math.exp(-3.2 * p);
          const base = m.snapCenterDist + (m.finalCenterDist - m.snapCenterDist) * (1 - Math.pow(1 - p, 2.5));
          d = base + kick;
          tailSat = 3.2 * Math.exp(-5.0 * p) * Math.cos(p * Math.PI * 2.0);
          tailMain = 2.2 * Math.exp(-5.4 * p) * Math.cos(p * Math.PI * 1.9);
          const osc = 2.4 * Math.exp(-4.0 * p) * Math.cos(p * Math.PI * 2.2);
          rx = m.satRadius + osc;
          ry = m.satRadius - osc * 0.65;

          const endBlend = smoothstep(0.80, 1.0, p);
          d = d * (1 - endBlend) + m.finalCenterDist * endBlend;
          rx = rx * (1 - endBlend) + m.satRadius * endBlend;
          ry = ry * (1 - endBlend) + m.satRadius * endBlend;
          tailSat *= 1 - endBlend;
          tailMain *= 1 - endBlend;
          isConnected = false;

          if (!pinchHapticFired) {
            pinchHapticFired = true;
            triggerIslandMorphHaptic(9);
          }
        }

        mainT = smoothstep(0.05, 0.74, u);
        satOpacity = smoothstep(0.22, 0.48, u);
      } else {
        if (u < uFuseMerge) {
          /* بازگشت فاز ۱: کشش مغناطیسی دایره به سمت آیلند و ایجاد قله اتصال */
          const p = u / uFuseMerge;
          const easeIn = p * p;
          d = m.finalCenterDist - (m.finalCenterDist - m.snapCenterDist) * easeIn;
          tailSat = 2.8 * Math.sin(p * Math.PI * 0.5);
          tailMain = 1.9 * Math.sin(p * Math.PI * 0.5);
          const stretch = Math.sin(p * Math.PI * 0.5) * 2.2;
          rx = m.satRadius + stretch;
          ry = m.satRadius - stretch * 0.55;
          isConnected = false;
        } else {
          /* بازگشت فاز ۲: اتصال پل و ذوب شدن کامل قطره درون قوس چپ آیلند تا u = 0.80 */
          const p = clamp01((u - uFuseMerge) / (0.80 - uFuseMerge));
          const s = p * p * (3 - 2 * p);
          d = m.snapCenterDist * (1 - s);
          pinch = 1 - smoothstep(0.0, 0.76, p);
          const stretch = Math.cos(p * Math.PI * 0.5) * 2.2;
          rx = m.satRadius + stretch;
          ry = m.satRadius - stretch * 0.55;
          isConnected = true;

          if (!pinchHapticFired) {
            pinchHapticFired = true;
            triggerIslandMorphHaptic(7);
          }
        }

        mainT = 1 - smoothstep(0.14, 0.82, u);
        if (u > 0.44 && u < 0.82) {
          const bulgeP = clamp01((u - 0.44) / 0.38);
          mainBulge = Math.sin(bulgeP * Math.PI) * 4.2;
        }
        satOpacity = 1 - smoothstep(0.32, 0.58, u);
      }

      const mainW = m.singleW + (m.splitW - m.singleW) * mainT + mainBulge;
      const mainShiftX = m.shiftXSplit * mainT;
      const mainCx = m.svgCenterX + mainShiftX;
      const mainLeft = mainCx - mainW / 2;
      const mainRight = mainCx + mainW / 2;
      const c1x = mainLeft + m.pillRadius;
      const satCx = c1x - d;
      const satOffsetFromCenter = satCx - m.svgCenterX;
      const satScaleX = rx / m.satRadius;
      const satScaleY = ry / m.satRadius;

      /* مختصات دقیق ۱:۱ بدون جبران خط دور (مسیر برداری بدون stroke و هم‌ابعاد کامل با ۴۴px/۴۸px) */
      const satRx = Math.max(4, rx);
      const satRy = Math.max(4, ry);

      if (isConnected) {
        mergedPath.setAttribute(
          'd',
          buildVectorMergedTeardrop(mainLeft, mainRight, m.cy, m.pillRadius, satCx, satRx, satRy, pinch)
        );
        if (mainPath.getAttribute('d')) mainPath.setAttribute('d', '');
        if (satPath.getAttribute('d')) satPath.setAttribute('d', '');
      } else {
        if (mergedPath.getAttribute('d')) mergedPath.setAttribute('d', '');
        mainPath.setAttribute(
          'd',
          buildVectorPillWithLeftTip(mainLeft, mainRight, m.cy, m.pillRadius, tailMain)
        );
        satPath.setAttribute(
          'd',
          buildVectorDropletWithRightTail(satCx, m.cy, satRx, satRy, tailSat)
        );
      }

      /* همگام‌سازی ۱:۱ موقعیت و عرض لایه متن، ساعت و حلقه پیشرفت با بدنه برداری */
      shell.style.transform = `translate3d(${mainShiftX.toFixed(2)}px, 0, 0) scale3d(1, 1, 1)`;
      if (isToastMode && toastLayer) {
        toastLayer.style.width = `${mainW.toFixed(2)}px`;
      } else if (!isToastMode && idleLayer) {
        idleLayer.style.width = `${mainW.toFixed(2)}px`;
      }
      satellite.style.transform = `translate3d(calc(-50% + ${satOffsetFromCenter.toFixed(2)}px), ${m.satY}px, 0) scale3d(${satScaleX.toFixed(4)}, ${satScaleY.toFixed(4)}, 1)`;
      satellite.style.opacity = satOpacity.toFixed(3);

      /* Crossfade نرم در ۱۶٪ پایانی (u: 0.84 -> 1.0) پس از ثبات کامل شکل برای تحویل بی‌درز بدون پرش بوردر */
      const crossfade = smoothstep(0.84, 1.0, u);
      stage.style.setProperty('--td-svg-opacity', (1 - crossfade).toFixed(3));
      stage.style.setProperty('--td-shell-opacity', crossfade.toFixed(3));
    };

    stage.classList.remove('is-teardrop-pending');
    stage.style.setProperty('--td-svg-opacity', '1');
    stage.style.setProperty('--td-shell-opacity', '0');
    stage.classList.add('is-teardrop-morphing', 'is-teardrop-js-driven');

    /* رندر هم‌زمان فریم صفر قبل از نقاشی بعدی مرورگر برای حذف کامل فلش لحظه‌ای */
    paintFrame(0);

    const renderPhysicsStep = (now) => {
      if (
        stage.classList.contains('is-sheet-hidden') ||
        stage.classList.contains('is-island-expanded') ||
        shell.classList.contains('is-island-pulling')
      ) {
        stopIslandTeardropAnimation();
        return;
      }

      if (startTs === null) startTs = now;
      const u = clamp01((now - startTs) / durationMs);
      paintFrame(u);

      if (u < 1) {
        islandTeardropRaf = requestAnimationFrame(renderPhysicsStep);
      } else {
        islandTeardropRaf = null;
        /* پاک‌سازی نهایی فقط پس از محو ۱۰۰٪ SVG و ظاهر شدن ۱۰۰٪ شیشه مایع CSS */
        stage.classList.remove('is-teardrop-morphing', 'is-teardrop-js-driven', 'is-teardrop-pending');
        stage.style.removeProperty('--td-svg-opacity');
        stage.style.removeProperty('--td-shell-opacity');
        shell.style.transform = '';
        satellite.style.transform = '';
        satellite.style.opacity = '';
        if (idleLayer) idleLayer.style.width = '';
        if (toastLayer) toastLayer.style.width = '';
        clearIslandTeardropPaths();
      }
    };

    islandTeardropRaf = requestAnimationFrame(renderPhysicsStep);
  };

  if (startDelayMs > 0) {
    /* قفل آیلند در مرکز و مخفی نگه داشتن کپسول دوم تا پایان جمع شدن آیلند باز */
    stage.classList.add('is-teardrop-pending');
    islandTeardropTimer = setTimeout(launchPhysicsLoop, startDelayMs);
  } else {
    launchPhysicsLoop();
  }
}

function triggerIslandContentBlurPulse(layerEl) {
  if (
    !layerEl ||
    !hasInitializedApp ||
    state.islandContentBlur === false ||
    state.activeGpuTier === 'performance'
  ) {
    return;
  }
  if (islandContentMorphTimer) {
    clearTimeout(islandContentMorphTimer);
    islandContentMorphTimer = null;
  }
  layerEl.classList.remove('is-content-morphing');
  void layerEl.offsetWidth;
  layerEl.classList.add('is-content-morphing');
  const scaledMs = Math.max(180, Math.round(280 * getMotionScaleFactor()));
  islandContentMorphTimer = setTimeout(() => {
    islandContentMorphTimer = null;
    layerEl.classList.remove('is-content-morphing');
  }, scaledMs);
}

/* ==================== همگام‌سازی جزیره ماهواره‌ای دایره‌ای و حلقه پیشرفت SVG ==================== */
function syncDynamicIslandSatellite(dailyProgressRatio = null) {
  const stage = getIslandStageEl();
  const shell = document.getElementById('dynamic-island');
  const idleLayer = document.getElementById('island-idle-layer');
  const satellite = document.getElementById('island-satellite');
  const satClock = document.getElementById('island-satellite-clock');
  const satWave = document.getElementById('island-satellite-wave');
  const satRingFill = document.getElementById('island-satellite-ring-fill');
  if (!stage || !satellite) return;

  const hasLiveActivity = islandDemoForceHide
    ? false
    : Boolean(state.focusRunning || state.ambientMode !== 'off' || islandDemoActive);
  const isExpanded = state.islandMode === 'expanded';
  const isToast = state.islandMode === 'toast';
  const isHiddenForSheet = Boolean(shell?.classList.contains('is-hidden-for-sheet'));

  const totalSec = Math.max(1, (state.focusDurationMinutes || 25) * 60);
  const remSec = Math.max(
    0,
    Math.min(totalSec, Number.isFinite(state.focusSeconds) ? state.focusSeconds : totalSec)
  );
  const focusElapsedRatio = Math.max(0, Math.min(1, 1 - remSec / totalSec));
  const clockText = `${String(Math.floor(remSec / 60)).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`;

  if (satClock) {
    if (state.focusRunning) {
      satClock.textContent = clockText;
    } else if (state.ambientMode !== 'off') {
      const ambientShort = { rain: 'باران', brown: 'عمیق', nature: 'طبیعت' };
      satClock.textContent = ambientShort[state.ambientMode] || 'صدا';
    } else {
      satClock.textContent = clockText;
    }
  }

  if (satWave) {
    satWave.classList.toggle('opacity-45', !state.focusRunning && !islandDemoActive && state.ambientMode !== 'off');
  }

  if (satRingFill) {
    const ringCircumference = 125.66;
    let ringRatio = 0;
    if (state.focusRunning) {
      ringRatio = Math.max(0.04, focusElapsedRatio);
    } else if (islandDemoActive) {
      ringRatio = 0.68;
    } else if (state.ambientMode !== 'off') {
      let dayRatio = dailyProgressRatio;
      if (typeof dayRatio !== 'number' || !Number.isFinite(dayRatio)) {
        const todayTasks = getTasksForDayView('today');
        const todayDone = todayTasks.filter((t) => t.completed).length;
        dayRatio = todayTasks.length > 0 ? todayDone / todayTasks.length : 0;
      }
      ringRatio = Math.max(0.14, Math.min(1, dayRatio));
    }
    const dashOffset = ringCircumference * (1 - Math.max(0, Math.min(1, ringRatio)));
    satRingFill.style.strokeDashoffset = dashOffset.toFixed(2);
  }

  const showSatellite = hasLiveActivity && !isExpanded && !isHiddenForSheet;
  const satelliteToggled = showSatellite !== islandLastSatelliteVisible;

  /* همگام‌سازی فوری کلاس is-live برای جلوگیری از اختلاف عرض بین حالت صدای محیطی و تایمر */
  if (shell) {
    shell.classList.toggle('is-live', state.islandMode === 'idle' && hasLiveActivity);
  }
  if (idleLayer) {
    idleLayer.classList.toggle('is-wide-idle', hasLiveActivity);
  }

  stage.classList.toggle('is-island-expanded', isExpanded);
  stage.classList.toggle('is-sheet-hidden', isHiddenForSheet);
  stage.classList.toggle('has-satellite', hasLiveActivity);
  stage.classList.toggle('is-satellite-visible', showSatellite);
  stage.classList.toggle('is-toast-split', showSatellite && isToast);
  satellite.setAttribute('aria-hidden', showSatellite ? 'false' : 'true');
  satellite.tabIndex = showSatellite ? 0 : -1;

  if (satelliteToggled && hasInitializedApp && !isExpanded && !isHiddenForSheet) {
    const justCollapsed = performance.now() - islandCollapsedFromExpandedAt < 220;
    if (state.islandSeparation === 'teardrop' && state.activeGpuTier !== 'performance') {
      playIslandTeardropAnimation(showSatellite, showSatellite && justCollapsed ? 155 : 0);
      if (showSatellite) {
        triggerIslandMorphHaptic(5);
      }
    } else {
      triggerIslandMorphHaptic(showSatellite ? [6, 26, 9] : 7);
    }
  } else if (isExpanded || isHiddenForSheet) {
    stopIslandTeardropAnimation();
  }

  islandLastSatelliteVisible = showSatellite;
}

function renderToastPayloadIntoDom(toastData) {
  if (!toastData) return;
  const iconEl = document.getElementById('island-toast-icon');
  const textEl = document.getElementById('island-toast-text');
  const actionBtn = document.getElementById('island-undo-btn');

  const expIconEl = document.getElementById('island-expanded-toast-icon');
  const expTextEl = document.getElementById('island-expanded-toast-text');
  const expActionBtn = document.getElementById('island-expanded-undo-btn');

  if (iconEl) {
    iconEl.classList.add('inline-flex', 'items-center', 'justify-center');
    iconEl.innerHTML = renderToastIconHtml(toastData.icon, 'w-4 h-4');
  }
  if (textEl) textEl.textContent = toastData.text || '';
  if (actionBtn) {
    actionBtn.textContent = toastData.actionLabel || 'بازگردانی';
    actionBtn.classList.toggle('hidden', !toastData.hasAction);
  }

  if (expIconEl) {
    expIconEl.classList.add('inline-flex', 'items-center', 'justify-center');
    expIconEl.innerHTML = renderToastIconHtml(toastData.icon, 'w-4 h-4');
  }
  if (expTextEl) expTextEl.textContent = toastData.text || '';
  if (expActionBtn) {
    expActionBtn.textContent = toastData.actionLabel || 'بازگردانی';
    expActionBtn.classList.toggle('hidden', !toastData.hasAction);
  }

  syncDynamicIslandSatellite();
}

function setExpandedToastBannerVisible(visible) {
  const banner = document.getElementById('island-expanded-toast-banner');
  if (!banner) return;
  const isVisible = Boolean(visible);
  banner.classList.toggle('is-visible', isVisible);
  banner.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
  try {
    banner.inert = !isVisible;
  } catch (e) {}
}

function clearActiveIslandToastState() {
  if (state.toastTimeout) {
    clearTimeout(state.toastTimeout);
    state.toastTimeout = null;
  }
  state.activeIslandToast = null;
  state.toastActionCallback = null;
  syncDynamicIslandSatellite();
  setExpandedToastBannerVisible(false);
}

function expireIslandToast() {
  state.toastTimeout = null;
  state.activeIslandToast = null;
  state.toastActionCallback = null;
  syncDynamicIslandSatellite();
  setExpandedToastBannerVisible(false);

  if (state.islandMode === 'toast') {
    applyIslandVisualState('idle');
  }
}

function executeIslandToastAction() {
  const cb = state.activeIslandToast?.onAction || state.toastActionCallback;
  const wasToastMode = state.islandMode === 'toast';
  clearActiveIslandToastState();
  if (typeof cb === 'function') {
    cb();
  }
  if (wasToastMode) {
    applyIslandVisualState('idle');
  }
}

function applyIslandVisualState(mode) {
  const prevMode = islandLastVisualMode;
  state.islandMode = mode;
  islandLastVisualMode = mode;

  const shell = document.getElementById('dynamic-island');
  const idleLayer = document.getElementById('island-idle-layer');
  const toastLayer = document.getElementById('island-toast-layer');
  const expandedLayer = document.getElementById('island-expanded-layer');
  if (!shell || !idleLayer || !toastLayer || !expandedLayer) return;

  const isIdle = mode === 'idle';
  const isToast = mode === 'toast';
  const isExpanded = mode === 'expanded';
  const hasLiveActivity = islandDemoForceHide
    ? false
    : Boolean(state.focusRunning || state.ambientMode !== 'off' || islandDemoActive);

  shell.classList.toggle('is-toast', isToast);
  shell.classList.toggle('is-expanded', isExpanded);
  shell.classList.toggle('is-live', isIdle && hasLiveActivity);
  idleLayer.classList.toggle('is-wide-idle', hasLiveActivity);

  idleLayer.classList.toggle('is-hidden', !isIdle);
  toastLayer.classList.toggle('is-hidden', !isToast);
  expandedLayer.classList.toggle('is-hidden', !isExpanded);

  idleLayer.setAttribute('aria-hidden', isIdle ? 'false' : 'true');
  idleLayer.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  toastLayer.setAttribute('aria-hidden', isToast ? 'false' : 'true');
  expandedLayer.setAttribute('aria-hidden', isExpanded ? 'false' : 'true');

  try {
    idleLayer.inert = !isIdle;
    toastLayer.inert = !isToast;
    expandedLayer.inert = !isExpanded;
  } catch (e) {}

  if (mode !== prevMode && hasInitializedApp) {
    if (isExpanded) {
      stopIslandTeardropAnimation();
      triggerIslandMorphHaptic(10);
    } else if (prevMode === 'expanded') {
      islandCollapsedFromExpandedAt = performance.now();
      triggerIslandMorphHaptic(7);
    } else if (isToast) {
      triggerIslandMorphHaptic(6);
    }
  }

  syncDynamicIslandSatellite();
  syncDynamicIslandExpandedHeight();

  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
}

function renderAvatarInto(containerEl) {
  if (!containerEl) return;
  const photoUrl = (state.profile && state.profile.photoDataUrl) || '';
  const avatarText = (state.profile && state.profile.avatar) || '';
  const nextSig = photoUrl
    ? `img:${photoUrl.length}:${photoUrl.slice(-24)}`
    : avatarText && avatarText !== '🧑‍💻'
    ? `txt:${avatarText}`
    : 'icon:user';
  if (containerEl.dataset.avatarSig === nextSig) return;
  containerEl.dataset.avatarSig = nextSig;

  if (photoUrl) {
    containerEl.innerHTML = `<img src="${photoUrl}" alt="پروفایل" class="w-full h-full object-cover" />`;
  } else if (avatarText && avatarText !== '🧑‍💻') {
    containerEl.textContent = avatarText;
  } else {
    containerEl.innerHTML = renderSfIconHtml('user', 'w-5 h-5');
  }
}

function syncDesktopRailUI() {
  const railIndicator = document.getElementById('rail-nav-indicator');
  if (!railIndicator) return;
  const tabOrder = ['tasks', 'focus', 'stats', 'settings'];
  const idx = Math.max(0, tabOrder.indexOf(state.activeTab));
  railIndicator.style.transform = `translate3d(0, ${idx * 52}px, 0)`;
}

function openDesktopInspector(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  state.inspectedTaskId = taskId;
  const inspector = document.getElementById('desktop-task-inspector');
  const overview = document.getElementById('desktop-overview-stack');
  if (inspector) {
    inspector.classList.remove('hidden');
    inspector.classList.add('flex');
  }
  if (overview) {
    overview.classList.add('hidden');
  }
  renderDesktopInspector();
  renderTasks();
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
}

function closeDesktopInspector() {
  state.inspectedTaskId = null;
  const inspector = document.getElementById('desktop-task-inspector');
  const overview = document.getElementById('desktop-overview-stack');
  if (inspector) {
    inspector.classList.add('hidden');
    inspector.classList.remove('flex');
  }
  if (overview) {
    overview.classList.remove('hidden');
  }
  renderTasks();
  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
}

function syncDynamicIslandExpandedHeight() {
  const stage = getIslandStageEl();
  const shell = document.getElementById('dynamic-island');
  const expandedLayer = document.getElementById('island-expanded-layer');
  if (!shell || !expandedLayer) return;

  const vw = Math.max(320, window.innerWidth || (stage && stage.clientWidth) || 390);
  const measured = Math.max(168, Math.ceil(expandedLayer.scrollHeight || expandedLayer.offsetHeight || 168));
  const shellWidth = shell.offsetWidth || Math.min(vw * 0.92, 344);
  const layoutSig = `${vw}|${measured}|${shellWidth}`;
  if (layoutSig === lastIslandLayoutSig) return;
  lastIslandLayoutSig = layoutSig;
  const satW = 44;
  const satGap = 12;

  // باگ ۱۸ + هم‌ترازی ۱:۱ حالت دوتایی: محاسبه پیکسلی دقیق همه Insetها بدون ترکیب درصد و px در CSS
  const targetIdleWidth = Math.min(shellWidth, 226);
  const targetLiveWidth = Math.min(shellWidth, 252);
  const rawSplitIdleW = Math.min(Math.max(178, Math.min(vw * 0.54, 218)), vw * 0.94 - satW - satGap);
  const rawSplitToastW = Math.min(Math.max(228, Math.min(vw * 0.68, 276)), vw * 0.94 - satW - satGap);

  const closedInsetX = Math.max(0, Math.round((shellWidth - targetIdleWidth) / 2));
  const liveInsetX = Math.max(0, Math.round((shellWidth - targetLiveWidth) / 2));
  const splitInsetX = Math.max(0, Math.round((shellWidth - Math.min(shellWidth, rawSplitIdleW)) / 2));
  const splitToastInsetX = Math.max(0, Math.round((shellWidth - Math.min(shellWidth, rawSplitToastW)) / 2));
  const splitIdlePixelW = Math.max(120, shellWidth - splitInsetX * 2);
  const splitToastPixelW = Math.max(120, shellWidth - splitToastInsetX * 2);
  const closedInsetB = Math.max(0, measured - 44);
  const toastInsetB = Math.max(0, measured - 48);

  if (stage) {
    stage.style.setProperty('--split-idle-w', `${splitIdlePixelW}px`);
    stage.style.setProperty('--split-toast-w', `${splitToastPixelW}px`);
  }
  shell.style.setProperty('--island-expanded-h', `${measured}px`);
  shell.style.setProperty('--island-closed-inset-x', `${closedInsetX}px`);
  shell.style.setProperty('--island-live-inset-x', `${liveInsetX}px`);
  shell.style.setProperty('--island-split-inset-x', `${splitInsetX}px`);
  shell.style.setProperty('--island-split-toast-inset-x', `${splitToastInsetX}px`);
  shell.style.setProperty('--island-closed-inset-b', `${closedInsetB}px`);
  shell.style.setProperty('--island-toast-inset-b', `${toastInsetB}px`);
}

/* ==================== کنترلر منوی سه‌نقطه (⋮) مورف‌شونده تلگرامی (Shared-Container Morph) ==================== */
function isHomeMoreMenuOpen() {
  const morphShell = document.getElementById('home-more-morph-shell');
  return Boolean(morphShell && morphShell.dataset.menuOpen === 'true');
}

function syncHomeMoreMenuHeight() {
  const morphShell = document.getElementById('home-more-morph-shell');
  const panel = document.getElementById('home-more-menu-panel');
  if (!morphShell || !panel) return;
  const measured = Math.max(240, Math.ceil(panel.scrollHeight || 316));
  morphShell.style.setProperty('--more-menu-h', `${measured}px`);
}

function openHomeMoreMenu() {
  const wrap = document.getElementById('home-more-menu-wrap');
  const morphShell = document.getElementById('home-more-morph-shell');
  const triggerBtn = document.getElementById('home-more-trigger-btn');
  const panel = document.getElementById('home-more-menu-panel');
  if (!wrap || !morphShell || !panel) return;

  if (homeMoreMenuCloseTimer) {
    clearTimeout(homeMoreMenuCloseTimer);
    homeMoreMenuCloseTimer = null;
  }

  if (state.islandMode === 'expanded') {
    setIslandMode('idle', { skipMorph: true });
  }

  syncHomeMoreMenuHeight();
  wrap.classList.add('is-menu-open');
  GlassMorphEngine.syncPopover(morphShell, true);
  morphShell.dataset.menuOpen = 'true';
  triggerBtn?.setAttribute('aria-expanded', 'true');
  panel.setAttribute('aria-hidden', 'false');
  try {
    panel.inert = false;
  } catch (e) {}

  playTactileSound('pop');
  triggerHaptic(7);

  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
}

function closeHomeMoreMenu(silent = false) {
  const wrap = document.getElementById('home-more-menu-wrap');
  const morphShell = document.getElementById('home-more-morph-shell');
  const triggerBtn = document.getElementById('home-more-trigger-btn');
  const panel = document.getElementById('home-more-menu-panel');
  if (!wrap || !morphShell || !panel) return;

  const wasOpen = morphShell.dataset.menuOpen === 'true';
  GlassMorphEngine.syncPopover(morphShell, false);
  morphShell.dataset.menuOpen = 'false';
  triggerBtn?.setAttribute('aria-expanded', 'false');
  panel.setAttribute('aria-hidden', 'true');
  try {
    panel.inert = true;
  } catch (e) {}

  if (homeMoreMenuCloseTimer) {
    clearTimeout(homeMoreMenuCloseTimer);
    homeMoreMenuCloseTimer = null;
  }

  if (wasOpen) {
    homeMoreMenuCloseTimer = setTimeout(() => {
      homeMoreMenuCloseTimer = null;
      if (morphShell.dataset.menuOpen !== 'true') {
        wrap.classList.remove('is-menu-open');
      }
    }, 320);

    if (!silent) {
      playTactileSound('pop');
      triggerHaptic(5);
    }

    if (typeof syncBackLayerCallback === 'function') {
      syncBackLayerCallback();
    }
  } else {
    wrap.classList.remove('is-menu-open');
  }
}

function toggleHomeMoreMenu() {
  if (isHomeMoreMenuOpen()) {
    closeHomeMoreMenu(false);
  } else {
    openHomeMoreMenu();
  }
}

function setIslandMode(mode, options = {}) {
  const shell = document.getElementById('dynamic-island');
  if (!shell) return;

  if (mode === 'expanded') {
    if (isHomeMoreMenuOpen()) {
      closeHomeMoreMenu(true);
    }
    syncDynamicIslandExpandedHeight();
    if (state.activeIslandToast) {
      renderToastPayloadIntoDom(state.activeIslandToast);
      setExpandedToastBannerVisible(true);
    } else {
      setExpandedToastBannerVisible(false);
    }
    applyIslandVisualState('expanded');
    if (!options.skipMorph) {
      clearIslandAnimationClasses(shell);
    }
    return;
  }

  setExpandedToastBannerVisible(false);
  if (mode === 'idle' && state.activeIslandToast && (state.activeIslandToast.hasAction || state.focusRunning)) {
    renderToastPayloadIntoDom(state.activeIslandToast);
    applyIslandVisualState('toast');
    return;
  }

  applyIslandVisualState(mode === 'toast' ? 'toast' : 'idle');
}

function triggerIslandToast(icon, text, options = {}) {
  const duration = Number(options.duration) || 2400;
  const actionLabel = options.actionLabel || 'بازگردانی';
  const onAction = typeof options.onAction === 'function' ? options.onAction : null;
  const hasAction = Boolean(onAction);
  // باگ ۱۱: ثبت صریح پرچم اعلان بروزرسانی تا لمس اعلان‌های عادی باعث اجرای آپدیت نشود
  const isUpdateToast = Boolean(options.isUpdateToast);

  const toastData = { icon, text, actionLabel, hasAction, onAction, isUpdateToast };
  state.activeIslandToast = toastData;
  state.toastActionCallback = onAction;
  renderToastPayloadIntoDom(toastData);

  if (state.toastTimeout) {
    clearTimeout(state.toastTimeout);
    state.toastTimeout = null;
  }
  state.toastTimeout = setTimeout(expireIslandToast, duration);

  const shell = document.getElementById('dynamic-island');
  if (state.islandMode === 'expanded') {
    setExpandedToastBannerVisible(true);
    syncDynamicIslandExpandedHeight();
    return;
  }

  const wasAlreadyToast = state.islandMode === 'toast';
  applyIslandVisualState('toast');
  if (wasAlreadyToast) {
    triggerIslandContentBlurPulse(document.getElementById('island-toast-layer'));
    triggerIslandMorphHaptic(5);
  }
  if (shell) {
    shell.classList.remove('is-popping');
    void shell.offsetWidth;
    shell.classList.add('is-popping');
  }
}

function updateDynamicIslandSmartState(completedCount, totalCount, pct) {
  const shell = document.getElementById('dynamic-island');
  const idleLabel = document.getElementById('island-idle-label');
  const idleMetric = document.getElementById('island-idle-metric');
  const idleSubbadge = document.getElementById('island-idle-subbadge');
  const statusDot = document.getElementById('island-status-dot');
  const ringCircle = document.getElementById('island-dot-ring-circle');
  const hairlineFill = document.getElementById('island-progress-hairline-fill');
  const smartBadge = document.getElementById('island-smart-badge');
  const focusTitle = document.getElementById('island-focus-title');
  const smartStepText = document.getElementById('island-smart-step-text');
  const expandedDot = document.getElementById('island-expanded-dot');
  const quickCompleteBtn = document.getElementById('island-quick-complete-btn');

  // باگ ۴: جستجوی تسک متمرکز در کل کارها (از جمله دیروز و فردا) به‌جای محدود کردن به امروز
  const focusedTask = getFocusedTaskForDisplay();
  if (focusedTask && state.focusedTaskId !== focusedTask.id) {
    state.focusedTaskId = focusedTask.id;
  } else if (!focusedTask && state.focusedTaskId !== null) {
    state.focusedTaskId = null;
  }

  const totalSec = Math.max(1, (state.focusDurationMinutes || 25) * 60);
  const remSec = Math.max(0, Math.min(totalSec, Number.isFinite(state.focusSeconds) ? state.focusSeconds : totalSec));
  const focusElapsedRatio = Math.max(0, Math.min(1, 1 - remSec / totalSec));

  const isLive = islandDemoForceHide ? false : Boolean(state.focusRunning || state.ambientMode !== 'off' || islandDemoActive);
  const idleLayerEl = document.getElementById('island-idle-layer');
  if (shell) {
    shell.classList.toggle('is-live', state.islandMode === 'idle' && isLive);
  }
  if (idleLayerEl) {
    idleLayerEl.classList.toggle('is-wide-idle', isLive);
  }

  if (statusDot) {
    statusDot.classList.toggle('island-dot-live', state.focusRunning);
  }
  if (expandedDot) {
    expandedDot.classList.toggle('island-dot-live', state.focusRunning);
  }

  syncDynamicIslandSatellite(pct / 100);

  if (idleLabel) {
    if (focusedTask) {
      idleLabel.textContent = focusedTask.title;
    } else if (totalCount > 0 && completedCount === totalCount) {
      idleLabel.textContent = 'همه کارها انجام شد';
    } else {
      idleLabel.textContent = 'آماده تمرکز';
    }
  }

  if (idleSubbadge) {
    const subs = focusedTask && Array.isArray(focusedTask.subtasks) ? focusedTask.subtasks : [];
    if (state.pendingUpdateWorker && !state.isApplyingUpdate) {
      idleSubbadge.innerHTML = `<span class="inline-flex items-center gap-0.5">${renderSfIconHtml('sparkles', 'w-2.5 h-2.5', 'text-[#7fd5d8]')}<span>آپدیت</span></span>`;
      idleSubbadge.classList.remove('hidden');
    } else if (!state.focusRunning && subs.length > 0) {
      const doneSubs = subs.filter((s) => s.completed).length;
      idleSubbadge.textContent = `${toPersianDigits(doneSubs)}/${toPersianDigits(subs.length)}`;
      idleSubbadge.classList.remove('hidden');
    } else {
      idleSubbadge.classList.add('hidden');
    }
  }

  if (idleMetric) {
    idleMetric.textContent = `${toPersianDigits(pct)}٪`;
  }

  const ringRatio = state.focusRunning ? focusElapsedRatio : pct / 100;
  if (ringCircle) {
    const circumference = 43.98;
    ringCircle.style.strokeDashoffset = (circumference * (1 - Math.max(0, Math.min(1, ringRatio)))).toFixed(2);
  }

  if (hairlineFill) {
    hairlineFill.style.transform = `scaleX(${Math.max(0, Math.min(1, ringRatio)).toFixed(4)})`;
  }

  if (smartBadge) {
    if (state.focusRunning) {
      smartBadge.textContent = 'در حال تمرکز عمیق';
    } else if (focusedTask?.urgent) {
      smartBadge.innerHTML = `<span class="inline-flex items-center gap-1">${renderSfIconHtml('flame', 'w-3 h-3', 'sf-accent-amber')}<span>اولویت فوری</span></span>`;
    } else if (focusedTask) {
      smartBadge.textContent = getFolderDisplay(focusedTask.category);
    } else {
      smartBadge.textContent = 'جلسه تمرکز عمیق';
    }
  }

  if (focusTitle) {
    focusTitle.textContent = focusedTask ? focusedTask.title : 'یک تسک را برای تمرکز انتخاب کن';
  }

  if (smartStepText) {
    if (!focusedTask) {
      smartStepText.textContent = 'یک کار اضافه کن یا از لیست انتخاب کن';
    } else {
      const subs = Array.isArray(focusedTask.subtasks) ? focusedTask.subtasks : [];
      const nextSub = subs.find((s) => !s.completed);
      if (nextSub) {
        smartStepText.textContent = `مرحله بعدی: ${nextSub.title}`;
      } else if (focusedTask.description) {
        smartStepText.textContent = focusedTask.description;
      } else if (focusedTask.completed) {
        smartStepText.textContent = 'این کار تکمیل شده است ✓';
      } else {
        smartStepText.textContent = 'آماده برای شروع تمرکز';
      }
    }
  }

  if (quickCompleteBtn) {
    const hasActiveFocused = Boolean(focusedTask && !focusedTask.completed);
    quickCompleteBtn.disabled = !hasActiveFocused;
    quickCompleteBtn.classList.toggle('opacity-45', !hasActiveFocused);
    quickCompleteBtn.classList.add('inline-flex', 'items-center', 'justify-center', 'gap-1');
    const hasPendingSub =
      hasActiveFocused &&
      Array.isArray(focusedTask.subtasks) &&
      focusedTask.subtasks.some((s) => !s.completed);
    quickCompleteBtn.innerHTML = `${renderSfIconHtml('check', 'w-3 h-3')}<span>${hasPendingSub ? 'مرحله' : 'تکمیل'}</span>`;
  }

  syncDynamicIslandExpandedHeight();
}

function updateFocusUI() {
  const totalSec = Math.max(1, (state.focusDurationMinutes || 25) * 60);
  const remSec = Math.max(0, Math.min(totalSec, Number.isFinite(state.focusSeconds) ? state.focusSeconds : totalSec));
  const clockText = `${String(Math.floor(remSec / 60)).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`;
  const persianClockText = toPersianDigits(clockText);
  const elapsedRatio = Math.max(0, Math.min(1, 1 - remSec / totalSec));
  const isPausedMidSession = !state.focusRunning && remSec < totalSec && remSec > 0;

  // باگ ۴: همگام‌سازی عنوان تسک متمرکز در تب تمرکز و ویجت دسکتاپ با کل کارها
  const focusedTask = getFocusedTaskForDisplay();
  const taskLabel = focusedTask ? focusedTask.title : 'یک کار را برای تمرکز انتخاب کن';

  const islandTimerEl = document.getElementById('island-timer-display');
  const islandStatePill = document.getElementById('island-timer-state-pill');
  const islandToggleBtn = document.getElementById('island-toggle-timer-btn');
  const islandToggleLabel = document.getElementById('island-toggle-timer-label');
  const islandToggleMorphSvg = document.getElementById('island-toggle-morph-svg');
  if (islandTimerEl) islandTimerEl.textContent = clockText;
  if (islandStatePill) {
    islandStatePill.textContent = state.focusRunning ? 'در حال اجرا' : isPausedMidSession ? 'مکث' : 'آماده';
  }
  if (islandToggleBtn) {
    islandToggleBtn.classList.toggle('is-playing', Boolean(state.focusRunning));
  }
  if (islandToggleMorphSvg) {
    islandToggleMorphSvg.classList.toggle('is-playing', Boolean(state.focusRunning));
  }
  if (islandToggleLabel) {
    islandToggleLabel.textContent = state.focusRunning
      ? 'توقف موقت'
      : isPausedMidSession
      ? 'ادامه تمرکز'
      : 'شروع تمرکز';
  }

  syncDynamicIslandSatellite();

  const sanctuaryCard = document.getElementById('focus-sanctuary-card');
  const focusLiveDot = document.getElementById('focus-live-dot');
  const pageTitleEl = document.getElementById('focus-page-task-title');
  const pageTaskMetaEl = document.getElementById('focus-page-task-meta');
  const pageQuickCompleteBtn = document.getElementById('focus-quick-complete-btn');
  const pageQuickCompleteLabel = document.getElementById('focus-quick-complete-label');
  const pageClockEl = document.getElementById('focus-page-clock');
  const pageStatusEl = document.getElementById('focus-page-status');
  const pageEndEtaEl = document.getElementById('focus-page-end-eta');
  const pageToggleBtn = document.getElementById('focus-page-toggle-btn');
  const pageToggleLabel = document.getElementById('focus-page-toggle-label');
  const pageMorphSvg = document.getElementById('focus-page-morph-svg');
  const ringEl = document.getElementById('focus-ring-circle');

  if (sanctuaryCard) {
    sanctuaryCard.classList.toggle('is-focus-running', Boolean(state.focusRunning));
  }
  if (focusLiveDot) {
    focusLiveDot.classList.toggle('is-running', Boolean(state.focusRunning));
  }
  if (pageTitleEl) {
    pageTitleEl.textContent = taskLabel;
    pageTitleEl.classList.toggle('privacy-blur-text', Boolean(state.privacyBlur && focusedTask));
  }
  if (pageTaskMetaEl) {
    if (!focusedTask) {
      pageTaskMetaEl.textContent = 'از صفحه برنامه یک کار اضافه یا انتخاب کن';
    } else {
      const subs = Array.isArray(focusedTask.subtasks) ? focusedTask.subtasks : [];
      const nextSub = subs.find((s) => !s.completed);
      if (nextSub) {
        pageTaskMetaEl.textContent = `مرحله بعدی: ${nextSub.title}`;
      } else if (focusedTask.completed) {
        pageTaskMetaEl.textContent = 'این کار تکمیل شده است ✓';
      } else {
        pageTaskMetaEl.textContent = `${getFolderDisplay(focusedTask.category)} — همگام با داینامیک آیلند`;
      }
    }
  }
  if (pageQuickCompleteBtn) {
    const hasActiveFocused = Boolean(focusedTask && !focusedTask.completed);
    const hasPendingSub =
      hasActiveFocused &&
      Array.isArray(focusedTask.subtasks) &&
      focusedTask.subtasks.some((s) => !s.completed);
    pageQuickCompleteBtn.disabled = !hasActiveFocused;
    if (pageQuickCompleteLabel) {
      pageQuickCompleteLabel.textContent = hasPendingSub ? 'مرحله' : 'تکمیل';
    }
  }
  if (pageClockEl) pageClockEl.textContent = persianClockText;
  if (pageStatusEl) {
    pageStatusEl.textContent = state.focusRunning ? 'در حال تمرکز' : isPausedMidSession ? 'متوقف شده' : 'آماده شروع';
  }
  if (pageEndEtaEl) {
    if (state.focusRunning && typeof state.focusEndTimestamp === 'number' && state.focusEndTimestamp > Date.now()) {
      const endDate = new Date(state.focusEndTimestamp);
      const endTimeStr = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
      pageEndEtaEl.textContent = `پایان حدود ${toPersianDigits(endTimeStr)}`;
      pageEndEtaEl.classList.add('is-visible');
    } else {
      pageEndEtaEl.classList.remove('is-visible');
    }
  }
  if (pageToggleBtn) {
    pageToggleBtn.classList.toggle('is-playing', Boolean(state.focusRunning));
  }
  if (pageMorphSvg) {
    pageMorphSvg.classList.toggle('is-playing', Boolean(state.focusRunning));
  }
  const pageToggleText = state.focusRunning
    ? 'توقف تمرکز'
    : isPausedMidSession
    ? 'ادامه تمرکز'
    : 'شروع تمرکز';
  if (pageToggleLabel) {
    pageToggleLabel.textContent = pageToggleText;
  } else if (pageToggleBtn) {
    pageToggleBtn.textContent = pageToggleText;
  }
  if (ringEl) {
    ringEl.style.strokeDashoffset = (326.72 * elapsedRatio).toFixed(2);
  }
  const dialTipGroup = document.getElementById('focus-dial-tip-group');
  if (dialTipGroup) {
    const remainingRatio = Math.max(0, Math.min(1, remSec / totalSec));
    const tipAngleDeg = remainingRatio * 360;
    dialTipGroup.style.transform = `rotate(${tipAngleDeg.toFixed(2)}deg)`;
  }

  const todayFocusRec = (state.focusHistory && state.focusHistory[getTodayKey()]) || { sessions: 0, minutes: 0 };
  const todaySessionsEl = document.getElementById('focus-today-sessions-count');
  const todayMinsEl = document.getElementById('focus-today-minutes-count');
  if (todaySessionsEl) {
    todaySessionsEl.textContent = `${toPersianDigits(Number(todayFocusRec.sessions) || 0)} جلسه`;
  }
  if (todayMinsEl) {
    todayMinsEl.textContent = `${toPersianDigits(Number(todayFocusRec.minutes) || 0)} دقیقه`;
  }

  const deskTitleEl = document.getElementById('desktop-focus-task-title');
  const deskClockEl = document.getElementById('desktop-focus-clock');
  const deskToggleBtn = document.getElementById('desktop-focus-toggle-btn');
  if (deskTitleEl) deskTitleEl.textContent = taskLabel;
  if (deskClockEl) deskClockEl.textContent = persianClockText;
  if (deskToggleBtn) {
    deskToggleBtn.textContent = state.focusRunning ? 'توقف' : isPausedMidSession ? 'ادامه' : 'شروع تمرکز';
  }

  document.querySelectorAll('.focus-min-chip').forEach((chip) => {
    const isActive = Number(chip.dataset.focusMin) === state.focusDurationMinutes;
    const sizeType = chip.dataset.chipSize;
    if (sizeType === 'island' || sizeType === 'page') {
      chip.classList.toggle('is-active', isActive);
      chip.classList.toggle('text-[#0b1617]', isActive);
      chip.classList.toggle('text-slate-300', !isActive);
    } else {
      chip.classList.toggle('bg-[#7fd5d8]', isActive);
      chip.classList.toggle('text-[#0b1617]', isActive);
      chip.classList.toggle('bg-white/10', !isActive);
      chip.classList.toggle('text-slate-300', !isActive);
    }
  });

  const minsList = [15, 25, 45, 60];
  const pillIdx = minsList.indexOf(state.focusDurationMinutes);
  const pillInd = document.getElementById('island-timer-indicator');
  if (pillInd && pillIdx >= 0 && !pillInd.classList.contains('is-scrubbing')) {
    pillInd.style.transform = `translate3d(${pillIdx * 100}%, 0, 0)`;
  }
  const pageDurInd = document.getElementById('focus-duration-indicator');
  if (pageDurInd && pillIdx >= 0 && !pageDurInd.classList.contains('is-scrubbing')) {
    pageDurInd.style.transform = `translate3d(${-pillIdx * 100}%, 0, 0)`;
  }

  updateHeaderAndProgress();
}

const transientMotionTimers = new WeakMap();

/* اجرای ایمن و بدون Reflow انیمیشن‌های کوتاه کامپوزیتور (rAF-gated class pulse) */
function triggerTransientMotionClass(el, className, durationMs = 280) {
  if (!el || !className || isReducedMotionActive()) return;
  const prevTimer = transientMotionTimers.get(el);
  if (prevTimer) {
    clearTimeout(prevTimer);
    transientMotionTimers.delete(el);
  }
  el.classList.remove(className);
  requestAnimationFrame(() => {
    if (!el.isConnected) return;
    el.classList.add(className);
    const tid = setTimeout(() => {
      if (transientMotionTimers.get(el) === tid) {
        transientMotionTimers.delete(el);
      }
      el.classList.remove(className);
    }, Math.max(120, Math.round(durationMs * getMotionScaleFactor())));
    transientMotionTimers.set(el, tid);
  });
}

function setFocusDuration(minutes, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const minsList = [15, 25, 45, 60];
  const oldIdx = minsList.indexOf(state.focusDurationMinutes);
  const newIdx = minsList.indexOf(minutes);
  const changed = oldIdx !== newIdx;

  if (state.focusRunning) {
    pauseFocusTimer(true);
  }
  cancelFocusEndNotification();
  state.focusDurationMinutes = minutes;
  state.focusSeconds = minutes * 60;
  state.focusRemainingMs = minutes * 60 * 1000;
  state.focusEndTimestamp = null;
  state.focusLastRenderedSecond = state.focusSeconds;

  const indicator = document.getElementById('island-timer-indicator');
  if (indicator && !fromScrub && newIdx >= 0) {
    indicator.style.transform = `translate3d(${newIdx * 100}%, 0, 0)`;
    if (oldIdx >= 0 && changed) {
      triggerBlobStretch(document.getElementById('island-timer-indicator-blob'), Math.abs(newIdx - oldIdx));
    }
  }
  const pageDurIndicator = document.getElementById('focus-duration-indicator');
  if (pageDurIndicator && !fromScrub && newIdx >= 0) {
    pageDurIndicator.style.transform = `translate3d(${-newIdx * 100}%, 0, 0)`;
    if (oldIdx >= 0 && changed) {
      triggerBlobStretch(document.getElementById('focus-duration-blob'), Math.abs(newIdx - oldIdx));
    }
  }

  saveState();
  updateFocusUI();
  if (changed && !fromScrub && state.activeTab === 'focus') {
    triggerTransientMotionClass(document.getElementById('focus-page-clock'), 'is-duration-changed', 250);
  }
  if (state.activeTab === 'settings') renderSecondaryTabViews();
}

function recordCompletedFocusSession(minutesCompleted, dayKeyOverride = null) {
  const targetDay = dayKeyOverride || getTodayKey();
  if (!state.focusHistory || typeof state.focusHistory !== 'object') {
    state.focusHistory = {};
  }
  const prev = state.focusHistory[targetDay] || { sessions: 0, minutes: 0 };
  state.focusHistory[targetDay] = {
    sessions: (Number(prev.sessions) || 0) + 1,
    minutes: (Number(prev.minutes) || 0) + Math.max(1, Number(minutesCompleted) || 25),
  };
}

function syncFocusTimerTick(forceRender = false) {
  if (!state.focusRunning || typeof state.focusEndTimestamp !== 'number') return;
  const remMs = Math.max(0, state.focusEndTimestamp - Date.now());
  state.focusRemainingMs = remMs;
  const nextSec = Math.ceil(remMs / 1000);
  state.focusSeconds = nextSec;

  if (remMs <= 0) {
    if (state.focusIntervalId) {
      clearInterval(state.focusIntervalId);
      state.focusIntervalId = null;
    }
    cancelFocusEndNotification();
    const finishedMins = state.focusDurationMinutes || 25;
    recordCompletedFocusSession(finishedMins, getDayKeyFromDate(new Date(state.focusEndTimestamp)));
    state.focusRunning = false;
    state.focusEndTimestamp = null;
    state.focusRemainingMs = finishedMins * 60 * 1000;
    state.focusSeconds = finishedMins * 60;
    state.focusLastRenderedSecond = state.focusSeconds;
    saveState();
    updateFocusUI();
    if (state.activeTab === 'stats') renderSecondaryTabViews();
    playTactileSound('complete');
    triggerHaptic(25);
    spawnCelebrationSparkles();
    triggerIslandToast('✅', `جلسه ${toPersianDigits(finishedMins)} دقیقه‌ای تمرکز پایان یافت`);
    return;
  }

  if (forceRender) {
    state.focusLastRenderedSecond = nextSec;
    updateFocusUI();
  } else if (nextSec !== state.focusLastRenderedSecond) {
    state.focusLastRenderedSecond = nextSec;
    updateFocusClockTickOnly();
  }
}

/* به‌روزرسانی فوق‌سبک تیک ثانیه‌ای تایمر (صفر Reflow، صفر بازرندر آواتار و صفر اسکن لیست کارها برای ۱۲۰ هرتز واقعی) */
function updateFocusClockTickOnly() {
  const totalSec = Math.max(1, (state.focusDurationMinutes || 25) * 60);
  const remSec = Math.max(0, Math.min(totalSec, Number.isFinite(state.focusSeconds) ? state.focusSeconds : totalSec));
  const remainingRatio = Math.max(0, Math.min(1, remSec / totalSec));
  const elapsedRatio = 1 - remainingRatio;
  const clockText = `${String(Math.floor(remSec / 60)).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`;
  const persianClockText = toPersianDigits(clockText);

  const satClock = document.getElementById('island-satellite-clock');
  if (satClock) satClock.textContent = clockText;

  const satRingFill = document.getElementById('island-satellite-ring-fill');
  if (satRingFill) {
    const ringRatio = Math.max(0.04, elapsedRatio);
    satRingFill.style.strokeDashoffset = (125.66 * (1 - ringRatio)).toFixed(2);
  }

  const ringCircle = document.getElementById('island-dot-ring-circle');
  if (ringCircle) {
    ringCircle.style.strokeDashoffset = (43.98 * (1 - elapsedRatio)).toFixed(2);
  }

  const hairlineFill = document.getElementById('island-progress-hairline-fill');
  if (hairlineFill) {
    hairlineFill.style.transform = `scaleX(${elapsedRatio.toFixed(4)})`;
  }

  if (state.islandMode === 'expanded') {
    const islandTimerEl = document.getElementById('island-timer-display');
    if (islandTimerEl) islandTimerEl.textContent = clockText;
  }

  if (state.activeTab === 'focus') {
    const pageClockEl = document.getElementById('focus-page-clock');
    if (pageClockEl) pageClockEl.textContent = persianClockText;
    const ringEl = document.getElementById('focus-ring-circle');
    if (ringEl) ringEl.style.strokeDashoffset = (326.72 * elapsedRatio).toFixed(2);
    const dialTipGroup = document.getElementById('focus-dial-tip-group');
    if (dialTipGroup) {
      dialTipGroup.style.transform = `rotate(${(remainingRatio * 360).toFixed(2)}deg)`;
    }
  } else if (state.activeTab === 'tasks') {
    const spotlightLabel = document.getElementById('bento-spotlight-start-label');
    if (spotlightLabel) spotlightLabel.textContent = persianClockText;

    const activeDayKey = getDayKeyForView(state.selectedDayView);
    if (activeDayKey === getTodayKey()) {
      const recordedMins = Number(state.focusHistory?.[activeDayKey]?.minutes || 0);
      const liveElapsedMinsExact = Math.max(0, totalSec - remSec) / 60;
      const focusTargetMins = Math.max(25, (state.focusDurationMinutes || 25) * 2);
      const focusRatio = Math.max(0, Math.min(1, (recordedMins + liveElapsedMinsExact) / focusTargetMins));
      const ringFocusEl = document.getElementById('bento-ring-focus');
      if (ringFocusEl) {
        ringFocusEl.style.strokeDashoffset = (150.8 * (1 - focusRatio)).toFixed(2);
      }
      const statFocusEl = document.getElementById('bento-stat-focus');
      if (statFocusEl) {
        const nextFocusLabel = `${toPersianDigits(recordedMins + Math.floor(liveElapsedMinsExact))}د`;
        if (statFocusEl.textContent !== nextFocusLabel) {
          statFocusEl.textContent = nextFocusLabel;
        }
      }
    }
  }

  if (window.innerWidth >= 1024) {
    const deskClockEl = document.getElementById('desktop-focus-clock');
    if (deskClockEl) deskClockEl.textContent = persianClockText;
  }
}

function pauseFocusIntervalLoop() {
  if (state.focusIntervalId) {
    clearInterval(state.focusIntervalId);
    state.focusIntervalId = null;
  }
}

function ensureFocusIntervalLoop() {
  pauseFocusIntervalLoop();
  if (document.hidden) return;
  state.focusIntervalId = setInterval(() => {
    syncFocusTimerTick(false);
  }, 250);
}

function startFocusTimer() {
  if (state.focusRunning) return;
  if (!state.focusedTaskId) {
    const candidate = getSmartFocusCandidate();
    if (candidate) state.focusedTaskId = candidate.id;
  }
  if (!state.focusRemainingMs || state.focusRemainingMs <= 0) {
    state.focusRemainingMs = (state.focusDurationMinutes || 25) * 60 * 1000;
  }
  state.focusEndTimestamp = Date.now() + state.focusRemainingMs;
  state.focusRunning = true;
  state.focusLastRenderedSecond = Math.ceil(state.focusRemainingMs / 1000);
  ensureFocusIntervalLoop();
  scheduleFocusEndNotification();
  saveState();
  updateFocusUI();
  if (state.activeTab === 'focus') {
    triggerTransientMotionClass(document.getElementById('focus-dial-stage'), 'is-dial-engaging', 340);
  }
  playTactileSound('pop');
  triggerHaptic(10);
}

function pauseFocusTimer(silent = false) {
  if (typeof state.focusEndTimestamp === 'number') {
    state.focusRemainingMs = Math.max(0, state.focusEndTimestamp - Date.now());
  }
  state.focusSeconds = Math.ceil((state.focusRemainingMs || 0) / 1000);
  state.focusEndTimestamp = null;
  state.focusRunning = false;
  if (state.focusIntervalId) {
    clearInterval(state.focusIntervalId);
    state.focusIntervalId = null;
  }
  cancelFocusEndNotification();
  saveState();
  updateFocusUI();
  if (!silent) playTactileSound('pop');
}

function resetFocusTimer() {
  pauseFocusTimer(true);
  cancelFocusEndNotification();
  state.focusRemainingMs = (state.focusDurationMinutes || 25) * 60 * 1000;
  state.focusSeconds = (state.focusDurationMinutes || 25) * 60;
  state.focusLastRenderedSecond = state.focusSeconds;
  saveState();
  updateFocusUI();
  if (state.activeTab === 'focus') {
    triggerTransientMotionClass(document.getElementById('focus-page-clock'), 'is-duration-changed', 240);
  }
  playTactileSound('pop');
}

function setFocusedTask(taskId) {
  const found = state.tasks.find((t) => t.id === taskId);
  if (!found) return;
  state.focusedTaskId = taskId;
  if (state.focusRunning) {
    scheduleFocusEndNotification();
  }
  saveState();
  renderTasks();
  updateFocusUI();
  playTactileSound('pop');
  triggerIslandToast('🎯', `تمرکز روی: ${found.title}`);
}

/* ==================== داشبورد بنتو ۳ حلقه HyperOS 4 ==================== */
function updateHomeBentoDashboard(activeViewTasks, doneCount, totalCount) {
  /* ۱) حلقه بیرونی: کارها (Tasks) */
  const tasksRatio = totalCount === 0 ? 0 : Math.max(0, Math.min(1, doneCount / totalCount));
  const ringTasksEl = document.getElementById('bento-ring-tasks');
  if (ringTasksEl) {
    const cTasks = 295.31;
    ringTasksEl.style.strokeDashoffset = (cTasks * (1 - tasksRatio)).toFixed(2);
  }
  const statTasksEl = document.getElementById('bento-stat-tasks');
  if (statTasksEl) {
    statTasksEl.textContent = `${toPersianDigits(doneCount)}/${toPersianDigits(totalCount)}`;
  }

  /* ۲) حلقه میانی: عادت‌ها (Habits) */
  const habitTasks = activeViewTasks.filter((t) => t.isHabit);
  const habitDone = habitTasks.filter((t) => t.completed).length;
  const habitTotal = habitTasks.length;
  const habitsRatio = habitTotal === 0 ? 0 : Math.max(0, Math.min(1, habitDone / habitTotal));
  const ringHabitsEl = document.getElementById('bento-ring-habits');
  if (ringHabitsEl) {
    const cHabits = 223.05;
    ringHabitsEl.style.strokeDashoffset = (cHabits * (1 - habitsRatio)).toFixed(2);
  }
  const statHabitsEl = document.getElementById('bento-stat-habits');
  if (statHabitsEl) {
    statHabitsEl.textContent = `${toPersianDigits(habitDone)}/${toPersianDigits(habitTotal)}`;
  }

  /* ۳) حلقه درونی: تمرکز (Focus) */
  const activeDayKey = getDayKeyForView(state.selectedDayView);
  const isTodayView = activeDayKey === getTodayKey();
  const recordedFocusMins = Number(state.focusHistory?.[activeDayKey]?.minutes || 0);
  const totalSessionSec = Math.max(1, (state.focusDurationMinutes || 25) * 60);
  const remSec = Math.max(
    0,
    Math.min(totalSessionSec, Number.isFinite(state.focusSeconds) ? state.focusSeconds : totalSessionSec)
  );
  const liveElapsedSec = isTodayView ? Math.max(0, totalSessionSec - remSec) : 0;
  const liveElapsedMinsExact = liveElapsedSec / 60;
  const focusTargetMins = Math.max(25, (state.focusDurationMinutes || 25) * 2);
  const focusRatio = Math.max(
    0,
    Math.min(1, (recordedFocusMins + liveElapsedMinsExact) / focusTargetMins)
  );
  const displayFocusMins = recordedFocusMins + Math.floor(liveElapsedMinsExact);

  const ringFocusEl = document.getElementById('bento-ring-focus');
  if (ringFocusEl) {
    const cFocus = 150.8;
    ringFocusEl.style.strokeDashoffset = (cFocus * (1 - focusRatio)).toFixed(2);
  }
  const statFocusEl = document.getElementById('bento-stat-focus');
  if (statFocusEl) {
    statFocusEl.textContent = `${toPersianDigits(displayFocusMins)}د`;
  }

  /* ۴) کاشی استریک و هدف روزانه */
  const goalPillEl = document.getElementById('bento-goal-pill');
  if (goalPillEl) {
    goalPillEl.textContent = `هدف ${toPersianDigits(state.dailyGoal || 5)}`;
  }

  /* ۵) کاشی مأموریت الان (Spotlight Mission) */
  const spotlightTile = document.getElementById('bento-spotlight-tile');
  const spotlightBadge = document.getElementById('bento-spotlight-badge');
  const spotlightMeta = document.getElementById('bento-spotlight-meta');
  const spotlightTitle = document.getElementById('bento-spotlight-title');
  const spotlightBtn = document.getElementById('bento-spotlight-start-btn');
  const spotlightPlaySvg = document.getElementById('bento-spotlight-play-svg');
  const spotlightLabel = document.getElementById('bento-spotlight-start-label');

  const focusedTask = getFocusedTaskForDisplay();
  const isPausedMidSession = !state.focusRunning && remSec < totalSessionSec && remSec > 0;
  const clockText = `${String(Math.floor(remSec / 60)).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`;

  if (spotlightTile) {
    spotlightTile.classList.toggle('is-focus-running', Boolean(state.focusRunning));
  }
  if (spotlightBtn) {
    spotlightBtn.classList.toggle('is-playing', Boolean(state.focusRunning));
  }
  if (spotlightPlaySvg) {
    spotlightPlaySvg.classList.toggle('is-playing', Boolean(state.focusRunning));
  }

  if (spotlightBadge) {
    if (state.focusRunning) {
      spotlightBadge.textContent = 'در حال تمرکز';
    } else if (isPausedMidSession) {
      spotlightBadge.textContent = 'توقف موقت';
    } else if (focusedTask?.urgent && !focusedTask.completed) {
      spotlightBadge.textContent = 'مأموریت فوری';
    } else {
      spotlightBadge.textContent = 'مأموریت الان';
    }
  }

  if (spotlightTitle) {
    spotlightTitle.textContent = focusedTask ? focusedTask.title : 'یک کار برای تمرکز اضافه کن';
    spotlightTitle.classList.toggle('privacy-blur-text', Boolean(state.privacyBlur && focusedTask));
  }

  if (spotlightMeta) {
    if (!focusedTask) {
      spotlightMeta.textContent = 'با دکمه + اولین کار امروزت را ثبت کن';
    } else {
      const subs = Array.isArray(focusedTask.subtasks) ? focusedTask.subtasks : [];
      const nextSub = subs.find((s) => !s.completed);
      if (nextSub) {
        spotlightMeta.textContent = `مرحله بعدی: ${nextSub.title}`;
      } else if (focusedTask.completed) {
        spotlightMeta.textContent = 'این کار تکمیل شده است ✓';
      } else {
        spotlightMeta.textContent = `${getFolderDisplay(focusedTask.category)} — ${toPersianDigits(state.focusDurationMinutes || 25)} دقیقه`;
      }
    }
  }

  if (spotlightLabel) {
    if (state.focusRunning) {
      spotlightLabel.classList.add('ltr');
      spotlightLabel.classList.remove('font-mono');
      spotlightLabel.textContent = toPersianDigits(clockText);
    } else {
      spotlightLabel.classList.remove('ltr', 'font-mono');
      spotlightLabel.textContent = isPausedMidSession ? 'ادامه' : 'شروع';
    }
  }
}

/* ==================== به‌روزرسانی هدر، آیکون‌های برداری زنده و نوار پیشرفت ==================== */
function updateHeaderAndProgress() {
  const greetingEl = document.getElementById('greeting-title');
  const dateEl = document.getElementById('jalali-date-label');
  const streakEl = document.getElementById('streak-badge');

  const activeHeaderTasks = getTasksForDayView(state.selectedDayView);
  const activeHeaderRemaining = activeHeaderTasks.filter((t) => !t.completed).length;
  const dayMeta = getDayViewMeta(state.selectedDayView);
  if (greetingEl) {
    greetingEl.textContent = `${dayMeta.label}، ${formatJalaliForDayView(state.selectedDayView)}`;
  }
  if (dateEl) {
    const ownerName = state.profile.name || 'دوست من';
    const statusSummary =
      activeHeaderTasks.length === 0
        ? 'برنامه روزانه'
        : activeHeaderRemaining === 0
        ? 'همه کارها انجام شد'
        : `${toPersianDigits(activeHeaderRemaining)} کار باقی‌مانده`;
    dateEl.textContent = `${ownerName} — ${statusSummary}`;
  }
  if (streakEl) {
    const nextStreakKey = String(state.streak.count || 1);
    const prevStreakKey = streakEl.dataset.streakRendered;
    streakEl.classList.add('inline-flex', 'items-center', 'gap-1');
    if (prevStreakKey !== nextStreakKey) {
      streakEl.dataset.streakRendered = nextStreakKey;
      streakEl.innerHTML = `${renderSfIconHtml('flame', 'w-3.5 h-3.5')}<span>${toPersianDigits(nextStreakKey)} روز</span>`;
      if (prevStreakKey !== undefined) {
        animateMetricPop(streakEl);
      }
    }
  }

  renderAvatarInto(document.getElementById('header-avatar-badge'));
  renderAvatarInto(document.getElementById('rail-avatar-badge'));
  renderAvatarInto(document.getElementById('profile-popover-avatar'));

  const popoverNameEl = document.getElementById('profile-popover-name');
  const popoverBioEl = document.getElementById('profile-popover-bio');
  if (popoverNameEl) popoverNameEl.textContent = state.profile.name || 'دوست من';
  if (popoverBioEl) popoverBioEl.textContent = state.profile.bio || 'تمرکز عمیق و پیشرفت روزانه';

  const privacyBtn = document.getElementById('privacy-quick-btn');
  const privacyMorphSvg = document.getElementById('privacy-morph-svg');
  const privacyLabel = document.getElementById('privacy-btn-label');
  const isPrivate = Boolean(state.privacyBlur);
  if (privacyBtn) {
    privacyBtn.classList.toggle('is-private', false);
    privacyBtn.classList.remove('bg-[#7fd5d8]/20', 'text-[#7fd5d8]');
  }
  if (privacyMorphSvg) {
    privacyMorphSvg.classList.toggle('is-private', isPrivate);
  }
  if (privacyLabel) {
    privacyLabel.textContent = 'حریم خصوصی';
  }
  setTgSwitchState(document.getElementById('privacy-menu-switch'), isPrivate, false);

  const soundBtn = document.getElementById('sound-toggle-btn');
  const soundMorphSvg = document.getElementById('sound-morph-svg');
  const soundLabel = document.getElementById('sound-btn-label');
  const isMuted = !state.soundEnabled;
  if (soundBtn) {
    soundBtn.classList.toggle('is-muted', false);
    soundBtn.classList.remove('opacity-75');
  }
  if (soundMorphSvg) {
    soundMorphSvg.classList.toggle('is-muted', isMuted);
  }
  if (soundLabel) {
    soundLabel.textContent = 'صدا و لمس';
  }
  setTgSwitchState(document.getElementById('sound-menu-switch'), Boolean(state.soundEnabled), false);

  ['yesterday', 'today', 'tomorrow'].forEach((viewKey) => {
    const badgeEl = document.getElementById(`day-badge-${viewKey}`);
    if (!badgeEl) return;
    const list = getTasksForDayView(viewKey);
    const remaining = list.filter((t) => !t.completed).length;
    if (viewKey === 'today') {
      badgeEl.textContent = toPersianDigits(remaining);
      badgeEl.classList.remove('hidden');
    } else if (list.length > 0) {
      badgeEl.textContent = toPersianDigits(list.length);
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl.classList.add('hidden');
    }
  });

  const activeViewTasks = getTasksForDayView(state.selectedDayView);
  const doneCount = activeViewTasks.filter((t) => t.completed).length;
  const totalCount = activeViewTasks.length;
  const pct = totalCount === 0 ? 0 : Math.min(100, Math.round((doneCount / totalCount) * 100));

  const ratioEl = document.getElementById('progress-ratio');
  const pctEl = document.getElementById('progress-percent');
  const barEl = document.getElementById('liquid-progress-bar');

  if (ratioEl) {
    ratioEl.textContent = `${toPersianDigits(doneCount)} از ${toPersianDigits(totalCount)}`;
  }
  if (pctEl) {
    const nextPctText = `${toPersianDigits(pct)}٪`;
    if (pctEl.textContent !== nextPctText) {
      pctEl.textContent = nextPctText;
      animateMetricPop(pctEl);
    }
  }
  if (barEl) {
    barEl.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
  }

  updateHomeBentoDashboard(activeViewTasks, doneCount, totalCount);

  const todayTasks = getTasksForDayView('today');
  const todayDone = todayTasks.filter((t) => t.completed).length;
  const todayPct = todayTasks.length === 0 ? 0 : Math.min(100, Math.round((todayDone / todayTasks.length) * 100));
  updateDynamicIslandSmartState(todayDone, todayTasks.length, todayPct);
}

/* ==================== موتور پیجر گالری iOS برای سه‌روزه دیروز • امروز • فردا (v5.3.6 — فاصله ۱۶px، عمق پیوسته و فنر WAAPI قطع‌پذیر) ==================== */
const DayGalleryPager = (() => {
  const DAY_ORDER = ['yesterday', 'today', 'tomorrow'];
  const PAGE_GAP = 16;

  let activeAnim = null;
  let neighborAnim = null;
  let indicatorAnim = null;
  let activeTraj = null;
  let liveActiveEl = null;
  let liveNeighborEl = null;
  let liveCommittedKey = null;

  const getChannel = (key) => document.getElementById(`day-channel-${key}`);
  const getIndicator = () => document.getElementById('day-nav-indicator');
  const getTaskList = () => document.getElementById('task-list');

  const clearPaneVisuals = (el) => {
    if (!el) return;
    el.classList.remove(
      'is-pager-active',
      'is-pager-dragging',
      'is-pager-neighbor',
      'is-pager-settling',
      'is-day-entering-from-left',
      'is-day-entering-from-right'
    );
    el.style.transform = '';
    el.style.opacity = '';
  };

  const cleanupAllPanes = (keepKey) => {
    DAY_ORDER.forEach((key) => {
      const ch = getChannel(key);
      if (!ch) return;
      clearPaneVisuals(ch);
      if (keepKey) {
        ch.classList.toggle('is-channel-hidden', key !== keepKey);
      }
    });
    const ind = getIndicator();
    if (ind) {
      ind.classList.remove('is-scrubbing');
    }
    document.getElementById('day-nav-indicator-blob')?.classList.remove('is-scrubbing-blob');
    liveActiveEl = null;
    liveNeighborEl = null;
    liveCommittedKey = null;
  };

  const stopAnimations = () => {
    [activeAnim, neighborAnim, indicatorAnim].forEach((anim) => {
      if (!anim) return;
      try {
        anim.onfinish = null;
        anim.oncancel = null;
        anim.cancel();
      } catch (e) {}
    });
    activeAnim = null;
    neighborAnim = null;
    indicatorAnim = null;
    activeTraj = null;
  };

  /* نمونه‌برداری لحظه‌ای از موقعیت و سرعت فنر جاری هنگام گرفتن وسط حرکت (صفر getComputedStyle و صفر Reflow) */
  const sampleLiveSpring = (now = performance.now()) => {
    if (!activeTraj) return null;
    const elapsed = now - activeTraj.startMs;
    if (elapsed <= 0) {
      return {
        x: activeTraj.startX,
        vel: activeTraj.startVel,
        baseIdx: activeTraj.baseIdx,
        stride: activeTraj.stride,
        neighborKey: activeTraj.neighborKey,
        dir: activeTraj.dir,
      };
    }
    if (elapsed >= activeTraj.durationMs) {
      return {
        x: activeTraj.targetX,
        vel: 0,
        baseIdx: activeTraj.baseIdx,
        stride: activeTraj.stride,
        neighborKey: activeTraj.neighborKey,
        dir: activeTraj.dir,
      };
    }
    const frac = elapsed / activeTraj.durationMs;
    const fIdx = frac * activeTraj.maxIdx;
    const i0 = Math.min(activeTraj.maxIdx, Math.floor(fIdx));
    const i1 = Math.min(activeTraj.maxIdx, i0 + 1);
    const alpha = fIdx - i0;
    return {
      x: activeTraj.xArr[i0] + (activeTraj.xArr[i1] - activeTraj.xArr[i0]) * alpha,
      vel: activeTraj.vArr[i0] + (activeTraj.vArr[i1] - activeTraj.vArr[i0]) * alpha,
      baseIdx: activeTraj.baseIdx,
      stride: activeTraj.stride,
      neighborKey: activeTraj.neighborKey,
      dir: activeTraj.dir,
    };
  };

  /* محاسبه مختصات هم‌فاز سبک گالری iOS (فاصله ۱۶px + عمق ظریف scale/opacity متصل به یک متغیر پیشرفت واحد) */
  const computeGalleryFrame = (x, stride, dir, isLite) => {
    const progress = Math.max(0, Math.min(1, Math.abs(x) / Math.max(1, stride)));
    const activeScale = isLite ? 1 : 1 - progress * 0.035;
    const activeOpacity = isLite ? 1 : 1 - progress * 0.30;
    const neighborX = dir > 0 ? x - stride : x + stride;
    const neighborScale = isLite ? 1 : 0.965 + progress * 0.035;
    const neighborOpacity = isLite ? 1 : 0.70 + progress * 0.30;

    return {
      progress,
      activeTransform: isLite
        ? `translate3d(${x.toFixed(2)}px, 0, 0)`
        : `translate3d(${x.toFixed(2)}px, 0, 0) scale3d(${activeScale.toFixed(4)}, ${activeScale.toFixed(4)}, 1)`,
      activeOpacity: activeOpacity.toFixed(3),
      neighborTransform: isLite
        ? `translate3d(${neighborX.toFixed(2)}px, 0, 0)`
        : `translate3d(${neighborX.toFixed(2)}px, 0, 0) scale3d(${neighborScale.toFixed(4)}, ${neighborScale.toFixed(4)}, 1)`,
      neighborOpacity: neighborOpacity.toFixed(3),
    };
  };

  /* شبیه‌سازی فنر هارمونیک با سرعت واقعی انگشت (۳۶ کی‌فریم روی GPU برای ۱۲۰Hz) */
  const buildGallerySpring = (startX, targetX, startVelPx, { stiffness, damping, scale = 1 }) => {
    const dt = 0.0025;
    const maxSteps = 180;
    let x = startX;
    let v = Math.max(-2800, Math.min(2800, startVelPx));
    const xArr = new Float32Array(maxSteps + 1);
    const vArr = new Float32Array(maxSteps + 1);
    xArr[0] = x;
    vArr[0] = v;
    let settledStep = maxSteps;

    for (let s = 1; s <= maxSteps; s++) {
      const a = -stiffness * (x - targetX) - damping * v;
      v += a * dt;
      x += v * dt;
      xArr[s] = x;
      vArr[s] = v;
      if (s > 40 && Math.abs(x - targetX) < 0.35 && Math.abs(v) < 6) {
        settledStep = s;
        break;
      }
    }

    const durationMs = Math.max(190, Math.round(settledStep * dt * 1000 * scale));
    return { xArr, vArr, settledStep, durationMs, startX, targetX, startVel: vArr[0] };
  };

  /* اجرای انیمیشن فنری پیجر گالری (مشترک بین رهاسازی انگشت و تپ روی نوار دیروز/امروز/فردا) */
  const animateGallerySettle = ({
    activeEl,
    neighborEl,
    baseIdx,
    dir,
    stride,
    startX,
    targetX,
    velocityPx,
    neighborKey,
    commitKey,
    isGestureRelease,
    onDone,
  }) => {
    stopAnimations();

    const reduced = isReducedMotionActive();
    const isLite = state.activeGpuTier === 'performance' || Boolean(state.reduceTransparency);
    const supportsWaapi = Boolean(activeEl && typeof activeEl.animate === 'function');
    const ind = getIndicator();

    liveActiveEl = activeEl;
    liveNeighborEl = neighborEl;
    liveCommittedKey = commitKey;

    if (!supportsWaapi || reduced) {
      const fadeDur = reduced ? 130 : 180;
      if (commitKey && neighborEl && supportsWaapi) {
        neighborEl.classList.remove('is-channel-hidden');
        neighborEl.classList.add('is-pager-neighbor');
        neighborEl.style.transform = 'translate3d(0, 0, 0)';
        const anim = neighborEl.animate([{ opacity: 0.45 }, { opacity: 1 }], {
          duration: fadeDur,
          easing: 'ease-out',
          fill: 'none',
        });
        neighborAnim = anim;
        const finishSimple = () => {
          stopAnimations();
          cleanupAllPanes(commitKey);
          if (typeof onDone === 'function') onDone();
        };
        anim.onfinish = finishSimple;
        anim.oncancel = () => {};
      } else {
        cleanupAllPanes(commitKey || DAY_ORDER[baseIdx]);
        if (typeof onDone === 'function') onDone();
      }
      return;
    }

    /* فنر پرتاب انگشت (zeta = 0.88) با نشست فیزیکی نرم، و فنر تپ بدون جهش اضافه (zeta = 0.98) */
    const stiffness = isGestureRelease ? 320 : 340;
    const damping = isGestureRelease ? 31.5 : 36.1;
    const traj = buildGallerySpring(startX, targetX, velocityPx, {
      stiffness,
      damping,
      scale: getMotionScaleFactor(),
    });

    const sampleCount = 36;
    const activeFrames = new Array(sampleCount);
    const neighborFrames = neighborEl ? new Array(sampleCount) : null;
    const indFrames = ind ? new Array(sampleCount) : null;

    for (let i = 0; i < sampleCount; i++) {
      const u = i / (sampleCount - 1);
      const offset = i === sampleCount - 1 ? 1 : Number(u.toFixed(4));
      let val;
      if (i === sampleCount - 1) {
        val = targetX;
      } else {
        const idx = Math.min(traj.settledStep, Math.round(u * traj.settledStep));
        const tailBlend = u > 0.90 ? (u - 0.90) / 0.10 : 0;
        val = traj.xArr[idx] * (1 - tailBlend) + targetX * tailBlend;
      }

      const frame = computeGalleryFrame(val, stride, dir, isLite);
      activeFrames[i] = { offset, transform: frame.activeTransform, opacity: frame.activeOpacity };
      if (neighborFrames) {
        neighborFrames[i] = { offset, transform: frame.neighborTransform, opacity: frame.neighborOpacity };
      }
      if (indFrames) {
        const slotShift = dir !== 0 ? val / Math.max(1, stride) : 0;
        const indPos = baseIdx + slotShift;
        indFrames[i] = { offset, transform: `translate3d(${(-indPos * 100).toFixed(2)}%, 0, 0)` };
      }
    }

    activeEl.classList.remove('is-pager-dragging');
    activeEl.classList.add('is-pager-active', 'is-pager-settling');
    if (neighborEl) {
      neighborEl.classList.remove('is-channel-hidden', 'is-pager-dragging');
      neighborEl.classList.add('is-pager-neighbor', 'is-pager-settling');
    }

    const opts = { duration: traj.durationMs, easing: 'linear', fill: 'forwards' };
    const aAnim = activeEl.animate(activeFrames, opts);
    const nAnim = neighborEl ? neighborEl.animate(neighborFrames, opts) : null;
    const iAnim = ind && isGestureRelease ? ind.animate(indFrames, opts) : null;

    activeAnim = aAnim;
    neighborAnim = nAnim;
    indicatorAnim = iAnim;
    activeTraj = {
      startMs: performance.now(),
      durationMs: traj.durationMs,
      xArr: traj.xArr,
      vArr: traj.vArr,
      maxIdx: traj.settledStep,
      startX,
      targetX,
      startVel: traj.startVel,
      baseIdx,
      stride,
      neighborKey,
      dir,
    };

    aAnim.onfinish = () => {
      if (activeAnim !== aAnim) return;
      const finalKey = commitKey || DAY_ORDER[baseIdx];
      stopAnimations();
      cleanupAllPanes(finalKey);
      if (typeof onDone === 'function') onDone();
    };
  };

  /* اجرای انتقال گالری هنگام تپ روی دکمه‌های نوار دیروز / امروز / فردا */
  const animateTapTransition = (oldKey, newKey, stepDelta) => {
    const taskListEl = getTaskList();
    const oldEl = getChannel(oldKey);
    const newEl = getChannel(newKey);
    if (!taskListEl || !oldEl || !newEl || oldKey === newKey) {
      stopAnimations();
      cleanupAllPanes(newKey);
      return;
    }

    ensureDayChannelRendered(newKey);
    const width = Math.max(240, taskListEl.clientWidth || 340);
    const stride = width + PAGE_GAP;
    const dir = stepDelta > 0 ? 1 : -1;
    const targetX = dir > 0 ? stride : -stride;
    const baseIdx = Math.max(0, DAY_ORDER.indexOf(oldKey));

    oldEl.classList.remove('is-channel-hidden');
    newEl.classList.remove('is-channel-hidden');

    animateGallerySettle({
      activeEl: oldEl,
      neighborEl: newEl,
      baseIdx,
      dir,
      stride,
      startX: 0,
      targetX,
      velocityPx: 0,
      neighborKey: newKey,
      commitKey: newKey,
      isGestureRelease: false,
      onDone: null,
    });
  };

  const interruptIfRunning = () => {
    if (!activeTraj) return null;
    const live = sampleLiveSpring();
    const prevCommit = liveCommittedKey;
    stopAnimations();
    return { ...live, prevCommit };
  };

  const cancelAll = (keepKey) => {
    stopAnimations();
    cleanupAllPanes(keepKey);
  };

  return {
    DAY_ORDER,
    PAGE_GAP,
    computeGalleryFrame,
    animateGallerySettle,
    animateTapTransition,
    interruptIfRunning,
    cancelAll,
    cleanupAllPanes,
    clearPaneVisuals,
    isAnimating: () => Boolean(activeTraj),
  };
})();

function setSelectedDayView(dayView, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const fromPager = Boolean(options.fromPager);
  const dayOrder = DayGalleryPager.DAY_ORDER;
  const prevDay = state.selectedDayView || 'today';
  const oldIdx = Math.max(0, dayOrder.indexOf(prevDay));
  const newIdx = Math.max(0, dayOrder.indexOf(dayView));
  const targetDay = dayOrder[newIdx];
  const stepDelta = newIdx - oldIdx;
  state.selectedDayView = targetDay;

  if (dayPagerCleanupTimer) {
    clearTimeout(dayPagerCleanupTimer);
    dayPagerCleanupTimer = null;
  }
  pendingDayPagerCommitKey = null;

  document.querySelectorAll('.day-tab-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.dayView === targetDay);
  });

  const indicator = document.getElementById('day-nav-indicator');
  if (indicator && !fromScrub) {
    indicator.style.transform = `translate3d(${-newIdx * 100}%, 0, 0)`;
  }

  if (!fromScrub && !fromPager && stepDelta !== 0) {
    triggerBlobStretch(document.getElementById('day-nav-indicator-blob'), Math.abs(stepDelta));
    playTactileSound('nav-step', stepDelta);
    triggerHaptic(7);
  }

  renderTasks({ cascade: false });

  if (!fromScrub && !fromPager && stepDelta !== 0) {
    DayGalleryPager.animateTapTransition(prevDay, targetDay, stepDelta);
  } else {
    DayGalleryPager.cancelAll(targetDay);
  }

  if (state.inspectedTaskId) {
    renderDesktopInspector();
  }
  updateHeaderAndProgress();
}

/* ==================== پیجر لمسی پیوسته سبک گالری iOS بین دیروز، امروز و فردا (۱:۱ Track + WAAPI Velocity Spring + Mid-Flight Grab) ==================== */
function initDaySwipePager() {
  const taskListEl = document.getElementById('task-list');
  if (!taskListEl) return;

  const dayOrder = DayGalleryPager.DAY_ORDER;
  const pageGap = DayGalleryPager.PAGE_GAP;

  let startX = 0;
  let startY = 0;
  let baseOffsetX = 0;
  let pendingDx = 0;
  let stride = 360;
  let samples = [];
  let isTracking = false;
  let isDragging = false;
  let rafPending = false;
  let activeChannel = null;
  let neighborChannel = null;
  let neighborKey = null;
  let targetIdx = -1;
  let currentIdx = 1;
  let detentCrossed = false;

  const indicatorEl = () => document.getElementById('day-nav-indicator');
  const blobEl = () => document.getElementById('day-nav-indicator-blob');

  const computeVelocityPxPerSec = () => {
    if (samples.length < 2) return 0;
    const newest = samples[samples.length - 1];
    let oldest = samples[0];
    for (let i = samples.length - 2; i >= 0; i--) {
      if (newest.t - samples[i].t >= 42) {
        oldest = samples[i];
        break;
      }
    }
    const dt = Math.max(8, newest.t - oldest.t);
    return ((newest.x - oldest.x) / dt) * 1000;
  };

  const switchNeighborChannel = (nextKey) => {
    if (neighborKey === nextKey) return;
    if (neighborChannel && neighborKey && neighborKey !== dayOrder[currentIdx]) {
      DayGalleryPager.clearPaneVisuals(neighborChannel);
      neighborChannel.classList.add('is-channel-hidden');
    }
    neighborKey = nextKey;
    neighborChannel = nextKey ? document.getElementById(`day-channel-${nextKey}`) : null;
    if (neighborChannel) {
      ensureDayChannelRendered(nextKey);
      neighborChannel.classList.remove('is-channel-hidden', 'is-pager-settling');
      neighborChannel.classList.add('is-pager-neighbor', 'is-pager-dragging');
    }
  };

  const applyPagerFrame = () => {
    rafPending = false;
    if (!isDragging || !activeChannel) return;

    const dx = pendingDx;
    const ind = indicatorEl();
    const isLite = state.activeGpuTier === 'performance' || Boolean(state.reduceTransparency);

    if (dx > 0) {
      const nextIdx = currentIdx + 1;
      if (nextIdx < dayOrder.length) {
        targetIdx = nextIdx;
        switchNeighborChannel(dayOrder[nextIdx]);
        const clampedDx = Math.min(stride, dx);
        const frame = DayGalleryPager.computeGalleryFrame(clampedDx, stride, 1, isLite);
        activeChannel.style.transform = frame.activeTransform;
        activeChannel.style.opacity = frame.activeOpacity;
        if (neighborChannel) {
          neighborChannel.style.transform = frame.neighborTransform;
          neighborChannel.style.opacity = frame.neighborOpacity;
        }
        if (ind) {
          ind.style.transform = `translate3d(${((-currentIdx - frame.progress) * 100).toFixed(2)}%, 0, 0)`;
        }
      } else {
        targetIdx = -1;
        switchNeighborChannel(null);
        const damped = computeIosRubberBand(dx, 56);
        activeChannel.style.transform = `translate3d(${damped.toFixed(1)}px, 0, 0)`;
        activeChannel.style.opacity = '1';
        if (ind) {
          const indDamped = computeIosRubberBand(dx / stride, 0.26);
          ind.style.transform = `translate3d(${((-currentIdx - indDamped) * 100).toFixed(2)}%, 0, 0)`;
        }
      }
    } else if (dx < 0) {
      const prevIdx = currentIdx - 1;
      if (prevIdx >= 0) {
        targetIdx = prevIdx;
        switchNeighborChannel(dayOrder[prevIdx]);
        const clampedDx = Math.max(-stride, dx);
        const frame = DayGalleryPager.computeGalleryFrame(clampedDx, stride, -1, isLite);
        activeChannel.style.transform = frame.activeTransform;
        activeChannel.style.opacity = frame.activeOpacity;
        if (neighborChannel) {
          neighborChannel.style.transform = frame.neighborTransform;
          neighborChannel.style.opacity = frame.neighborOpacity;
        }
        if (ind) {
          ind.style.transform = `translate3d(${((-currentIdx + frame.progress) * 100).toFixed(2)}%, 0, 0)`;
        }
      } else {
        targetIdx = -1;
        switchNeighborChannel(null);
        const damped = computeIosRubberBand(dx, 56);
        activeChannel.style.transform = `translate3d(${damped.toFixed(1)}px, 0, 0)`;
        activeChannel.style.opacity = '1';
        if (ind) {
          const indDamped = computeIosRubberBand(Math.abs(dx) / stride, 0.26);
          ind.style.transform = `translate3d(${((-currentIdx + indDamped) * 100).toFixed(2)}%, 0, 0)`;
        }
      }
    }
  };

  taskListEl.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || draggedTaskId) return;
      const t = e.touches[0];
      const isEdgeTouch = t.clientX <= 34 || t.clientX >= window.innerWidth - 34;
      const startedOnCard = Boolean(e.target.closest('.task-card'));

      if (startedOnCard && !isEdgeTouch) {
        isTracking = false;
        return;
      }

      /* قطع‌پذیری لحظه‌ای (Mid-Flight Grab): اگر فنر پیجر در حال حرکت بود، موقعیت زنده را تحویل انگشت می‌دهیم */
      const interrupted = DayGalleryPager.interruptIfRunning();

      startX = t.clientX;
      startY = t.clientY;
      samples = [{ x: startX, t: performance.now() }];
      isTracking = true;
      detentCrossed = false;
      targetIdx = -1;
      neighborKey = null;
      neighborChannel = null;

      if (interrupted && Math.abs(interrupted.x) > 4) {
        currentIdx = interrupted.baseIdx;
        stride = interrupted.stride;
        baseOffsetX = interrupted.x;
        pendingDx = interrupted.x;
        activeChannel = document.getElementById(`day-channel-${dayOrder[currentIdx]}`);
        isDragging = true;
        suppressNextCardClick = true;
        if (activeChannel) {
          activeChannel.classList.remove('is-pager-settling');
          activeChannel.classList.add('is-pager-active', 'is-pager-dragging');
        }
        if (interrupted.neighborKey) {
          switchNeighborChannel(interrupted.neighborKey);
        }
        indicatorEl()?.classList.add('is-scrubbing');
        blobEl()?.classList.add('is-scrubbing-blob');
        applyPagerFrame();
      } else {
        baseOffsetX = 0;
        pendingDx = 0;
        isDragging = false;
        currentIdx = Math.max(0, dayOrder.indexOf(state.selectedDayView));
        stride = Math.max(240, taskListEl.clientWidth || 340) + pageGap;
        activeChannel = document.getElementById(`day-channel-${dayOrder[currentIdx]}`);
        if (currentIdx > 0) ensureDayChannelRendered(dayOrder[currentIdx - 1]);
        if (currentIdx < dayOrder.length - 1) ensureDayChannelRendered(dayOrder[currentIdx + 1]);
      }
    },
    { passive: true }
  );

  taskListEl.addEventListener(
    'touchmove',
    (e) => {
      if (!isTracking || e.touches.length !== 1) return;
      const t = e.touches[0];
      const rawDx = t.clientX - startX + baseOffsetX;
      const dy = t.clientY - startY;

      if (!isDragging) {
        if (Math.abs(dy) > Math.abs(rawDx) * 1.15 && Math.abs(dy) > 8) {
          isTracking = false;
          return;
        }
        if (Math.abs(rawDx) < 10) return;

        isDragging = true;
        suppressNextCardClick = true;
        if (activeChannel) {
          activeChannel.classList.remove('is-pager-settling');
          activeChannel.classList.add('is-pager-active', 'is-pager-dragging');
        }
        indicatorEl()?.classList.add('is-scrubbing');
        blobEl()?.classList.add('is-scrubbing-blob');
      }

      if (e.cancelable) e.preventDefault();
      samples.push({ x: t.clientX, t: performance.now() });
      if (samples.length > 6) samples.shift();

      pendingDx = rawDx;
      const crossed = targetIdx !== -1 && Math.abs(rawDx) > stride * 0.24;
      if (crossed !== detentCrossed) {
        detentCrossed = crossed;
        triggerHaptic(7);
        playTactileSound('scrub-tick', rawDx > 0 ? 1 : -1);
      }

      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(applyPagerFrame);
      }
    },
    { passive: false }
  );

  const finishPagerSwipe = () => {
    if (!isTracking) return;
    isTracking = false;
    if (!isDragging) {
      samples = [];
      return;
    }
    isDragging = false;
    rafPending = false;

    const dx = pendingDx;
    const velX = computeVelocityPxPerSec();
    samples = [];

    const ind = indicatorEl();
    const blb = blobEl();
    ind?.classList.remove('is-scrubbing');
    blb?.classList.remove('is-scrubbing-blob');

    const hasValidTarget = targetIdx >= 0 && targetIdx < dayOrder.length && neighborChannel;
    const passedDistance = Math.abs(dx) > stride * 0.24;
    const passedFlick = Math.abs(velX) > 420 && Math.sign(velX) === Math.sign(dx);

    if (hasValidTarget && (passedDistance || passedFlick)) {
      const committedIdx = targetIdx;
      const committedKey = dayOrder[committedIdx];
      const dir = dx > 0 ? 1 : -1;
      const targetX = dir > 0 ? stride : -stride;

      triggerBlobStretch(blb, 1);
      playTactileSound('nav-step', committedIdx - currentIdx);
      triggerHaptic(9);

      DayGalleryPager.animateGallerySettle({
        activeEl: activeChannel,
        neighborEl: neighborChannel,
        baseIdx: currentIdx,
        dir,
        stride,
        startX: Math.max(-stride, Math.min(stride, dx)),
        targetX,
        velocityPx: velX,
        neighborKey: committedKey,
        commitKey: committedKey,
        isGestureRelease: true,
        onDone: () => {
          setSelectedDayView(committedKey, { fromPager: true });
        },
      });
    } else {
      const stayKey = dayOrder[currentIdx];
      const dir = dx >= 0 ? 1 : -1;
      const startXForSpring = hasValidTarget
        ? Math.max(-stride, Math.min(stride, dx))
        : computeIosRubberBand(dx, 56);

      DayGalleryPager.animateGallerySettle({
        activeEl: activeChannel,
        neighborEl: hasValidTarget ? neighborChannel : null,
        baseIdx: currentIdx,
        dir,
        stride,
        startX: startXForSpring,
        targetX: 0,
        velocityPx: velX,
        neighborKey: hasValidTarget ? neighborKey : null,
        commitKey: stayKey,
        isGestureRelease: true,
        onDone: () => {
          if (ind) ind.style.transform = `translate3d(${-currentIdx * 100}%, 0, 0)`;
        },
      });
    }

    setTimeout(() => {
      suppressNextCardClick = false;
    }, 90);
  };

  taskListEl.addEventListener('touchend', finishPagerSwipe);
  taskListEl.addEventListener('touchcancel', finishPagerSwipe);
}

/* ==================== رندر و مدیریت لیست کارها با انیمیشن FLIP و تیک چندمرحله‌ای ==================== */
function renderFolderFilterChips() {
  const container = document.getElementById('folder-filter-chips-container');
  if (!container) return;

  const folders = [
    { name: 'all', icon: 'folder', dotColor: '', emoji: '', label: 'همه پوشه‌ها' },
    ...getAllFolders().map((f) => ({
      name: f.name,
      icon: f.icon || '',
      dotColor: f.dotColor || '',
      emoji: f.builtIn ? '' : f.emoji || '',
      label: f.name,
    })),
  ];
  container.innerHTML = folders
    .map((f) => {
      const active = state.folderFilter === f.name;
      let leading = '';
      if (f.icon) {
        leading = renderSfIconHtml(f.icon, 'w-3.5 h-3.5');
      } else if (f.dotColor) {
        leading = `<span class="task-meta-dot" style="background-color: ${escapeHtml(f.dotColor)};"></span>`;
      } else if (f.emoji) {
        leading = `<span>${escapeHtml(f.emoji)}</span>`;
      }
      return `
        <button
          type="button"
          data-folder-filter="${escapeHtml(f.name)}"
          class="spring-btn inline-flex items-center gap-1.5 whitespace-nowrap text-[11.5px] px-2.5 py-1 rounded-lg border cursor-pointer ${
            active
              ? 'is-folder-active bg-[#7fd5d8]/20 border-[#7fd5d8]/45 text-[#7fd5d8] font-semibold'
              : 'bg-white/[0.05] border-white/10 text-[#93a3a5]'
          }"
        >
          ${leading}<span>${escapeHtml(f.label)}</span>
        </button>
      `;
    })
    .join('');

  container.querySelectorAll('[data-folder-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.folderFilter = btn.dataset.folderFilter || 'all';
      renderFolderFilterChips();
      syncTasksFilterActiveBadge();
      renderTasks({ cascade: true });
      playTactileSound('pop');
    });
  });
}

function buildTaskCardHtml(task, dayView, staggerIndex = -1, cardOptions = {}) {
  const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
  const doneSubs = subs.filter((s) => s.completed).length;
  const hasSubprogress = subs.length > 0;
  const subProgressRatio = hasSubprogress ? Math.max(0, Math.min(1, doneSubs / subs.length)) : 0;
  const subProgressAllDone = hasSubprogress && doneSubs === subs.length;
  const isFocused = state.focusedTaskId === task.id;
  const isInspected = state.inspectedTaskId === task.id;
  const privacyClass = state.privacyBlur ? 'privacy-blur-text' : '';
  const reminderTime = normalizeReminderTime(task.reminderTime);
  const showReminderChip = Boolean(reminderTime) && !cardOptions.hideReminderChip;
  const useCascade = staggerIndex >= 0 && staggerIndex < 5 && !isReducedMotionActive();
  const cascadeClass = useCascade ? 'is-cascade-enter' : '';
  const cascadeAttr = useCascade ? `data-stagger-rank="${staggerIndex}"` : '';
  const urgentCardClass = task.urgent && !task.completed ? 'is-urgent-card' : '';
  const focusedCardClass = isFocused ? 'is-focused-card border-[#7fd5d8]/45' : '';
  const completedCardClass = task.completed ? 'is-completed-card' : '';
  const subprogressCardClass = hasSubprogress ? 'has-subprogress' : '';

  const subtasksHtml =
    subs.length > 0
      ? `<div class="mt-2.5 pt-2 border-t border-white/[0.07] flex flex-col gap-1.5">
          ${subs
            .map(
              (sub) => `
              <button
                type="button"
                data-action="toggle-subtask"
                data-task-id="${escapeHtml(task.id)}"
                data-sub-id="${escapeHtml(sub.id)}"
                data-day-view="${escapeHtml(dayView)}"
                class="flex items-center gap-2 text-right group cursor-pointer"
              >
                <span class="subtask-check ${sub.completed ? 'checked' : ''}">
                  ${
                    sub.completed
                      ? '<svg class="w-3 h-3 text-[#0b1617]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>'
                      : ''
                  }
                </span>
                <span dir="auto" data-sub-title class="text-xs leading-snug ${privacyClass} ${
                sub.completed ? 'line-through text-[#7d8e90]' : 'text-slate-200'
              }">${escapeHtml(sub.title)}</span>
              </button>
            `
            )
            .join('')}
        </div>`
      : '';

  const moveToTodayBtn =
    dayView !== 'today' && !task.isHabit
      ? `<button
          type="button"
          data-action="move-today"
          data-task-id="${escapeHtml(task.id)}"
          title="انتقال به امروز"
          class="spring-btn inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-[#7fd5d8]/15 text-[#7fd5d8] border border-[#7fd5d8]/30 cursor-pointer"
        >
          ${renderSfIconHtml('sun', 'w-3 h-3')}<span>امروز</span>
        </button>`
      : '';

  // باگ ۱: استفاده از dir="ltr" روی لایه پس‌زمینه سوایپ تا «انجام شد» در سمت چپ (نمایان‌شونده با سوایپ به راست) و «حذف» در سمت راست (نمایان‌شونده با سوایپ به چپ) قرار گیرد
  return `
    <div class="task-swipe-slot ${cascadeClass}" ${cascadeAttr} data-slot-task-id="${escapeHtml(task.id)}">
      <div class="task-swipe-backdrop" dir="ltr" aria-hidden="true">
        <span dir="rtl" class="inline-flex items-center gap-1 text-xs font-extrabold text-[#7fd5d8]">${renderSfIconHtml('check', 'w-3.5 h-3.5')}<span>انجام شد</span></span>
        <span dir="rtl" class="inline-flex items-center gap-1 text-xs font-extrabold text-rose-300">${renderSfIconHtml('trash', 'w-3.5 h-3.5')}<span>حذف</span></span>
      </div>
      <article
        draggable="true"
        data-task-id="${escapeHtml(task.id)}"
        data-day-view="${escapeHtml(dayView)}"
        class="task-card liquid-card p-3.5 relative ${isInspected ? 'is-inspected' : ''} ${urgentCardClass} ${focusedCardClass} ${completedCardClass} ${subprogressCardClass}"
      >
        <div class="relative z-[1] flex items-start justify-between gap-2.5">
          <div class="flex items-start gap-3 min-w-0 flex-1">
            <button
              type="button"
              data-action="toggle-task"
              data-task-id="${escapeHtml(task.id)}"
              data-day-view="${escapeHtml(dayView)}"
              aria-label="تغییر وضعیت انجام کار"
              class="check-circle mt-0.5 cursor-pointer ${task.completed ? 'checked' : ''}"
            >
              ${
                task.completed
                  ? '<svg class="w-3.5 h-3.5 text-[#0b1617]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>'
                  : ''
              }
            </button>

            <div class="min-w-0 flex-1">
              <h3 dir="auto" class="text-[13.5px] font-bold leading-snug ${privacyClass} ${
    task.completed ? 'text-[#7d8e90]' : 'text-white'
  }">
                <span class="task-title-text ${task.completed ? 'is-completed-title' : ''}">${escapeHtml(task.title)}</span>
              </h3>
              ${
                task.description
                  ? `<p dir="auto" class="text-[11px] text-[#93a3a5] mt-0.5 leading-relaxed ${privacyClass}">${escapeHtml(
                      task.description
                    )}</p>`
                  : ''
              }

              <div class="task-meta-strip">
                <span class="task-meta-item">
                  <span class="task-meta-dot" style="background-color: ${escapeHtml(getFolderMeta(task.category).dotColor || '#71717A')};"></span>
                  <span>${escapeHtml(getFolderDisplay(task.category))}</span>
                </span>
                ${
                  task.urgent
                    ? `<span class="task-meta-item task-meta-urgent">فوری</span>`
                    : ''
                }
                ${
                  task.isHabit
                    ? `<span class="task-meta-item">${renderSfIconHtml('repeat', 'w-3 h-3')}<span>عادت</span></span>`
                    : ''
                }
                ${
                  showReminderChip
                    ? `<span data-task-reminder-chip class="task-meta-item tabular-nums ${
                        task.completed ? 'opacity-55 line-through' : ''
                      }">${renderSfIconHtml('alarm', 'w-3 h-3')}<bdi dir="ltr">${toPersianDigits(reminderTime)}</bdi></span>`
                    : ''
                }
                ${
                  subs.length > 0
                    ? `<span data-task-subcount class="task-meta-item tabular-nums">${toPersianDigits(doneSubs)}/${toPersianDigits(subs.length)}</span>`
                    : ''
                }
                ${
                  isFocused
                    ? `<span data-task-focused-badge class="task-meta-item task-meta-focused">تمرکز فعال</span>`
                    : ''
                }
              </div>
            </div>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            ${moveToTodayBtn}
            <button
              type="button"
              data-action="focus-task"
              data-task-id="${escapeHtml(task.id)}"
              title="انتخاب برای تایمر تمرکز"
              aria-label="انتخاب برای تایمر تمرکز"
              class="task-card-focus-btn spring-btn cursor-pointer ${isFocused ? 'is-active' : ''}"
            >
              <svg width="16" height="16" class="w-4 h-4 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          </div>
        </div>
        ${subtasksHtml}
        ${
          hasSubprogress
            ? `<div class="task-subprogress-track" aria-hidden="true">
                <div class="task-subprogress-fill ${subProgressAllDone ? 'is-all-done' : ''}" style="transform: scaleX(${subProgressRatio.toFixed(4)})"></div>
              </div>`
            : ''
        }
      </article>
    </div>
  `;
}

/* ==================== منطق سوییچر نما و خط زمانی عمودی هوشمند (Phase 4 — Smart Daily Timeline) ==================== */
function parseTimeToMinutes(timeStr) {
  const norm = normalizeReminderTime(timeStr);
  if (!norm) return -1;
  const [hStr, mStr] = norm.split(':');
  return (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
}

function getCurrentClockMeta() {
  const now = new Date();
  const hh = now.getHours();
  const mm = now.getMinutes();
  const totalMins = hh * 60 + mm;
  const clockStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  return { totalMins, clockStr, key: `${getTodayKey()}_${clockStr}` };
}

function buildTimelineNowRowHtml(clockStr) {
  return `
    <div class="timeline-now-row" data-timeline-now-row aria-label="زمان فعلی">
      <span class="timeline-now-badge ltr">
        <span class="timeline-now-dot" aria-hidden="true"></span>
        <span data-timeline-now-time>${escapeHtml(toPersianDigits(clockStr))}</span>
      </span>
      <div class="timeline-now-track">
        <span class="timeline-now-label">الان</span>
        <span class="timeline-now-line" aria-hidden="true"></span>
      </div>
    </div>
  `;
}

function buildTimelineViewHtml(list, viewKey, useCssCascade) {
  const clockMeta = getCurrentClockMeta();
  const isToday = viewKey === 'today';
  const isYesterday = viewKey === 'yesterday';

  const timedEntries = [];
  const untimedTasks = [];

  list.forEach((task, origIdx) => {
    const mins = parseTimeToMinutes(task.reminderTime);
    if (mins >= 0) {
      timedEntries.push({ task, mins, origIdx });
    } else {
      untimedTasks.push(task);
    }
  });

  timedEntries.sort((a, b) => (a.mins !== b.mins ? a.mins - b.mins : a.origIdx - b.origIdx));

  const chunks = [];
  let cascadeCounter = 0;

  if (timedEntries.length > 0) {
    let nowInserted = false;
    const rowsHtml = [];

    timedEntries.forEach((entry, idx) => {
      const { task, mins } = entry;
      if (isToday && !nowInserted && mins > clockMeta.totalMins) {
        rowsHtml.push(buildTimelineNowRowHtml(clockMeta.clockStr));
        nowInserted = true;
      }

      const isFirst = idx === 0;
      const isLast = idx === timedEntries.length - 1;
      const isFocused = state.focusedTaskId === task.id;
      const isUrgent = Boolean(task.urgent && !task.completed);
      const isPast = isYesterday || (isToday && mins < clockMeta.totalMins);
      const rowClasses = [
        'timeline-row',
        isFirst ? 'is-first-timed' : '',
        isLast ? 'is-last-timed' : '',
        isFocused ? 'is-focused-slot' : '',
        isUrgent ? 'is-urgent-slot' : '',
        task.completed ? 'is-completed-slot' : '',
        isPast ? 'is-past-slot' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const timeLabel = normalizeReminderTime(task.reminderTime);
      const cardHtml = buildTaskCardHtml(task, viewKey, useCssCascade ? cascadeCounter : -1, {
        hideReminderChip: true,
      });
      cascadeCounter += 1;

      rowsHtml.push(`
        <div class="${rowClasses}" data-timeline-task-id="${escapeHtml(task.id)}">
          <div class="timeline-axis" aria-hidden="true">
            <span class="timeline-time-pill ltr">${escapeHtml(toPersianDigits(timeLabel))}</span>
            <span class="timeline-node"></span>
          </div>
          <div class="timeline-card-col">
            ${cardHtml}
          </div>
        </div>
      `);
    });

    if (isToday && !nowInserted) {
      rowsHtml.push(buildTimelineNowRowHtml(clockMeta.clockStr));
    }

    chunks.push(`<div class="timeline-stream">${rowsHtml.join('')}</div>`);
  } else {
    chunks.push(`
      <div class="timeline-no-timed-banner liquid-surface-fast p-3.5 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="ui-badge-icon w-8 h-8 rounded-xl bg-[#7fd5d8]/15 text-[#7fd5d8] inline-flex items-center justify-center shrink-0">
            ${renderSfIconHtml('alarm', 'w-4 h-4')}
          </span>
          <div class="min-w-0">
            <p class="text-xs font-extrabold text-white truncate">کاری با ساعت مشخص ثبت نشده</p>
            <p class="text-[10.5px] text-[#93a3a5] mt-0.5 leading-snug">برای چیدمان روی خط زمانی، هنگام ایجاد یا ویرایش کار «ساعت یادآور» تنظیم کن.</p>
          </div>
        </div>
        ${
          isToday
            ? `<span class="timeline-now-badge ltr shrink-0"><span class="timeline-now-dot" aria-hidden="true"></span><span>${escapeHtml(toPersianDigits(clockMeta.clockStr))}</span></span>`
            : ''
        }
      </div>
    `);
  }

  if (untimedTasks.length > 0) {
    const untimedCardsHtml = untimedTasks
      .map((task) => {
        const htmlStr = buildTaskCardHtml(task, viewKey, useCssCascade ? cascadeCounter : -1);
        cascadeCounter += 1;
        return htmlStr;
      })
      .join('');

    chunks.push(`
      <div class="timeline-unscheduled-section">
        <div class="timeline-section-header">
          <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#93a3a5] shrink-0">
            <span>بدون ساعت مشخص</span>
            <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/[0.07] text-[#93a3a5]">${toPersianDigits(untimedTasks.length)}</span>
          </span>
          <span class="timeline-section-divider" aria-hidden="true"></span>
        </div>
        <div class="timeline-unscheduled-list">${untimedCardsHtml}</div>
      </div>
    `);
  }

  return chunks.join('');
}

function syncTaskViewModeUI(options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const mode = state.taskViewMode === 'timeline' ? 'timeline' : 'list';
  state.taskViewMode = mode;

  const taskListEl = document.getElementById('task-list');
  if (taskListEl) {
    taskListEl.dataset.viewMode = mode;
  }

  document.querySelectorAll('.task-view-mode-btn').forEach((btn) => {
    const active = btn.dataset.taskViewMode === mode;
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('text-[#0b1617]', active);
    btn.classList.toggle('text-[#93a3a5]', !active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  const indicator = document.getElementById('task-view-mode-indicator');
  if (indicator && !fromScrub) {
    const idx = mode === 'timeline' ? 1 : 0;
    indicator.style.transform = `translate3d(${-idx * 100}%, 0, 0)`;
  }
}

function setTaskViewMode(nextMode, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const silent = Boolean(options.silent);
  const resolved = nextMode === 'timeline' ? 'timeline' : 'list';
  const changed = resolved !== state.taskViewMode;
  const oldIdx = state.taskViewMode === 'timeline' ? 1 : 0;
  const newIdx = resolved === 'timeline' ? 1 : 0;

  state.taskViewMode = resolved;
  syncTaskViewModeUI({ fromScrub });

  if (changed) {
    saveState();
    lastTimelineNowMinuteKey = getCurrentClockMeta().key;
    if (!fromScrub && !silent) {
      triggerBlobStretch(document.getElementById('task-view-mode-blob'), 1);
      playTactileSound('nav-step', newIdx - oldIdx);
      triggerHaptic(7);
    }
    renderTasks({ cascade: !fromScrub });
  }
}

function syncTimelineLiveNowIfNeeded() {
  if (state.taskViewMode !== 'timeline' || state.activeTab !== 'tasks') return;
  const curKey = getCurrentClockMeta().key;
  if (curKey !== lastTimelineNowMinuteKey) {
    lastTimelineNowMinuteKey = curKey;
    renderTasks({ cascade: false });
  }
}

function setTasksSearchOpen(isOpen, options = {}) {
  const wrap = document.getElementById('tasks-search-bar-wrap');
  const toggleBtn = document.getElementById('tasks-search-toggle-btn');
  const input = document.getElementById('search-tasks-input');
  const clearBtn = document.getElementById('clear-search-btn');
  if (!wrap) return;

  const open = Boolean(isOpen);
  wrap.classList.toggle('hidden', !open);
  if (toggleBtn) {
    toggleBtn.classList.toggle('is-active', open || Boolean(state.searchQuery.trim()));
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (open && options.focus !== false && input) {
    requestAnimationFrame(() => input.focus());
  } else if (!open && options.clearOnClose) {
    if (input) input.value = '';
    if (state.searchQuery) {
      state.searchQuery = '';
      renderTasks();
    }
    clearBtn?.classList.add('hidden');
    clearBtn?.classList.remove('flex');
    toggleBtn?.classList.remove('is-active');
  }
}

function syncTasksFilterActiveBadge() {
  const drawer = document.getElementById('tasks-filter-drawer-wrap');
  const toggleBtn = document.getElementById('tasks-filter-toggle-btn');
  const dot = document.getElementById('tasks-filter-active-dot');
  const hasActiveFilter = state.filter !== 'all' || state.folderFilter !== 'all';
  const isOpen = Boolean(drawer && !drawer.classList.contains('hidden'));
  if (dot) dot.classList.toggle('hidden', !hasActiveFilter);
  if (toggleBtn) {
    toggleBtn.classList.toggle('is-active', isOpen || hasActiveFilter);
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }
}

function setTasksFilterDrawerOpen(isOpen) {
  const drawer = document.getElementById('tasks-filter-drawer-wrap');
  if (!drawer) return;
  const open = Boolean(isOpen);
  drawer.classList.toggle('hidden', !open);
  drawer.classList.toggle('flex', open);
  syncTasksFilterActiveBadge();

  if (open) {
    requestAnimationFrame(() => {
      syncDynamicPillIndicator({
        barId: 'task-filter-pill-bar',
        indicatorId: 'task-filter-indicator',
        blobId: 'task-filter-indicator-blob',
        btnSelector: '.filter-chip',
        activeValue: state.filter,
        dataAttr: 'filter',
        animateStretch: false,
        fromScrub: true,
      });
    });
  }
}

function renderSingleDayChannel(viewKey, useCascade = false) {
  const channelEl = document.getElementById(`day-channel-${viewKey}`);
  if (!channelEl) return 0;

  const q = state.searchQuery.trim().toLowerCase();
  let list = getTasksForDayView(viewKey);

  if (state.filter === 'active') list = list.filter((t) => !t.completed);
  else if (state.filter === 'completed') list = list.filter((t) => t.completed);
  else if (state.filter === 'urgent') list = list.filter((t) => t.urgent);
  else if (state.filter === 'habit') list = list.filter((t) => t.isHabit);

  if (state.folderFilter !== 'all') {
    list = list.filter((t) => t.category === state.folderFilter);
  }

  if (q) {
    list = list.filter((t) => {
      const subMatch = Array.isArray(t.subtasks) && t.subtasks.some((s) => (s.title || '').toLowerCase().includes(q));
      return (
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        subMatch
      );
    });
  }

  if (state.autoSortCompleted) {
    list = [...list].sort((a, b) => Number(a.completed) - Number(b.completed));
  }

  if (list.length === 0) {
    const dayLabel = getDayViewMeta(viewKey).label;
    channelEl.innerHTML = `
      <div class="tasks-empty-state p-6 text-center flex flex-col items-center gap-2.5">
        <span class="ui-badge-icon w-10 h-10 rounded-xl bg-[#7fd5d8]/15 text-[#7fd5d8] inline-flex items-center justify-center">${renderSfIconHtml('leaf', 'w-5 h-5')}</span>
        <p class="text-xs font-semibold text-white">کاری برای «${dayLabel}» یافت نشد</p>
        <p class="text-[11px] text-[#93a3a5]">با دکمه + پایین صفحه یک کار جدید برای ${dayLabel} اضافه کن.</p>
        <button
          type="button"
          data-action="empty-add-task"
          data-day-view="${viewKey}"
          class="spring-btn mt-1 px-4 py-2 rounded-xl bg-[#7fd5d8] text-[#0b1617] text-xs font-semibold cursor-pointer"
        >
          + افزودن کار برای ${dayLabel}
        </button>
      </div>
    `;
  } else {
    const useCssCascade = useCascade && !hasFlowMotion();
    if (state.taskViewMode === 'timeline') {
      lastTimelineNowMinuteKey = getCurrentClockMeta().key;
      channelEl.innerHTML = buildTimelineViewHtml(list, viewKey, useCssCascade);
    } else {
      channelEl.innerHTML = list
        .map((task, idx) => buildTaskCardHtml(task, viewKey, useCssCascade ? idx : -1))
        .join('');
    }
  }

  dirtyDayChannels.delete(viewKey);
  return list.length;
}

function ensureDayChannelRendered(viewKey) {
  if (!viewKey) return;
  if (dirtyDayChannels.has(viewKey)) {
    renderSingleDayChannel(viewKey, false);
  }
}

function renderTasks(options = {}) {
  if (deferredTaskListRerenderTimer) {
    clearTimeout(deferredTaskListRerenderTimer);
    deferredTaskListRerenderTimer = null;
  }
  const useCascade = Boolean(options.cascade);
  const useFlip = Boolean(options.flip);
  const renderAll = Boolean(options.allChannels);
  const forceRender = Boolean(options.force);
  if (state.activeTab !== 'tasks' && !forceRender && !renderAll && hasInitializedApp) {
    dirtyDayChannels.add('yesterday');
    dirtyDayChannels.add('today');
    dirtyDayChannels.add('tomorrow');
    return;
  }
  const q = state.searchQuery.trim().toLowerCase();
  const activeKey = state.selectedDayView || 'today';
  let activeViewVisibleCount = 0;

  const firstRects = new Map();
  if (useFlip && state.activeGpuTier !== 'performance') {
    const activeChannel = document.getElementById(`day-channel-${activeKey}`);
    if (activeChannel) {
      activeChannel.querySelectorAll('.task-swipe-slot[data-slot-task-id]').forEach((slot) => {
        firstRects.set(slot.dataset.slotTaskId, slot.getBoundingClientRect().top);
      });
    }
  }

  ['yesterday', 'today', 'tomorrow'].forEach((viewKey) => {
    if (viewKey === activeKey) {
      activeViewVisibleCount = renderSingleDayChannel(viewKey, useCascade);
    } else if (renderAll) {
      renderSingleDayChannel(viewKey, false);
    } else {
      dirtyDayChannels.add(viewKey);
    }
  });

  const activeChannel = document.getElementById(`day-channel-${state.selectedDayView}`);
  if (firstRects.size > 0 && activeChannel) {
    const slots = activeChannel.querySelectorAll('.task-swipe-slot[data-slot-task-id]');
    const movedSlots = [];
    slots.forEach((slot) => {
      const prevTop = firstRects.get(slot.dataset.slotTaskId);
      if (typeof prevTop !== 'number') return;
      const deltaY = prevTop - slot.getBoundingClientRect().top;
      if (Math.abs(deltaY) >= 2 && Math.abs(deltaY) < 600) {
        slot.classList.add('is-flip-moving');
        movedSlots.push({ slot, deltaY });
      }
    });

    if (hasFlowMotion()) {
      window.FlowMotion.flipList(slots, firstRects);
      if (movedSlots.length > 0) {
        setTimeout(() => {
          movedSlots.forEach(({ slot }) => slot.classList.remove('is-flip-moving'));
        }, 480);
      }
    } else if (movedSlots.length > 0 && !isReducedMotionActive()) {
      const flipDur = Math.max(160, Math.round(280 * getMotionScaleFactor()));
      movedSlots.forEach(({ slot, deltaY }) => {
        if (typeof slot.animate === 'function') {
          const anim = slot.animate(
            [
              { transform: `translate3d(0, ${deltaY.toFixed(1)}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: flipDur,
              easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
              fill: 'none',
            }
          );
          const clearFlip = () => slot.classList.remove('is-flip-moving');
          anim.onfinish = clearFlip;
          anim.oncancel = clearFlip;
        } else {
          slot.style.transition = 'none';
          slot.style.transform = `translate3d(0, ${deltaY.toFixed(1)}px, 0)`;
          requestAnimationFrame(() => {
            slot.style.transition = `transform ${flipDur}ms cubic-bezier(0.23, 1, 0.32, 1)`;
            slot.style.transform = 'translate3d(0, 0, 0)';
            setTimeout(() => {
              slot.classList.remove('is-flip-moving');
              slot.style.transition = '';
              slot.style.transform = '';
            }, flipDur + 30);
          });
        }
      });
    } else if (movedSlots.length > 0) {
      movedSlots.forEach(({ slot }) => slot.classList.remove('is-flip-moving'));
    }
  } else if (useCascade && activeChannel && hasFlowMotion()) {
    window.FlowMotion.cascadeList(activeChannel, {
      selector: '.task-swipe-slot[data-slot-task-id]',
    });
  }

  const currentViewTasks = getTasksForDayView(state.selectedDayView);
  const panelCountEl = document.getElementById('tasks-panel-count');
  if (panelCountEl) {
    const isFiltered = state.filter !== 'all' || state.folderFilter !== 'all' || Boolean(q);
    panelCountEl.textContent = isFiltered
      ? `${toPersianDigits(activeViewVisibleCount)}/${toPersianDigits(currentViewTasks.length)}`
      : toPersianDigits(currentViewTasks.length);
  }

  const hasCompleted = currentViewTasks.some((t) => t.completed && !t.isHabit);
  const clearBtn = document.getElementById('clear-completed-btn');
  if (clearBtn) {
    clearBtn.classList.toggle('opacity-0', !hasCompleted);
    clearBtn.classList.toggle('pointer-events-none', !hasCompleted);
  }
}

function setupTaskListDelegation() {
  const taskListEl = document.getElementById('task-list');
  if (!taskListEl) return;

  taskListEl.addEventListener('animationend', (e) => {
    if (e.animationName === 'taskCardOrganicEnter') {
      const slot = e.target.closest('.task-swipe-slot');
      if (slot) {
        slot.classList.remove('is-cascade-enter');
        slot.removeAttribute('data-stagger-rank');
      }
      return;
    }
    if (e.animationName === 'checkPopSpring' || e.animationName === 'checkRingBurstGpu') {
      const checkEl = e.target.closest('.check-circle, .subtask-check');
      if (checkEl && e.animationName !== 'checkPopSpring') {
        checkEl.classList.remove('is-just-checked');
      }
      return;
    }
    if (e.animationName === 'taskCardCompleteSettle') {
      const cardEl = e.target.closest('.task-card');
      if (cardEl) cardEl.classList.remove('is-task-completing');
    }
  });

  let activeSpotCard = null;
  let spotRafPending = false;
  let pendingSpotCard = null;
  let pendingSpotX = 0;
  let pendingSpotY = 0;

  const updateCardSpecularSpot = (card, clientX, clientY) => {
    if (!card || state.activeGpuTier === 'performance') return;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
    card.style.setProperty('--touch-x', `${relX.toFixed(1)}px`);
    card.style.setProperty('--touch-y', `${relY.toFixed(1)}px`);
    if (activeSpotCard && activeSpotCard !== card) {
      activeSpotCard.classList.remove('is-pointer-active');
    }
    activeSpotCard = card;
    card.classList.add('is-pointer-active');
  };

  const clearCardSpecularSpot = () => {
    spotRafPending = false;
    pendingSpotCard = null;
    if (activeSpotCard) {
      activeSpotCard.classList.remove('is-pointer-active');
      activeSpotCard = null;
    }
  };

  taskListEl.addEventListener(
    'pointerdown',
    (e) => {
      const card = e.target.closest('.task-card');
      if (card) updateCardSpecularSpot(card, e.clientX, e.clientY);
    },
    { passive: true }
  );

  taskListEl.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const card = e.target.closest('.task-card');
      if (!card) {
        clearCardSpecularSpot();
        return;
      }
      pendingSpotCard = card;
      pendingSpotX = e.clientX;
      pendingSpotY = e.clientY;
      if (!spotRafPending) {
        spotRafPending = true;
        requestAnimationFrame(() => {
          spotRafPending = false;
          if (pendingSpotCard) {
            updateCardSpecularSpot(pendingSpotCard, pendingSpotX, pendingSpotY);
          }
        });
      }
    },
    { passive: true }
  );

  taskListEl.addEventListener('pointerup', clearCardSpecularSpot, { passive: true });
  taskListEl.addEventListener('pointercancel', clearCardSpecularSpot, { passive: true });
  taskListEl.addEventListener('pointerleave', clearCardSpecularSpot, { passive: true });

  taskListEl.addEventListener('click', (e) => {
    if (suppressNextCardClick) {
      suppressNextCardClick = false;
      return;
    }

    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const action = actionBtn.dataset.action;
      const taskId = actionBtn.dataset.taskId;
      const dayView = actionBtn.dataset.dayView || state.selectedDayView;
      const parentCard = actionBtn.closest('.task-card');

      if (action === 'toggle-task') {
        toggleTask(taskId, false, dayView);
      } else if (action === 'toggle-subtask') {
        toggleSubtask(taskId, actionBtn.dataset.subId, false, dayView);
      } else if (action === 'focus-task') {
        setFocusedTask(taskId);
      } else if (action === 'edit-task') {
        if (window.innerWidth >= 1024) {
          openDesktopInspector(taskId);
        } else {
          openTaskEditModal(taskId, dayView, parentCard);
        }
      } else if (action === 'delete-task') {
        deleteTask(taskId);
      } else if (action === 'move-today') {
        const task = state.tasks.find((t) => t.id === taskId);
        if (task) {
          task.scheduledDate = getTodayKey();
          scheduleTaskReminderNotification(task);
          saveState();
          renderTasks({ flip: true });
          updateFocusUI();
          syncDailyStreakReminderNotification(true, false);
          playTactileSound('pop');
          triggerIslandToast('☀️', 'کار به برنامه امروز منتقل شد');
        }
      } else if (action === 'empty-add-task') {
        openTaskComposer(dayView, actionBtn);
      }
      return;
    }

    const card = e.target.closest('.task-card');
    if (card && card.dataset.taskId) {
      const cardDayView = card.dataset.dayView || state.selectedDayView;
      if (window.innerWidth >= 1024) {
        openDesktopInspector(card.dataset.taskId);
      } else {
        openTaskEditModal(card.dataset.taskId, cardDayView, card);
      }
    }
  });

  /* سوایپ فیزیکی ۱:۱ روی کارت کار (Phase 2-2B: Velocity-Seeded WAAPI Spring + Linked Backdrop + Interruptible Mid-Flight Grab) */
  const cardSwipeAnims = new WeakMap();
  let swipePointerId = null;
  let swipeSlot = null;
  let swipeCard = null;
  let swipeBackdrop = null;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeBaseOffsetX = 0;
  let swipeDx = 0;
  let swipeSamples = [];
  let isSwiping = false;
  let swipeDetentCrossed = false;

  const stopCardSwipeAnim = (card, slot = null) => {
    const prev = cardSwipeAnims.get(card);
    if (prev) {
      try {
        prev.onfinish = null;
        prev.oncancel = null;
        prev.cancel();
      } catch (e) {}
      cardSwipeAnims.delete(card);
    }
    if (slot) slot.classList.remove('is-swipe-settling');
  };

  const computeSwipeVelocityPxPerSec = () => {
    if (swipeSamples.length < 2) return 0;
    const newest = swipeSamples[swipeSamples.length - 1];
    let oldest = swipeSamples[0];
    for (let i = swipeSamples.length - 2; i >= 0; i--) {
      if (newest.t - swipeSamples[i].t >= 40) {
        oldest = swipeSamples[i];
        break;
      }
    }
    const dt = Math.max(8, newest.t - oldest.t);
    return ((newest.x - oldest.x) / dt) * 1000;
  };

  /* شبیه‌سازی فنر میرا با سرعت رهاسازی واقعی انگشت برای اجرا روی ترد کامپوزیتور GPU */
  const buildVelocitySpringFrames = (fromX, targetX, velocityPxPerSec, { stiffness = 340, damping = 28 } = {}) => {
    const dt = 0.005;
    const maxSteps = 92;
    let x = fromX;
    let v = Math.max(-2200, Math.min(2200, velocityPxPerSec));
    const trace = [x];
    let settledStep = maxSteps;

    for (let s = 1; s <= maxSteps; s++) {
      const a = -stiffness * (x - targetX) - damping * v;
      v += a * dt;
      x += v * dt;
      trace.push(x);
      if (s > 16 && Math.abs(x - targetX) < 0.25 && Math.abs(v) < 4) {
        settledStep = s;
        break;
      }
    }

    const duration = Math.max(150, Math.min(420, Math.round(settledStep * dt * 1000 * getMotionScaleFactor())));
    const samples = 20;
    const frames = new Array(samples);
    for (let i = 0; i < samples; i++) {
      const u = i / (samples - 1);
      const idx = i === samples - 1 ? settledStep : Math.min(settledStep, Math.round(u * settledStep));
      const val = i === samples - 1 ? targetX : trace[idx];
      frames[i] = {
        offset: i === samples - 1 ? 1 : Number(u.toFixed(4)),
        transform: `translate3d(${val.toFixed(2)}px, 0, 0)`,
      };
    }
    return { duration, frames };
  };

  const runCardSwipeSpring = (card, slot, backdrop, fromX, targetX, velX, options = {}) => {
    if (!card) return;
    stopCardSwipeAnim(card, slot);

    const onDone = typeof options.onComplete === 'function' ? options.onComplete : null;
    const reduced = isReducedMotionActive();
    const supportsWaapi = typeof card.animate === 'function';

    if (backdrop) {
      backdrop.style.opacity = '';
    }

    if (!supportsWaapi || reduced) {
      card.style.transition = reduced ? 'transform 130ms ease-out' : 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)';
      card.style.transform = `translate3d(${targetX}px, 0, 0)`;
      setTimeout(() => {
        if (swipeCard !== card) {
          card.style.transition = '';
          if (targetX === 0) card.style.transform = '';
          slot?.classList.remove('is-swipe-settling');
          if (onDone) onDone();
        }
      }, reduced ? 135 : 230);
      return;
    }

    const { duration, frames } = buildVelocitySpringFrames(fromX, targetX, velX, {
      stiffness: options.stiffness || 340,
      damping: options.damping || 27,
    });

    slot?.classList.add('is-swipe-settling');
    card.style.transition = '';
    card.style.transform = '';

    const anim = card.animate(frames, {
      duration,
      easing: 'linear',
      fill: targetX === 0 ? 'none' : 'forwards',
    });
    cardSwipeAnims.set(card, anim);

    const finalize = () => {
      if (cardSwipeAnims.get(card) === anim) {
        cardSwipeAnims.delete(card);
      }
      slot?.classList.remove('is-swipe-settling');
      if (targetX === 0) {
        card.style.transform = '';
      }
      if (onDone) onDone();
    };
    anim.onfinish = finalize;
    anim.oncancel = () => {
      if (cardSwipeAnims.get(card) === anim) {
        cardSwipeAnims.delete(card);
      }
      slot?.classList.remove('is-swipe-settling');
    };
  };

  taskListEl.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' || swipePointerId !== null) return;
      if (e.clientX <= 34 || e.clientX >= window.innerWidth - 34) return;
      if (e.target.closest('button, input, a')) return;
      const slot = e.target.closest('.task-swipe-slot');
      const card = slot?.querySelector('.task-card');
      if (!slot || !card) return;

      /* قطع‌پذیری لحظه‌ای: خواندن مختصات زنده روی ترد کامپوزیتور قبل از لغو فنر بازگشت */
      let liveX = 0;
      try {
        const mat = new DOMMatrixReadOnly(getComputedStyle(card).transform);
        if (Number.isFinite(mat.m41)) liveX = mat.m41;
      } catch (err) {}
      stopCardSwipeAnim(card, slot);
      card.style.transition = 'none';
      if (Math.abs(liveX) > 0.5) {
        card.style.transform = `translate3d(${liveX.toFixed(1)}px, 0, 0)`;
      }

      swipePointerId = e.pointerId;
      swipeSlot = slot;
      swipeCard = card;
      swipeBackdrop = slot.querySelector('.task-swipe-backdrop');
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      swipeBaseOffsetX = liveX;
      swipeDx = liveX;
      swipeSamples = [{ x: e.clientX, t: performance.now() }];
      isSwiping = Math.abs(liveX) > 4;
      swipeDetentCrossed = Math.abs(liveX) > 54;
    },
    { passive: true }
  );

  taskListEl.addEventListener(
    'pointermove',
    (e) => {
      if (!swipeCard || e.pointerId !== swipePointerId) return;
      const rawDx = e.clientX - swipeStartX + swipeBaseOffsetX;
      const dy = e.clientY - swipeStartY;

      if (!isSwiping) {
        if (Math.abs(dy) > Math.abs(rawDx) * 1.15 && Math.abs(dy) > 8) {
          swipePointerId = null;
          swipeCard = null;
          swipeSlot = null;
          swipeBackdrop = null;
          return;
        }
        if (Math.abs(rawDx) < 10) return;
        isSwiping = true;
        suppressNextCardClick = true;
        swipeSlot.classList.add('is-actively-swiping');
        try {
          swipeCard.setPointerCapture(e.pointerId);
        } catch (err) {}
      }

      const now = performance.now();
      swipeSamples.push({ x: e.clientX, t: now });
      if (swipeSamples.length > 6) swipeSamples.shift();

      /* پیگیری دقیق ۱:۱ تا ۱۰۴px و مقاومت لاستیکی نرم (Rubber-Band) پس از آن */
      const maxDirect = 104;
      if (Math.abs(rawDx) <= maxDirect) {
        swipeDx = rawDx;
      } else {
        const sign = rawDx < 0 ? -1 : 1;
        swipeDx = sign * (maxDirect + computeIosRubberBand(Math.abs(rawDx) - maxDirect, 42));
      }

      swipeCard.style.transform = `translate3d(${swipeDx.toFixed(1)}px, 0, 0)`;

      /* اتصال پیوسته شفافیت پس‌زمینه به مسافت کشیدن انگشت (Linked Progress Value) */
      if (swipeBackdrop) {
        const progress = Math.min(1, Math.abs(swipeDx) / 72);
        swipeBackdrop.style.opacity = progress.toFixed(3);
      }

      const crossed = Math.abs(swipeDx) > 54;
      if (crossed !== swipeDetentCrossed) {
        swipeDetentCrossed = crossed;
        if (crossed) triggerHaptic(6);
      }
      swipeSlot.classList.toggle('is-swiping-complete', swipeDx > 48);
      swipeSlot.classList.toggle('is-swiping-delete', swipeDx < -48);
    },
    { passive: true }
  );

  const finishCardSwipe = (e) => {
    if (!swipeCard || !swipeSlot) return;
    if (e && e.pointerId !== undefined && e.pointerId !== swipePointerId) return;

    const card = swipeCard;
    const slot = swipeSlot;
    const backdrop = swipeBackdrop;
    const taskId = card.dataset.taskId;
    const dayView = card.dataset.dayView || state.selectedDayView;
    const dx = swipeDx;
    const velX = computeSwipeVelocityPxPerSec();
    const pointerIdToRelease = swipePointerId;
    const wasSwiping = isSwiping;

    swipePointerId = null;
    swipeCard = null;
    swipeSlot = null;
    swipeBackdrop = null;
    swipeSamples = [];
    isSwiping = false;

    try {
      if (pointerIdToRelease !== null && card.hasPointerCapture(pointerIdToRelease)) {
        card.releasePointerCapture(pointerIdToRelease);
      }
    } catch (err) {}

    slot.classList.remove('is-actively-swiping', 'is-swiping-complete', 'is-swiping-delete');

    if (wasSwiping) {
      const triggerComplete = (dx > 76 || (velX > 480 && dx > 28)) && taskId;
      const triggerDelete = (dx < -76 || (velX < -480 && dx < -28)) && taskId;

      if (triggerComplete) {
        /* بازگشت ابریشمی کارت از نقطه رهاسازی به ۰ همراه با اجرای هم‌زمان تیک چندمرحله‌ای */
        runCardSwipeSpring(card, slot, backdrop, dx, 0, Math.min(0, velX * 0.45), {
          stiffness: 380,
          damping: 38,
        });
        toggleTask(taskId, false, dayView);
      } else if (triggerDelete) {
        if (isReducedMotionActive()) {
          if (backdrop) backdrop.style.opacity = '';
          card.style.transition = '';
          card.style.transform = '';
          deleteTask(taskId);
        } else {
          const exitTargetX = -Math.max(240, card.offsetWidth || 320);
          runCardSwipeSpring(card, slot, backdrop, dx, exitTargetX, Math.min(-600, velX), {
            stiffness: 320,
            damping: 36,
            onComplete: () => deleteTask(taskId),
          });
        }
      } else {
        /* بازگشت فنری با حفظ مومنتوم واقعی انگشت (سختی بالا + جهش بسیار ظریف فیزیکی) */
        runCardSwipeSpring(card, slot, backdrop, dx, 0, velX, {
          stiffness: 340,
          damping: 26,
        });
      }
      setTimeout(() => {
        suppressNextCardClick = false;
      }, 90);
    } else {
      if (backdrop) backdrop.style.opacity = '';
      card.style.transition = '';
      card.style.transform = '';
    }
  };

  taskListEl.addEventListener('pointerup', finishCardSwipe);
  taskListEl.addEventListener('pointercancel', finishCardSwipe);

  /* پشتیبانی از Drag & Drop برای مرتب‌سازی کارها در دسکتاپ */
  taskListEl.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.task-card');
    if (!card) return;
    draggedTaskId = card.dataset.taskId;
    card.classList.add('is-dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', draggedTaskId);
    }
  });

  taskListEl.addEventListener('dragend', () => {
    draggedTaskId = null;
    taskListEl.querySelectorAll('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
    taskListEl.querySelectorAll('.drag-over-top, .drag-over-bottom').forEach((el) =>
      el.classList.remove('drag-over-top', 'drag-over-bottom')
    );
  });

  taskListEl.addEventListener('dragover', (e) => {
    if (!draggedTaskId) return;
    const slot = e.target.closest('.task-swipe-slot');
    if (!slot || slot.dataset.slotTaskId === draggedTaskId) return;
    e.preventDefault();
    const rect = slot.getBoundingClientRect();
    const isTop = e.clientY < rect.top + rect.height / 2;
    slot.classList.toggle('drag-over-top', isTop);
    slot.classList.toggle('drag-over-bottom', !isTop);
  });

  taskListEl.addEventListener('dragleave', (e) => {
    const slot = e.target.closest('.task-swipe-slot');
    slot?.classList.remove('drag-over-top', 'drag-over-bottom');
  });

  // باگ ۱۵: محاسبه دقیق جایگاه درج بر اساس نیمه بالایی یا پایینی کارت هدف و احترام به حالت مرتب‌سازی خودکار
  taskListEl.addEventListener('drop', (e) => {
    if (!draggedTaskId) return;
    const slot = e.target.closest('.task-swipe-slot');
    if (!slot) return;
    e.preventDefault();
    const targetId = slot.dataset.slotTaskId;
    const rect = slot.getBoundingClientRect();
    const dropAfter = e.clientY >= rect.top + rect.height / 2;
    slot.classList.remove('drag-over-top', 'drag-over-bottom');
    if (!targetId || targetId === draggedTaskId) return;

    const fromIdx = state.tasks.findIndex((t) => t.id === draggedTaskId);
    const toIdx = state.tasks.findIndex((t) => t.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    if (
      state.autoSortCompleted &&
      Boolean(state.tasks[fromIdx].completed) !== Boolean(state.tasks[toIdx].completed)
    ) {
      return;
    }

    const [moved] = state.tasks.splice(fromIdx, 1);
    let insertIdx = toIdx;
    if (fromIdx < toIdx) {
      insertIdx = dropAfter ? toIdx : toIdx - 1;
    } else {
      insertIdx = dropAfter ? toIdx + 1 : toIdx;
    }
    insertIdx = Math.max(0, Math.min(state.tasks.length, insertIdx));
    state.tasks.splice(insertIdx, 0, moved);
    saveState();
    renderTasks({ flip: true });
    playTactileSound('pop');
  });
}

function addTask(title, options = {}) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return;

  let dayView = options.dayView || state.selectedDayView || 'today';
  const isHabit = Boolean(options.isHabit);
  let reminderTime = normalizeReminderTime(options.reminderTime);
  let autoShiftedToTomorrow = false;

  if (reminderTime && !isHabit) {
    if (dayView === 'yesterday') {
      reminderTime = '';
    } else if (dayView === 'today' && hasTodayTimePassed(reminderTime)) {
      dayView = 'tomorrow';
      autoShiftedToTomorrow = true;
    }
  }

  const scheduledDate = isHabit ? getTodayKey() : getDayKeyForView(dayView);
  const rawSubs = Array.isArray(options.subtasks) ? options.subtasks : [];

  const newTask = {
    id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    description: String(options.description || '').trim(),
    category: options.category || state.selectedCategory || 'شخصی',
    urgent: Boolean(options.urgent),
    isHabit,
    reminderTime,
    autoCompleteSubtasks: options.autoCompleteSubtasks !== false,
    completed: false,
    scheduledDate,
    habitHistory: isHabit ? {} : undefined,
    subtasks: rawSubs.map((st, idx) => ({
      id: `sub_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      title: typeof st === 'string' ? st : String(st.title || '').trim(),
      completed: false,
    })),
    createdAt: Date.now(),
  };

  state.tasks.unshift(newTask);
  if (!state.focusedTaskId && scheduledDate === getTodayKey()) {
    state.focusedTaskId = newTask.id;
  }

  const reminderScheduled = scheduleTaskReminderNotification(newTask);
  saveState();
  renderTasks({ flip: true });

  // باگ ۵: هدایت خودکار به تب امروز هنگام ساخت عادت در تب دیروز تا کاربر کار ساخته‌شده را ببیند
  if (isHabit && state.selectedDayView === 'yesterday') {
    setSelectedDayView('today');
  } else if (!isHabit && state.selectedDayView !== dayView) {
    setSelectedDayView(dayView);
  } else {
    updateHeaderAndProgress();
  }

  updateFocusUI();
  syncDailyStreakReminderNotification(true, false);
  if (state.activeTab === 'stats') renderSecondaryTabViews();
  playTactileSound('complete');

  if (autoShiftedToTomorrow && reminderScheduled) {
    triggerIslandToast('🌅', `«${cleanTitle}» برای فردا ساعت ${toPersianDigits(reminderTime)} تنظیم شد`);
  } else if (reminderTime && reminderScheduled) {
    triggerIslandToast('⏰', `«${cleanTitle}» با یادآور ${toPersianDigits(reminderTime)} ثبت شد`);
  } else {
    triggerIslandToast('✨', `«${cleanTitle}» اضافه شد`);
  }
}

/* به‌روزرسانی سبک دکمه «پاک‌سازی انجام‌شده‌ها» و dirty-flag کانال‌های غیرفعال بدون بازسازی کل DOM */
function syncTaskToolbarCompletionState(activeDayView) {
  ['yesterday', 'today', 'tomorrow'].forEach((k) => {
    if (k !== activeDayView) dirtyDayChannels.add(k);
  });
  const currentViewTasks = getTasksForDayView(state.selectedDayView);
  const hasCompleted = currentViewTasks.some((t) => t.completed && !t.isHabit);
  const clearBtn = document.getElementById('clear-completed-btn');
  if (clearBtn) {
    clearBtn.classList.toggle('opacity-0', !hasCompleted);
    clearBtn.classList.toggle('pointer-events-none', !hasCompleted);
  }
}

/* انتقال بی‌درز هایلایت کارت متمرکز روی DOM زنده (صفر بازسازی innerHTML هنگام تغییر تمرکز بعد از تیک) */
function syncFocusedTaskCardDom(dayView, prevFocusedId, nextFocusedId) {
  if (prevFocusedId === nextFocusedId) return;
  const channelEl = document.getElementById(`day-channel-${dayView}`);
  if (!channelEl) return;

  const updateOne = (id, isFocused) => {
    if (!id) return;
    const escId = CSS.escape ? CSS.escape(id) : id;
    const card = channelEl.querySelector(`.task-card[data-task-id="${escId}"]`);
    if (!card) return;
    card.classList.toggle('is-focused-card', isFocused);
    card.classList.toggle('border-[#7fd5d8]/45', isFocused);
    card.querySelector('[data-action="focus-task"]')?.classList.toggle('is-active', isFocused);
    card.closest('.timeline-row')?.classList.toggle('is-focused-slot', isFocused);

    const metaStrip = card.querySelector('.task-meta-strip');
    if (metaStrip) {
      const existingBadge = metaStrip.querySelector('[data-task-focused-badge], .task-meta-focused');
      if (isFocused && !existingBadge) {
        const badge = document.createElement('span');
        badge.setAttribute('data-task-focused-badge', '');
        badge.className = 'task-meta-item task-meta-focused';
        badge.textContent = 'تمرکز فعال';
        metaStrip.appendChild(badge);
      } else if (!isFocused && existingBadge) {
        existingBadge.remove();
      }
    }
  };

  updateOne(prevFocusedId, false);
  updateOne(nextFocusedId, true);
}

/* اعمال فوری جلوه بصری تیک‌خوردن چندمرحله‌ای روی DOM زنده (Phase 2-2B: Check Pop + GPU Ring Burst + 55ms Strikethrough — Zero Reflow) */
function applyChoreographedCardCompletionVisual(task, dayView, isCompleted) {
  const taskId = typeof task === 'string' ? task : task?.id;
  if (!taskId) return false;
  const channelEl = document.getElementById(`day-channel-${dayView}`);
  const card = channelEl?.querySelector(`.task-card[data-task-id="${CSS.escape ? CSS.escape(taskId) : taskId}"]`);
  if (!card) return false;

  const checkBtn = card.querySelector('.check-circle');
  const titleSpan = card.querySelector('.task-title-text');
  const titleHeading = card.querySelector('h3');
  const reminderChip = card.querySelector('[data-task-reminder-chip]');
  const reduced = isReducedMotionActive();

  if (checkBtn) {
    checkBtn.classList.toggle('checked', isCompleted);
    checkBtn.classList.remove('is-just-checked');
    checkBtn.innerHTML = isCompleted
      ? `<svg class="w-3.5 h-3.5 text-[#0b1617]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path${
          reduced ? '' : ' class="check-stroke-anim"'
        } stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>`
      : '';
    if (isCompleted && !reduced) {
      requestAnimationFrame(() => {
        checkBtn.classList.add('is-just-checked');
      });
      setTimeout(() => {
        checkBtn.classList.remove('is-just-checked');
      }, Math.round(440 * getMotionScaleFactor()));
    }
  }

  if (titleSpan) {
    titleSpan.classList.toggle('is-completed-title', isCompleted);
  }
  if (titleHeading) {
    titleHeading.classList.toggle('text-[#7d8e90]', isCompleted);
    titleHeading.classList.toggle('text-white', !isCompleted);
  }
  if (reminderChip) {
    reminderChip.classList.toggle('opacity-55', isCompleted);
    reminderChip.classList.toggle('line-through', isCompleted);
  }

  card.classList.toggle('is-completed-card', isCompleted);
  if (task && typeof task === 'object') {
    card.classList.toggle('is-urgent-card', Boolean(task.urgent && !isCompleted));
  }

  const parentTimelineRow = card.closest('.timeline-row');
  if (parentTimelineRow) {
    parentTimelineRow.classList.toggle('is-completed-slot', isCompleted);
    if (task && typeof task === 'object') {
      parentTimelineRow.classList.toggle('is-urgent-slot', Boolean(task.urgent && !isCompleted));
    }
  }

  if (isCompleted && !reduced) {
    card.classList.remove('is-task-completing');
    requestAnimationFrame(() => {
      card.classList.add('is-task-completing');
    });
    setTimeout(() => {
      card.classList.remove('is-task-completing');
    }, Math.round(320 * getMotionScaleFactor()));
    if (hasFlowMotion()) {
      window.FlowMotion.checkBurst(checkBtn, card);
    }
  }
  return true;
}

/* اعمال فوری تیک زیرکار و حرکت روان نوار پیشرفت پایینی کارت بدون تخریب DOM */
function applySubtaskToggleVisual(task, subtaskId, dayView, isSubCompleted, doneSubsCount, totalSubsCount) {
  const channelEl = document.getElementById(`day-channel-${dayView}`);
  if (!channelEl) return false;
  const escTask = CSS.escape ? CSS.escape(task.id) : task.id;
  const escSub = CSS.escape ? CSS.escape(subtaskId) : subtaskId;
  const card = channelEl.querySelector(`.task-card[data-task-id="${escTask}"]`);
  if (!card) return false;

  const subBtn = card.querySelector(`[data-action="toggle-subtask"][data-sub-id="${escSub}"]`);
  if (!subBtn) return false;

  const checkBox = subBtn.querySelector('.subtask-check');
  const titleEl = subBtn.querySelector('[data-sub-title]');
  const reduced = isReducedMotionActive();

  if (checkBox) {
    checkBox.classList.toggle('checked', isSubCompleted);
    checkBox.classList.remove('is-just-checked');
    checkBox.innerHTML = isSubCompleted
      ? `<svg class="w-3 h-3 text-[#0b1617]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path${
          reduced ? '' : ' class="check-stroke-anim"'
        } stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>`
      : '';
    if (isSubCompleted && !reduced) {
      requestAnimationFrame(() => {
        checkBox.classList.add('is-just-checked');
      });
      setTimeout(() => {
        checkBox.classList.remove('is-just-checked');
      }, Math.round(340 * getMotionScaleFactor()));
    }
  }

  if (titleEl) {
    titleEl.classList.toggle('line-through', isSubCompleted);
    titleEl.classList.toggle('text-[#7d8e90]', isSubCompleted);
    titleEl.classList.toggle('text-slate-200', !isSubCompleted);
  }

  const counterEl = card.querySelector('[data-task-subcount]');
  if (counterEl) {
    counterEl.textContent = `${toPersianDigits(doneSubsCount)}/${toPersianDigits(totalSubsCount)}`;
  }

  const barFill = card.querySelector('.task-subprogress-fill');
  if (barFill && totalSubsCount > 0) {
    const ratio = Math.max(0, Math.min(1, doneSubsCount / totalSubsCount));
    barFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    barFill.classList.toggle('is-all-done', doneSubsCount === totalSubsCount);
  }

  return true;
}

function scheduleDeferredTaskListRerender(useFlip = true) {
  if (deferredTaskListRerenderTimer) {
    clearTimeout(deferredTaskListRerenderTimer);
    deferredTaskListRerenderTimer = null;
  }
  const delayMs = isReducedMotionActive() ? 40 : Math.round(285 * getMotionScaleFactor());
  deferredTaskListRerenderTimer = setTimeout(() => {
    deferredTaskListRerenderTimer = null;
    renderTasks({ flip: useFlip });
  }, delayMs);
}

function toggleTask(taskId, silent = false, dayView = state.selectedDayView) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  const todayKey = getTodayKey();
  const targetDayKey = getDayKeyForView(dayView);
  const prevFocusedId = state.focusedTaskId;
  let nextCompleted = false;

  if (task.isHabit && targetDayKey !== todayKey) {
    if (!task.habitHistory || typeof task.habitHistory !== 'object') {
      task.habitHistory = {};
    }
    const prevRec = task.habitHistory[targetDayKey] || { completed: false, doneSubIds: [] };
    nextCompleted = !prevRec.completed;
    task.habitHistory[targetDayKey] = {
      completed: nextCompleted,
      doneSubIds: nextCompleted ? (task.subtasks || []).map((s) => s.id) : [],
    };
  } else {
    nextCompleted = !task.completed;
    task.completed = nextCompleted;
    if (task.isHabit) {
      syncHabitDaySnapshot(task, todayKey);
    }
  }

  scheduleTaskReminderNotification(task);

  // باگ ۵ و ۴: تغییر تسک متمرکز فقط هنگام تکمیل کار در روز مربوط به خودش (نه تیک زدن سابقه دیروز/فردای یک عادت)
  const isEffectiveFocusDay = !task.isHabit || targetDayKey === todayKey;
  if (nextCompleted && state.focusedTaskId === task.id && isEffectiveFocusDay) {
    advanceSmartFocusTask(false);
  }

  const updatedLiveCard = applyChoreographedCardCompletionVisual(task, dayView, nextCompleted);
  if (updatedLiveCard) {
    syncFocusedTaskCardDom(dayView, prevFocusedId, state.focusedTaskId);
    syncTaskToolbarCompletionState(dayView);
  }

  saveState();
  updateFocusUI();
  syncDailyStreakReminderNotification(true, false);
  if (state.inspectedTaskId === task.id) renderDesktopInspector();
  if (state.activeTab === 'stats') renderSecondaryTabViews();

  if (!silent) {
    if (nextCompleted) {
      playTactileSound('complete');
      triggerHaptic(12);
      spawnCelebrationSparkles();
      triggerIslandToast('✅', `«${task.title}» انجام شد`);
    } else {
      playTactileSound('pop');
    }
  }

  const filterHidesItem = state.filter === 'active' || state.filter === 'completed';
  const needsListReorderOrExit =
    !updatedLiveCard ||
    dayView !== state.selectedDayView ||
    Boolean(state.autoSortCompleted) ||
    filterHidesItem;

  if (needsListReorderOrExit) {
    if (updatedLiveCard && dayView === state.selectedDayView) {
      scheduleDeferredTaskListRerender(true);
    } else {
      renderTasks({ flip: Boolean(state.autoSortCompleted) });
    }
  }
}

function toggleSubtask(taskId, subtaskId, silent = false, dayView = state.selectedDayView) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task || !Array.isArray(task.subtasks)) return;

  const todayKey = getTodayKey();
  const targetDayKey = getDayKeyForView(dayView);
  const prevFocusedId = state.focusedTaskId;
  const isHistoricHabit = Boolean(task.isHabit && targetDayKey !== todayKey);
  const wasCompleted = isHistoricHabit
    ? Boolean(task.habitHistory?.[targetDayKey]?.completed)
    : Boolean(task.completed);

  let isSubCompleted = false;
  let isParentCompleted = wasCompleted;
  let doneSubsCount = 0;
  const totalSubsCount = task.subtasks.length;

  if (isHistoricHabit) {
    if (!task.habitHistory || typeof task.habitHistory !== 'object') {
      task.habitHistory = {};
    }
    const rec = task.habitHistory[targetDayKey] || { completed: false, doneSubIds: [] };
    const set = new Set(rec.doneSubIds || []);
    if (set.has(subtaskId)) {
      set.delete(subtaskId);
      isSubCompleted = false;
    } else {
      set.add(subtaskId);
      isSubCompleted = true;
    }
    doneSubsCount = task.subtasks.filter((s) => set.has(s.id)).length;
    const allDone = totalSubsCount > 0 && doneSubsCount === totalSubsCount;
    isParentCompleted = task.autoCompleteSubtasks !== false ? allDone : Boolean(rec.completed);
    task.habitHistory[targetDayKey] = {
      completed: isParentCompleted,
      doneSubIds: Array.from(set),
    };
  } else {
    const sub = task.subtasks.find((s) => s.id === subtaskId);
    if (!sub) return;
    sub.completed = !sub.completed;
    isSubCompleted = sub.completed;
    doneSubsCount = task.subtasks.filter((s) => s.completed).length;

    if (task.autoCompleteSubtasks !== false && totalSubsCount > 0) {
      const allDone = doneSubsCount === totalSubsCount;
      if (allDone && !task.completed) {
        task.completed = true;
        scheduleTaskReminderNotification(task);
        const isEffectiveFocusDay = !task.isHabit || targetDayKey === todayKey;
        if (state.focusedTaskId === task.id && isEffectiveFocusDay) {
          advanceSmartFocusTask(false);
        }
        if (!silent) {
          playTactileSound('complete');
          triggerHaptic(12);
          spawnCelebrationSparkles();
          triggerIslandToast('✅', `«${task.title}» انجام شد`);
        }
      } else if (!allDone && task.completed) {
        task.completed = false;
        scheduleTaskReminderNotification(task);
      }
    }
    isParentCompleted = Boolean(task.completed);
    if (task.isHabit) {
      syncHabitDaySnapshot(task, todayKey);
    }
  }

  const parentStateChanged = wasCompleted !== isParentCompleted;
  const justAutoCompleted = !wasCompleted && isParentCompleted;

  const updatedSubDom = applySubtaskToggleVisual(
    task,
    subtaskId,
    dayView,
    isSubCompleted,
    doneSubsCount,
    totalSubsCount
  );
  if (updatedSubDom) {
    if (parentStateChanged) {
      applyChoreographedCardCompletionVisual(task, dayView, isParentCompleted);
    }
    syncFocusedTaskCardDom(dayView, prevFocusedId, state.focusedTaskId);
    syncTaskToolbarCompletionState(dayView);
  }

  saveState();
  updateFocusUI();
  syncDailyStreakReminderNotification(true, false);
  if (state.inspectedTaskId === task.id) renderDesktopInspector();
  if (state.activeTab === 'stats') renderSecondaryTabViews();
  if (!silent && !justAutoCompleted) {
    playTactileSound('pop');
    triggerHaptic(8);
  }

  const filterHidesItem = parentStateChanged && (state.filter === 'active' || state.filter === 'completed');
  const needsReorderOrExit =
    !updatedSubDom ||
    dayView !== state.selectedDayView ||
    (parentStateChanged && Boolean(state.autoSortCompleted)) ||
    filterHidesItem;

  if (needsReorderOrExit) {
    if (updatedSubDom && dayView === state.selectedDayView) {
      scheduleDeferredTaskListRerender(true);
    } else {
      renderTasks({ flip: Boolean(state.autoSortCompleted && parentStateChanged) });
    }
  }
}

function deleteTask(taskId) {
  const idx = state.tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return;

  const removed = state.tasks[idx];
  // باگ ۷: ذخیره صرفاً آیتم حذف‌شده و جایگاه آن تا بازگردانی تغییرات هم‌زمان سایر کارها را پاک نکند
  state.undoSnapshot = {
    item: JSON.parse(JSON.stringify(removed)),
    index: idx,
  };
  state.tasks.splice(idx, 1);
  cancelTaskReminderNotification(taskId);

  if (state.focusedTaskId === taskId) {
    const next = getSmartFocusCandidate();
    state.focusedTaskId = next ? next.id : null;
    if (state.focusRunning) scheduleFocusEndNotification();
  }
  if (state.inspectedTaskId === taskId) {
    closeDesktopInspector();
  }

  saveState();
  renderTasks({ flip: true });
  updateFocusUI();
  syncDailyStreakReminderNotification(true, false);
  if (state.activeTab === 'stats') renderSecondaryTabViews();
  playTactileSound('delete');
  triggerHaptic(10);

  triggerIslandToast('🗑️', `«${removed.title}» حذف شد`, {
    duration: 4200,
    actionLabel: 'بازگردانی',
    onAction: () => {
      if (!state.undoSnapshot || !state.undoSnapshot.item) return;
      const { item, index } = state.undoSnapshot;
      state.undoSnapshot = null;
      if (!state.tasks.some((t) => t.id === item.id)) {
        const insertAt = Math.max(0, Math.min(index, state.tasks.length));
        state.tasks.splice(insertAt, 0, item);
      }
      const restoredTask = state.tasks.find((t) => t.id === item.id);
      if (restoredTask) {
        scheduleTaskReminderNotification(restoredTask);
      }
      const next = getFocusedTaskForDisplay();
      state.focusedTaskId = next ? next.id : null;
      if (state.focusRunning) scheduleFocusEndNotification();
      saveState();
      renderTasks({ flip: true });
      updateFocusUI();
      syncDailyStreakReminderNotification(true, false);
      if (state.activeTab === 'stats') renderSecondaryTabViews();
      playTactileSound('complete');
      triggerIslandToast('↩️', 'کار بازگردانده شد');
    },
  });
}

/* ==================== مدیریت دفترچه یادداشت ==================== */
function setNotebookFilter(nextFilter, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const filterOrder = ['all', 'pinned', 'idea', 'quote', 'later', 'general'];
  const oldIdx = filterOrder.indexOf(state.notebookFilter);
  const newIdx = filterOrder.indexOf(nextFilter);
  state.notebookFilter = nextFilter;

  syncDynamicPillIndicator({
    barId: 'notebook-filter-pill-bar',
    indicatorId: 'notebook-filter-indicator',
    blobId: 'notebook-filter-indicator-blob',
    btnSelector: '.notebook-filter-chip',
    activeValue: nextFilter,
    dataAttr: 'noteFilter',
    stepDistance: oldIdx >= 0 && newIdx >= 0 ? Math.abs(newIdx - oldIdx) : 0,
    animateStretch: !fromScrub && oldIdx !== newIdx,
    fromScrub,
  });

  renderNotebookModalList();
}

function getSortedNotebookEntries() {
  return [...state.quickNotes].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    }
    return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
  });
}

function bindNotebookCardPressFeedback(containerEl) {
  if (!containerEl) return;
  containerEl.querySelectorAll('.notebook-entry-card').forEach((card) => {
    const release = () => card.classList.remove('is-card-pressing');
    card.addEventListener('pointerdown', () => card.classList.add('is-card-pressing'), { passive: true });
    card.addEventListener('pointerup', release, { passive: true });
    card.addEventListener('pointercancel', release, { passive: true });
    card.addEventListener('pointerleave', release, { passive: true });
  });
}

function renderQuickNotes() {
  const listEl = document.getElementById('quick-notes-list');
  const countEl = document.getElementById('quick-notes-count');
  const footerBtn = document.getElementById('view-all-notes-footer-btn');
  if (!listEl) return;

  const sorted = getSortedNotebookEntries();
  if (countEl) countEl.textContent = toPersianDigits(sorted.length);
  if (footerBtn) footerBtn.classList.toggle('hidden', sorted.length <= 3);

  if (sorted.length === 0) {
    listEl.innerHTML = `<p class="text-[11px] text-[#7d8e90] text-center py-2">یادداشتی ثبت نشده است؛ ایده یا نکته مهمی داری بنویس</p>`;
    return;
  }

  const privacyClass = state.privacyBlur ? 'privacy-blur-text' : '';
  listEl.innerHTML = sorted
    .slice(0, 3)
    .map((note) => {
      const tagMeta = NOTE_TAGS[note.tag] || NOTE_TAGS.general;
      const displayTitle = note.title || note.text;
      return `
        <div
          data-open-note-id="${escapeHtml(note.id)}"
          class="notebook-entry-card ${note.pinned ? 'is-pinned' : ''} px-3 py-2 flex items-center justify-between gap-2 cursor-pointer"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              ${note.pinned ? renderSfIconHtml('pin', 'w-3 h-3', 'text-[#7fd5d8]') : ''}
              <span class="text-[#93a3a5] inline-flex items-center shrink-0">${renderSfIconHtml(tagMeta.icon || 'doc-text', 'w-3 h-3')}</span>
              <span dir="auto" class="text-xs font-bold text-white truncate ${privacyClass}">${escapeHtml(displayTitle)}</span>
            </div>
            ${
              note.title && note.text
                ? `<p dir="auto" class="text-[10px] text-[#93a3a5] truncate mt-0.5 ${privacyClass}">${escapeHtml(note.text)}</p>`
                : ''
            }
          </div>
          <span class="text-[10px] text-[#7fd5d8] shrink-0">‹</span>
        </div>
      `;
    })
    .join('');

  bindNotebookCardPressFeedback(listEl);
  listEl.querySelectorAll('[data-open-note-id]').forEach((card) => {
    card.addEventListener('click', () => {
      openNoteEditorModal(card.dataset.openNoteId, card);
    });
  });
}

function renderNotebookModalList() {
  const listEl = document.getElementById('notebook-entries-list');
  const subtitleEl = document.getElementById('notebook-modal-subtitle');
  if (!listEl) return;

  const q = state.notebookSearchQuery.trim().toLowerCase();
  let entries = getSortedNotebookEntries();

  if (state.notebookFilter === 'pinned') {
    entries = entries.filter((n) => n.pinned);
  } else if (state.notebookFilter !== 'all') {
    entries = entries.filter((n) => n.tag === state.notebookFilter);
  }

  if (q) {
    entries = entries.filter(
      (n) => (n.title || '').toLowerCase().includes(q) || (n.text || '').toLowerCase().includes(q)
    );
  }

  if (subtitleEl) {
    subtitleEl.textContent = `${toPersianDigits(entries.length)} یادداشت در دفترچه ذخیره شده است`;
  }

  if (entries.length === 0) {
    listEl.innerHTML = `
      <div class="rounded-3xl bg-white/[0.03] border border-white/[0.07] p-8 text-center flex flex-col items-center gap-2 my-auto">
        <span class="ui-badge-icon w-12 h-12 rounded-2xl bg-[#7fd5d8]/15 text-[#7fd5d8] inline-flex items-center justify-center">${renderSfIconHtml('notebook', 'w-6 h-6')}</span>
        <p class="text-xs font-bold text-white">یادداشتی در این بخش پیدا نشد</p>
        <p class="text-[11px] text-[#93a3a5]">روی دکمه «+ یادداشت جدید» بزن تا ایده یا متن جدیدی ثبت کنی.</p>
      </div>
    `;
    return;
  }

  const privacyClass = state.privacyBlur ? 'privacy-blur-text' : '';
  listEl.innerHTML = entries
    .map((note) => {
      const tagMeta = NOTE_TAGS[note.tag] || NOTE_TAGS.general;
      return `
        <article
          data-nb-card-id="${escapeHtml(note.id)}"
          class="notebook-entry-card ${note.pinned ? 'is-pinned' : ''} p-3.5 flex flex-col gap-2 cursor-pointer"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${tagMeta.badgeClass}">
                  ${renderSfIconHtml(tagMeta.icon || 'doc-text', 'w-3 h-3')}<span>${tagMeta.label}</span>
                </span>
                ${
                  note.pinned
                    ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#7fd5d8]/20 text-[#7fd5d8]">${renderSfIconHtml('pin', 'w-3 h-3')}<span>سنجاق‌شده</span></span>`
                    : ''
                }
                <span class="text-[10px] text-[#93a3a5]">${formatJalaliDateTime(note.updatedAt || note.createdAt)}</span>
              </div>
              ${
                note.title
                  ? `<h4 dir="auto" class="text-sm font-extrabold text-white mt-1.5 ${privacyClass}">${escapeHtml(note.title)}</h4>`
                  : ''
              }
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-nb-pin="${escapeHtml(note.id)}"
                title="سنجاق کردن"
                class="spring-btn icon-circle-btn w-7 h-7 rounded-full ${
                  note.pinned ? 'bg-[#7fd5d8] text-[#0b1617]' : 'bg-white/10 text-slate-300'
                } cursor-pointer"
              >
                ${renderSfIconHtml('pin', 'w-3.5 h-3.5')}
              </button>
              <button
                type="button"
                data-nb-copy="${escapeHtml(note.id)}"
                title="کپی متن"
                class="spring-btn icon-circle-btn w-7 h-7 rounded-full bg-white/10 text-slate-300 cursor-pointer"
              >
                ${renderSfIconHtml('copy', 'w-3.5 h-3.5')}
              </button>
              <button
                type="button"
                data-nb-del="${escapeHtml(note.id)}"
                title="حذف یادداشت"
                class="spring-btn icon-circle-btn w-7 h-7 rounded-full bg-rose-500/15 text-rose-300 cursor-pointer"
              >
                ${renderSfIconHtml('trash', 'w-3.5 h-3.5')}
              </button>
            </div>
          </div>

          ${
            note.text
              ? `<p dir="auto" class="text-xs text-slate-200 leading-relaxed whitespace-pre-line line-clamp-4 ${privacyClass}">${escapeHtml(
                  note.text
                )}</p>`
              : ''
          }
        </article>
      `;
    })
    .join('');

  bindNotebookCardPressFeedback(listEl);

  listEl.querySelectorAll('[data-nb-pin]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const note = state.quickNotes.find((n) => n.id === btn.dataset.nbPin);
      if (!note) return;
      note.pinned = !note.pinned;
      saveState();
      renderQuickNotes();
      renderNotebookModalList();
      playTactileSound('pop');
    });
  });

  listEl.querySelectorAll('[data-nb-copy]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyNotebookEntryText(btn.dataset.nbCopy);
    });
  });

  listEl.querySelectorAll('[data-nb-del]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteQuickNote(btn.dataset.nbDel);
    });
  });

  listEl.querySelectorAll('[data-nb-card-id]').forEach((card) => {
    card.addEventListener('click', () => {
      openNoteEditorModal(card.dataset.nbCardId, card);
    });
  });
}

function openNotebookModal(sourceEl = null) {
  renderNotebookModalList();
  openModal('notebook-modal', sourceEl);
  requestAnimationFrame(() => {
    syncDynamicPillIndicator({
      barId: 'notebook-filter-pill-bar',
      indicatorId: 'notebook-filter-indicator',
      blobId: 'notebook-filter-indicator-blob',
      btnSelector: '.notebook-filter-chip',
      activeValue: state.notebookFilter,
      dataAttr: 'noteFilter',
      animateStretch: false,
      fromScrub: true,
    });
  });
}

function updateNoteEditorControlsUI() {
  document.querySelectorAll('.note-tag-choice-btn').forEach((btn) => {
    const active = btn.dataset.editorTag === state.draftNoteTag;
    btn.classList.toggle('bg-[#7fd5d8]', active);
    btn.classList.toggle('text-[#0b1617]', active);
    btn.classList.toggle('font-bold', active);
    btn.classList.toggle('bg-white/[0.06]', !active);
    btn.classList.toggle('border-white/10', !active);
    btn.classList.toggle('text-slate-300', !active);
  });

  const pinBtn = document.getElementById('note-editor-pin-btn');
  if (pinBtn) {
    pinBtn.classList.toggle('bg-[#7fd5d8]', state.draftNotePinned);
    pinBtn.classList.toggle('text-[#0b1617]', state.draftNotePinned);
    pinBtn.classList.toggle('border-[#7fd5d8]', state.draftNotePinned);
    pinBtn.classList.toggle('bg-white/10', !state.draftNotePinned);
    pinBtn.classList.toggle('text-slate-300', !state.draftNotePinned);
  }

  const titleLen = document.getElementById('note-editor-title-input')?.value.length || 0;
  const bodyLen = document.getElementById('note-editor-body-input')?.value.length || 0;
  const charCountEl = document.getElementById('note-editor-char-count');
  if (charCountEl) {
    charCountEl.textContent = `${toPersianDigits(titleLen + bodyLen)} کاراکتر`;
  }
}

function openNoteEditorModal(noteId = null, sourceEl = null) {
  const existing = noteId ? state.quickNotes.find((n) => n.id === noteId) : null;
  state.editingNoteId = existing ? existing.id : null;
  state.draftNoteTag = existing ? existing.tag || 'general' : 'general';
  state.draftNotePinned = existing ? Boolean(existing.pinned) : false;

  const headingEl = document.getElementById('note-editor-heading');
  const dateBadgeEl = document.getElementById('note-editor-date-badge');
  const titleInput = document.getElementById('note-editor-title-input');
  const bodyInput = document.getElementById('note-editor-body-input');
  const extraActions = document.getElementById('note-editor-extra-actions');

  if (headingEl) headingEl.textContent = existing ? 'ویرایش یادداشت' : 'یادداشت جدید';
  if (dateBadgeEl) {
    dateBadgeEl.textContent = existing ? formatJalaliDateTime(existing.updatedAt || existing.createdAt) : formatJalaliToday();
  }
  if (titleInput) titleInput.value = existing ? existing.title || '' : '';
  if (bodyInput) bodyInput.value = existing ? existing.text || '' : '';
  if (extraActions) {
    extraActions.classList.toggle('hidden', !existing);
    extraActions.classList.toggle('grid', Boolean(existing));
  }

  updateNoteEditorControlsUI();
  openModal('note-editor-modal', sourceEl);
}

function addQuickNote(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) return;
  const now = Date.now();
  state.quickNotes.unshift({
    id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    text: clean,
    tag: 'general',
    pinned: false,
    createdAt: now,
    updatedAt: now,
  });
  saveState();
  renderQuickNotes();
  renderNotebookModalList();
  playTactileSound('complete');
  triggerIslandToast('📓', 'یادداشت ثبت شد');
}

function deleteQuickNote(noteId) {
  const idx = state.quickNotes.findIndex((n) => n.id === noteId);
  if (idx === -1) return;
  // باگ ۷: ذخیره صرفاً یادداشت حذف‌شده و اندیس آن برای بازگردانی امن
  state.noteUndoSnapshot = {
    item: JSON.parse(JSON.stringify(state.quickNotes[idx])),
    index: idx,
  };
  state.quickNotes.splice(idx, 1);
  saveState();
  renderQuickNotes();
  renderNotebookModalList();
  playTactileSound('delete');

  triggerIslandToast('🗑️', 'یادداشت حذف شد', {
    duration: 4000,
    actionLabel: 'بازگردانی',
    onAction: () => {
      if (!state.noteUndoSnapshot || !state.noteUndoSnapshot.item) return;
      const { item, index } = state.noteUndoSnapshot;
      state.noteUndoSnapshot = null;
      if (!state.quickNotes.some((n) => n.id === item.id)) {
        const insertAt = Math.max(0, Math.min(index, state.quickNotes.length));
        state.quickNotes.splice(insertAt, 0, item);
      }
      saveState();
      renderQuickNotes();
      renderNotebookModalList();
      playTactileSound('complete');
      triggerIslandToast('↩️', 'یادداشت بازگردانده شد');
    },
  });
}

function copyRawTextToClipboard(fullText) {
  const cleanText = String(fullText || '').trim();
  if (!cleanText) return;
  const onCopied = () => {
    playTactileSound('complete');
    triggerIslandToast('📋', 'متن یادداشت کپی شد');
  };
  const legacyCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = cleanText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      if (document.execCommand('copy')) onCopied();
      ta.remove();
    } catch (e) {}
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(cleanText).then(onCopied).catch(legacyCopy);
  } else {
    legacyCopy();
  }
}

function copyNotebookEntryText(noteId) {
  const note = state.quickNotes.find((n) => n.id === noteId);
  if (!note) return;
  const fullText = [note.title, note.text].filter(Boolean).join('\n');
  copyRawTextToClipboard(fullText);
}

/* ==================== پنل جزئیات کار در دسکتاپ (Desktop Inspector) ==================== */
function renderDesktopInspector() {
  const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
  if (!task) {
    closeDesktopInspector();
    return;
  }

  const titleInput = document.getElementById('inspector-title-input');
  const descInput = document.getElementById('inspector-desc-input');
  if (titleInput && document.activeElement !== titleInput) titleInput.value = task.title;
  if (descInput && document.activeElement !== descInput) descInput.value = task.description || '';

  const dayRow = document.getElementById('inspector-day-row');
  if (dayRow) {
    dayRow.classList.toggle('hidden', Boolean(task.isHabit));
    const currentDayView = getDayViewFromKey(task.scheduledDate || getTodayKey());
    dayRow.querySelectorAll('.inspector-day-btn').forEach((btn) => {
      const active = btn.dataset.inspectorDay === currentDayView;
      btn.classList.toggle('bg-[#7fd5d8]', active);
      btn.classList.toggle('text-[#0b1617]', active);
      btn.classList.toggle('border-[#7fd5d8]', active);
      btn.classList.toggle('bg-white/[0.06]', !active);
      btn.classList.toggle('border-white/10', !active);
      btn.classList.toggle('text-slate-300', !active);
    });
  }

  const catContainer = document.getElementById('inspector-categories');
  if (catContainer) {
    catContainer.innerHTML = getAllFolders()
      .map((folder) => {
        const active = task.category === folder.name;
        return `
          <button
            type="button"
            data-inspector-cat="${escapeHtml(folder.name)}"
            class="spring-btn text-[11px] px-2.5 py-1 rounded-full border cursor-pointer ${
              active
                ? 'bg-[#7fd5d8] text-[#0b1617] border-[#7fd5d8] font-bold'
                : 'bg-white/[0.06] border-white/10 text-slate-300'
            }"
          >
            ${escapeHtml(getFolderDisplay(folder.name))}
          </button>
        `;
      })
      .join('');

    catContainer.querySelectorAll('[data-inspector-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        task.category = btn.dataset.inspectorCat;
        scheduleTaskReminderNotification(task);
        saveState();
        renderDesktopInspector();
        renderTasks();
        updateHeaderAndProgress();
        playTactileSound('pop');
      });
    });
  }

  const urgentBtn = document.getElementById('inspector-urgent-btn');
  if (urgentBtn) {
    urgentBtn.classList.toggle('bg-amber-500/20', task.urgent);
    urgentBtn.classList.toggle('border-amber-400/45', task.urgent);
    urgentBtn.classList.toggle('text-amber-300', task.urgent);
  }

  const habitBtn = document.getElementById('inspector-habit-btn');
  if (habitBtn) {
    habitBtn.classList.toggle('bg-indigo-500/20', task.isHabit);
    habitBtn.classList.toggle('border-indigo-400/45', task.isHabit);
    habitBtn.classList.toggle('text-indigo-300', task.isHabit);
  }

  const inspectorRemInp = document.getElementById('inspector-reminder-time-input');
  const inspectorClearRemBtn = document.getElementById('inspector-clear-reminder-btn');
  const normRem = normalizeReminderTime(task.reminderTime);
  if (inspectorRemInp && document.activeElement !== inspectorRemInp) {
    inspectorRemInp.value = normRem;
  }
  syncPersianTimePill('inspector-reminder-time-pill', 'inspector-reminder-time-display', normRem);
  if (inspectorClearRemBtn) {
    inspectorClearRemBtn.classList.toggle('hidden', !normRem);
    inspectorClearRemBtn.classList.toggle('inline-flex', Boolean(normRem));
  }

  // باگ ۵: همگام‌سازی وضعیت زیرکارهای عادت در Inspector با روز انتخاب‌شده فعلی و پاک‌سازی habitHistory هنگام حذف
  const inspectDayView = task.isHabit ? state.selectedDayView || 'today' : getDayViewFromKey(task.scheduledDate || getTodayKey());
  const inspectDayKey = getDayKeyForView(inspectDayView);
  const dayAwareState = getTaskStateForDayKey(task, inspectDayKey);
  const subs = Array.isArray(dayAwareState.subtasks) ? dayAwareState.subtasks : [];
  const counterEl = document.getElementById('inspector-subtasks-counter');
  const listEl = document.getElementById('inspector-subtasks-list');
  if (counterEl) {
    const doneCount = subs.filter((s) => s.completed).length;
    counterEl.textContent = `${toPersianDigits(doneCount)} از ${toPersianDigits(subs.length)} مورد`;
  }

  if (listEl) {
    if (subs.length === 0) {
      listEl.innerHTML = `<p class="text-[11px] text-[#7d8e90] text-center py-2">هنوز زیرکاری ثبت نشده است</p>`;
    } else {
      listEl.innerHTML = subs
        .map(
          (sub) => `
          <div class="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] border border-white/[0.07] px-3 py-2">
            <button type="button" data-inspector-sub-toggle="${sub.id}" class="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer">
              <span class="subtask-check ${sub.completed ? 'checked' : ''}">
                ${sub.completed ? '<svg class="w-3 h-3 text-[#0b1617]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>' : ''}
              </span>
              <span dir="auto" class="text-xs truncate ${sub.completed ? 'line-through text-[#7d8e90]' : 'text-white'}">${escapeHtml(sub.title)}</span>
            </button>
            <button type="button" data-inspector-sub-del="${sub.id}" aria-label="حذف زیرکار" class="spring-btn icon-circle-btn w-6 h-6 rounded-full bg-white/10 text-slate-300 shrink-0 cursor-pointer">
              <svg width="12" height="12" class="w-3 h-3 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        `
        )
        .join('');

      listEl.querySelectorAll('[data-inspector-sub-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => toggleSubtask(task.id, btn.dataset.inspectorSubToggle, false, inspectDayView));
      });

      listEl.querySelectorAll('[data-inspector-sub-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const subIdToDel = btn.dataset.inspectorSubDel;
          task.subtasks = (task.subtasks || []).filter((s) => s.id !== subIdToDel);
          if (task.isHabit && task.habitHistory) {
            Object.keys(task.habitHistory).forEach((dKey) => {
              const rec = task.habitHistory[dKey];
              if (rec && Array.isArray(rec.doneSubIds)) {
                rec.doneSubIds = rec.doneSubIds.filter((id) => id !== subIdToDel);
              }
            });
          }
          saveState();
          renderDesktopInspector();
          renderTasks();
          updateFocusUI();
          playTactileSound('delete');
        });
      });
    }
  }
}

/* ==================== تحلیل هوشمند ابعاد رشد و نمودار راداری ==================== */
function analyzeTaskSmartDimensions(task) {
  const subTexts = Array.isArray(task?.subtasks) ? task.subtasks.map((s) => s.title || '').join(' ') : '';
  const rawCorpus = `${task?.title || ''} ${task?.description || ''} ${subTexts} ${task?.category || ''}`.toLowerCase();

  const weights = { mind: 0, efficiency: 0, discipline: 0, body: 0 };

  const mindKeywords = [
    'کتاب', 'مطالعه', 'یادگیری', 'آموزش', 'درس', 'زبان', 'مقاله', 'پادکست', 'مدیتیشن',
    'مراقبه', 'ذهن', 'تمرکز', 'تحقیق', 'جزوه', 'دوره', 'کلاس', 'دانشگاه', 'نوشتن', 'فکر',
    'خواندن', 'book', 'read', 'study', 'learn', 'meditat', 'mind', 'course',
  ];
  const efficiencyKeywords = [
    'کار', 'پروژه', 'گزارش', 'جلسه', 'برنامه', 'کد', 'سایت', 'طراحی', 'ایمیل', 'فروش',
    'مشتری', 'ارائه', 'توسعه', 'مدیریت', 'مالی', 'فاکتور', 'وظیفه', 'تحویل', 'سفارش',
    'work', 'project', 'task', 'code', 'design', 'report', 'meeting', 'plan',
  ];
  const disciplineKeywords = [
    'عادت', 'نظم', 'روتین', 'سحرخیزی', 'بیدار', 'مرتب', 'پاکسازی', 'برنامه‌ریزی', 'چک‌لیست',
    'روزانه', 'هفتگی', 'پیگیری', 'مرور', 'قانون', 'تعهد', 'مسئولیت', 'پس‌انداز',
    'habit', 'routine', 'daily', 'clean', 'review', 'discipline', 'track',
  ];
  const bodyKeywords = [
    'ورزش', 'تمرین', 'باشگاه', 'شنا', 'دویدن', 'دوی', 'پیاده‌روی', 'آب', 'تغذیه', 'رژیم',
    'خواب', 'کششی', 'یوگا', 'فیتنس', 'بدنسازی', 'سلامت', 'سلامتی', 'پزشک', 'دندان', 'ویتامین',
    'میوه', 'پلانک', 'کوهنوردی', 'دوچرخه', 'gym', 'workout', 'run', 'walk', 'water', 'sleep', 'health',
  ];

  mindKeywords.forEach((kw) => {
    if (rawCorpus.includes(kw)) weights.mind += 2.2;
  });
  efficiencyKeywords.forEach((kw) => {
    if (rawCorpus.includes(kw)) weights.efficiency += 2.2;
  });
  disciplineKeywords.forEach((kw) => {
    if (rawCorpus.includes(kw)) weights.discipline += 2.2;
  });
  bodyKeywords.forEach((kw) => {
    if (rawCorpus.includes(kw)) weights.body += 2.2;
  });

  const cat = task?.category || '';
  if (cat === 'یادگیری') weights.mind += 3.5;
  else if (cat === 'کار') weights.efficiency += 3.5;
  else if (cat === 'سلامتی') weights.body += 3.5;
  else if (cat === 'شخصی') weights.discipline += 2.0;

  if (task?.isHabit) weights.discipline += 3.0;
  if (task?.urgent) weights.efficiency += 1.5;
  if (Array.isArray(task?.subtasks) && task.subtasks.length >= 2) {
    weights.discipline += 1.4;
  }

  if (weights.mind === 0 && weights.efficiency === 0 && weights.discipline === 0 && weights.body === 0) {
    weights.discipline = 2.0;
    weights.efficiency = 1.2;
  }

  return weights;
}

function computeSmartRadarProfile() {
  const totals = { mind: 0, efficiency: 0, discipline: 0, body: 0 };
  const matchedByAxis = { mind: [], efficiency: [], discipline: [], body: [] };

  const todayTasks = getTasksForDayView('today');
  todayTasks.forEach((task) => {
    const w = analyzeTaskSmartDimensions(task);
    const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subRatio = subs.length > 0 ? subs.filter((s) => s.completed).length / subs.length : 0;
    const progressMultiplier = task.completed ? 1.45 : 0.65 + subRatio * 0.6;

    Object.keys(totals).forEach((axisKey) => {
      const contribution = w[axisKey] * progressMultiplier;
      totals[axisKey] += contribution;
      if (w[axisKey] >= 1.8) {
        matchedByAxis[axisKey].push({
          id: task.id,
          title: task.title,
          completed: task.completed,
          weight: w[axisKey],
        });
      }
    });
  });

  const streakBonus = Math.min(18, (state.streak.count || 1) * 2.5);
  totals.discipline += streakBonus * 0.25;

  const maxVal = Math.max(8, totals.mind, totals.efficiency, totals.discipline, totals.body);
  const scores = {
    mind: Math.min(98, Math.max(16, Math.round((totals.mind / maxVal) * 86 + (totals.mind > 0 ? 10 : 0)))),
    efficiency: Math.min(98, Math.max(16, Math.round((totals.efficiency / maxVal) * 86 + (totals.efficiency > 0 ? 10 : 0)))),
    discipline: Math.min(98, Math.max(16, Math.round((totals.discipline / maxVal) * 86 + (totals.discipline > 0 ? 10 : 0)))),
    body: Math.min(98, Math.max(16, Math.round((totals.body / maxVal) * 86 + (totals.body > 0 ? 10 : 0)))),
  };

  const orderedAxes = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topAxisKey = orderedAxes[0][0];
  const spread = orderedAxes[0][1] - orderedAxes[3][1];

  return { scores, matchedByAxis, topAxisKey, spread, todayCount: todayTasks.length };
}

function animateRadarPolygon(targetScores, options = {}) {
  if (state.radarAnimFrame) {
    cancelAnimationFrame(state.radarAnimFrame);
    state.radarAnimFrame = null;
  }

  const startScores = { ...state.radarCurrentScores };
  const startTime = performance.now();
  const duration = state.activeGpuTier === 'performance' ? 240 : 380;
  const cx = 170;
  const cy = 135;
  const maxRadius = 84;

  function applyGeometry(s) {
    const topY = cy - (s.mind / 100) * maxRadius;
    const rightX = cx + (s.efficiency / 100) * maxRadius;
    const bottomY = cy + (s.discipline / 100) * maxRadius;
    const leftX = cx - (s.body / 100) * maxRadius;

    const poly = document.getElementById('smart-radar-polygon');
    if (poly) {
      poly.setAttribute(
        'points',
        `${cx.toFixed(1)},${topY.toFixed(1)} ${rightX.toFixed(1)},${cy} ${cx.toFixed(1)},${bottomY.toFixed(1)} ${leftX.toFixed(1)},${cy}`
      );
    }

    const setCircle = (id, x, y) => {
      const el = document.getElementById(id);
      if (el) {
        el.setAttribute('cx', x.toFixed(1));
        el.setAttribute('cy', y.toFixed(1));
      }
    };

    setCircle('radar-node-mind', cx, topY);
    setCircle('radar-halo-mind', cx, topY);
    setCircle('radar-node-efficiency', rightX, cy);
    setCircle('radar-halo-efficiency', rightX, cy);
    setCircle('radar-node-discipline', cx, bottomY);
    setCircle('radar-halo-discipline', cx, bottomY);
    setCircle('radar-node-body', leftX, cy);
    setCircle('radar-halo-body', leftX, cy);
  }

  function step(now) {
    const elapsed = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - elapsed, 3);
    const interpolated = {
      mind: startScores.mind + (targetScores.mind - startScores.mind) * eased,
      efficiency: startScores.efficiency + (targetScores.efficiency - startScores.efficiency) * eased,
      discipline: startScores.discipline + (targetScores.discipline - startScores.discipline) * eased,
      body: startScores.body + (targetScores.body - startScores.body) * eased,
    };
    state.radarCurrentScores = interpolated;
    applyGeometry(interpolated);
    if (elapsed < 1) {
      state.radarAnimFrame = requestAnimationFrame(step);
    } else {
      state.radarAnimFrame = null;
    }
  }

  if (options.instant || state.activeTab !== 'stats' || isReducedMotionActive()) {
    state.radarCurrentScores = { ...targetScores };
    applyGeometry(targetScores);
    return;
  }

  state.radarAnimFrame = requestAnimationFrame(step);
}

function renderSmartRadarChart(options = {}) {
  const { scores, matchedByAxis, topAxisKey, spread, todayCount } = computeSmartRadarProfile();

  ['mind', 'efficiency', 'discipline', 'body'].forEach((axisKey) => {
    const pctEl = document.getElementById(`radar-pct-${axisKey}`);
    if (pctEl) pctEl.textContent = `${toPersianDigits(scores[axisKey])}٪`;
    const haloEl = document.getElementById(`radar-halo-${axisKey}`);
    if (haloEl) {
      haloEl.classList.add('radar-node-halo');
      haloEl.classList.toggle('is-axis-focused', state.selectedRadarAxis === axisKey);
    }
  });

  document.querySelectorAll('.radar-axis-pill').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.radarAxis === state.selectedRadarAxis);
  });

  const badgeEl = document.getElementById('radar-dominant-badge');
  if (badgeEl) {
    badgeEl.classList.add('inline-flex', 'items-center', 'gap-1');
    if (todayCount === 0) {
      badgeEl.innerHTML = `${renderSfIconHtml('sparkles', 'w-3 h-3')}<span>آماده تحلیل</span>`;
    } else if (spread <= 14) {
      badgeEl.innerHTML = `${renderSfIconHtml('scale', 'w-3 h-3')}<span>رشد متعادل</span>`;
    } else {
      const topInfo = RADAR_AXES[topAxisKey];
      badgeEl.innerHTML = `${renderSfIconHtml(topInfo.icon, 'w-3 h-3')}<span>تمرکز بر ${topInfo.label}</span>`;
    }
  }

  const titleEl = document.getElementById('radar-insight-title');
  const descEl = document.getElementById('radar-insight-desc');
  const tasksEl = document.getElementById('radar-matched-tasks');
  const resetBtn = document.getElementById('radar-reset-axis-btn');

  if (state.selectedRadarAxis !== 'all' && RADAR_AXES[state.selectedRadarAxis]) {
    const axis = RADAR_AXES[state.selectedRadarAxis];
    const list = matchedByAxis[axis.key] || [];
    if (titleEl) {
      titleEl.classList.add('inline-flex', 'items-center', 'gap-1.5');
      titleEl.innerHTML = `${renderSfIconHtml(axis.icon, 'w-3.5 h-3.5')}<span>بُعد ${axis.label} (${toPersianDigits(scores[axis.key])}٪)</span>`;
    }
    if (descEl) {
      descEl.textContent =
        list.length > 0
          ? `${axis.tip} — ${toPersianDigits(list.length)} کار در این محور شناسایی شد:`
          : `${axis.tip}. هنوز کاری مرتبط با این بُعد برای امروز ثبت نکرده‌ای.`;
    }
    if (resetBtn) resetBtn.classList.remove('hidden');
    if (tasksEl) {
      tasksEl.innerHTML = list
        .map(
          (item) => `
          <span class="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg border ${
            item.completed
              ? 'bg-[#7fd5d8]/20 border-[#7fd5d8]/40 text-[#7fd5d8] font-semibold'
              : 'bg-white/[0.06] border-white/10 text-slate-300'
          }">
            ${item.completed ? renderSfIconHtml('check', 'w-3 h-3') : '<span class="task-meta-dot" style="background-color: currentColor; opacity: 0.45;"></span>'}<span>${escapeHtml(item.title)}</span>
          </span>
        `
        )
        .join('');
    }
  } else {
    const topInfo = RADAR_AXES[topAxisKey];
    if (titleEl) titleEl.textContent = 'تحلیل هوشمند';
    if (descEl) {
      descEl.textContent =
        todayCount === 0
          ? 'با ثبت و انجام کارها، سهم هر کار در رشد ذهن، کارایی، انضباط و جسم محاسبه می‌شود.'
          : `بیشترین رشد فعلی در بُعد «${topInfo.label}» ثبت شده است. برای دیدن کارهای مرتبط، هر محور را انتخاب کن.`;
    }
    if (resetBtn) resetBtn.classList.add('hidden');
    if (tasksEl) {
      tasksEl.innerHTML = ['mind', 'efficiency', 'discipline', 'body']
        .map((k) => {
          const ax = RADAR_AXES[k];
          return `
            <button type="button" data-radar-quick="${k}" class="spring-btn inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-slate-200 cursor-pointer">
              ${renderSfIconHtml(ax.icon, 'w-3 h-3', 'text-[#7fd5d8]')}<span>${ax.label}:</span> <strong class="font-semibold text-[#7fd5d8] tabular-nums">${toPersianDigits(scores[k])}٪</strong>
            </button>
          `;
        })
        .join('');

      tasksEl.querySelectorAll('[data-radar-quick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedRadarAxis = btn.dataset.radarQuick;
          renderSmartRadarChart();
          playTactileSound('pop');
        });
      });
    }
  }

  animateRadarPolygon(scores, { instant: Boolean(options.instant) });
}

/* ==================== استودیوی آمار و تحلیل هوشمند (Phase 6 — Flow Score, 28-Day Heatmap & Dual Weekly Chart) ==================== */
function renderDailyFlowScoreCard(todayTasks, doneCount, todayFocus) {
  const totalCount = todayTasks.length;
  const tasksPct =
    totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : doneCount > 0 ? 100 : 0;

  const habitTasks = todayTasks.filter((t) => t.isHabit);
  const habitsDone = habitTasks.filter((t) => t.completed).length;
  const habitsPct =
    habitTasks.length > 0 ? Math.min(100, Math.round((habitsDone / habitTasks.length) * 100)) : 0;

  const focusMinutes = Number(todayFocus?.minutes || 0);
  const focusTargetMins = Math.max(25, (state.focusDurationMinutes || 25) * 2);
  const focusPct = Math.min(100, Math.round((focusMinutes / focusTargetMins) * 100));

  const streakPct = Math.min(100, Math.round(((state.streak.count || 1) / 7) * 100));

  const hasAnyActivityToday = doneCount > 0 || focusMinutes > 0;
  let score = 0;
  if (hasAnyActivityToday) {
    if (habitTasks.length > 0) {
      score = Math.round(tasksPct * 0.45 + habitsPct * 0.25 + focusPct * 0.2 + streakPct * 0.1);
    } else {
      score = Math.round(tasksPct * 0.65 + focusPct * 0.25 + streakPct * 0.1);
    }
    score = Math.max(1, Math.min(100, score));
  }

  let statusLabel = 'آماده شروع';
  let summaryText = 'با تیک زدن اولین کار یا شروع تایمر تمرکز، امتیاز جریان امروزت فعال می‌شود.';
  if (score >= 85) {
    statusLabel = 'اوج جریان';
    summaryText = 'تعادل مطلوب بین کارها، عادت‌ها و زمان تمرکز امروز.';
  } else if (score >= 60) {
    statusLabel = 'ریتم قدرتمند';
    summaryText = 'در مسیر فوق‌العاده‌ای هستی؛ با تکمیل بقیه کارها به اوج می‌رسی.';
  } else if (score >= 30) {
    statusLabel = 'در حال پیشروی';
    summaryText = 'شروع خوبی داشتی؛ یک جلسه تمرکز یا تیک کارهای بعدی امتیازت را بالا می‌برد.';
  } else if (score > 0) {
    statusLabel = 'شروع آرام';
    summaryText = 'اولین قدم‌ها ثبت شد؛ همین ریتم را با یک کار کلیدی ادامه بده.';
  }

  const ringEl = document.getElementById('stats-flow-score-ring');
  const valEl = document.getElementById('stats-flow-score-value');
  const statusEl = document.getElementById('stats-flow-score-status');
  const summaryEl = document.getElementById('stats-flow-score-summary');
  const tasksPctEl = document.getElementById('stats-score-tasks-pct');
  const habitsPctEl = document.getElementById('stats-score-habits-pct');
  const focusPctEl = document.getElementById('stats-score-focus-pct');

  if (ringEl) {
    const circumference = 263.89;
    ringEl.style.strokeDashoffset = (circumference * (1 - score / 100)).toFixed(2);
  }
  if (valEl) {
    const nextStr = toPersianDigits(score);
    if (valEl.textContent !== nextStr) {
      valEl.textContent = nextStr;
      animateMetricPop(valEl);
    }
  }
  if (statusEl) statusEl.textContent = statusLabel;
  if (summaryEl) summaryEl.textContent = summaryText;
  if (tasksPctEl) tasksPctEl.textContent = `${toPersianDigits(tasksPct)}٪`;
  if (habitsPctEl) habitsPctEl.textContent = habitTasks.length > 0 ? `${toPersianDigits(habitsPct)}٪` : '—';
  if (focusPctEl) focusPctEl.textContent = `${toPersianDigits(focusPct)}٪`;
}

function updateHeatmapDetailBar(dayItem, options = {}) {
  if (!dayItem) return;
  const dateEl = document.getElementById('stats-heatmap-selected-date');
  const metricsEl = document.getElementById('stats-heatmap-selected-metrics');
  if (dateEl) {
    dateEl.textContent = dayItem.isToday ? `امروز، ${dayItem.jalaliFull}` : dayItem.jalaliFull;
  }
  if (metricsEl) {
    metricsEl.textContent = `${toPersianDigits(dayItem.tasksDone)} کار، ${toPersianDigits(dayItem.focusMinutes)} دقیقه تمرکز`;
  }
  if (options.animate) {
    triggerTransientMotionClass(document.getElementById('stats-heatmap-detail-bar'), 'is-detail-updating', 230);
  }
}

function renderStatsHeatmap() {
  const gridEl = document.getElementById('stats-heatmap-grid');
  const summaryEl = document.getElementById('stats-heatmap-summary');
  if (!gridEl) return;

  const days = getRecent28DaysMeta();
  const activeDaysCount = days.filter((d) => d.level > 0).length;
  if (summaryEl) {
    summaryEl.textContent = `${toPersianDigits(activeDaysCount)} روز فعال در ۴ هفته گذشته — برای جزئیات لمس کن`;
  }

  let selectedDay = days.find((d) => d.key === state.selectedHeatmapDayKey);
  if (!selectedDay) {
    selectedDay = days[days.length - 1];
    state.selectedHeatmapDayKey = selectedDay ? selectedDay.key : getTodayKey();
  }

  updateHeatmapDetailBar(selectedDay);

  gridEl.innerHTML = days
    .map((day) => {
      const isSelected = day.key === state.selectedHeatmapDayKey;
      const ariaText = `${day.jalaliFull}: ${day.tasksDone} کار، ${day.focusMinutes} دقیقه تمرکز`;
      return `
        <button
          type="button"
          role="gridcell"
          data-heatmap-day="${escapeHtml(day.key)}"
          aria-selected="${isSelected ? 'true' : 'false'}"
          aria-label="${escapeHtml(ariaText)}"
          title="${escapeHtml(ariaText)}"
          class="heatmap-cell heatmap-lvl-${day.level} ${day.isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
        >
          <span class="heatmap-cell-num">${toPersianDigits(day.jalaliDayNum)}</span>
          ${day.focusMinutes > 0 ? '<span class="heatmap-cell-dot" aria-hidden="true"></span>' : ''}
        </button>
      `;
    })
    .join('');
}

function syncWeeklyChartModeUI(options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const mode = state.weeklyChartMode === 'focus' ? 'focus' : 'tasks';
  state.weeklyChartMode = mode;

  document.querySelectorAll('.weekly-mode-btn').forEach((btn) => {
    const active = btn.dataset.weeklyMode === mode;
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('text-[#0b1617]', active);
    btn.classList.toggle('text-[#93a3a5]', !active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  const indicator = document.getElementById('weekly-chart-mode-indicator');
  if (indicator && !fromScrub) {
    const idx = mode === 'focus' ? 1 : 0;
    indicator.style.transform = `translate3d(${-idx * 100}%, 0, 0)`;
  }
}

function setWeeklyChartMode(nextMode, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const resolved = nextMode === 'focus' ? 'focus' : 'tasks';
  const changed = resolved !== state.weeklyChartMode;
  const oldIdx = state.weeklyChartMode === 'focus' ? 1 : 0;
  const newIdx = resolved === 'focus' ? 1 : 0;

  state.weeklyChartMode = resolved;
  syncWeeklyChartModeUI({ fromScrub });

  if (changed) {
    saveState();
    if (!fromScrub) {
      triggerBlobStretch(document.getElementById('weekly-chart-mode-blob'), 1);
      playTactileSound('nav-step', newIdx - oldIdx);
      triggerHaptic(7);
    }
    renderWeeklyPerformanceChart({ animateWave: !fromScrub });
  }
}

let weeklyBarsCleanupTimer = null;

function renderWeeklyPerformanceChart(options = {}) {
  const daysMeta = getRecent7DaysMeta();
  const mode = state.weeklyChartMode === 'focus' ? 'focus' : 'tasks';
  const isFocus = mode === 'focus';
  const shouldWave = Boolean(options.animateWave) && !isReducedMotionActive();

  const values = daysMeta.map((d) => (isFocus ? d.focusMinutes : d.count));
  const goalTarget = isFocus
    ? Math.max(25, (state.focusDurationMinutes || 25) * 2)
    : Math.max(1, Number(state.dailyGoal) || 5);
  const maxVal = Math.max(isFocus ? 25 : 1, goalTarget, ...values);
  const weekTotal = values.reduce((sum, v) => sum + v, 0);

  const weekSummaryEl = document.getElementById('weekly-chart-summary');
  const weekBarsEl = document.getElementById('weekly-chart-bars');
  const goalLineEl = document.getElementById('weekly-chart-goal-line');
  const goalLabelEl = document.getElementById('weekly-chart-goal-label');

  if (weekSummaryEl) {
    weekSummaryEl.textContent = isFocus
      ? `مجموع ${toPersianDigits(weekTotal)} دقیقه تمرکز در هفته اخیر`
      : `مجموع ${toPersianDigits(weekTotal)} کار تکمیل‌شده در هفته اخیر`;
  }

  if (goalLineEl && goalLabelEl) {
    const goalRatio = Math.max(0.14, Math.min(0.95, goalTarget / maxVal));
    const bottomPx = Math.round(23 + goalRatio * 76);
    goalLineEl.style.bottom = `${bottomPx}px`;
    goalLineEl.classList.remove('hidden');
    goalLabelEl.textContent = isFocus
      ? `هدف ${toPersianDigits(goalTarget)}د`
      : `هدف ${toPersianDigits(goalTarget)}`;
  }

  if (weekBarsEl) {
    if (weeklyBarsCleanupTimer) {
      clearTimeout(weeklyBarsCleanupTimer);
      weeklyBarsCleanupTimer = null;
    }

    weekBarsEl.innerHTML = daysMeta
      .map((day, idx) => {
        const val = values[idx];
        const barScaleY = val === 0 ? 0.10 : Math.max(0.18, Math.min(1, val / maxVal));
        const valLabel = isFocus
          ? val > 0
            ? `${toPersianDigits(val)}د`
            : '۰'
          : toPersianDigits(val);
        const waveClass = val > 0 && shouldWave ? ' is-bar-rising' : '';
        const barStyle =
          val > 0
            ? `--bar-scale-y: ${barScaleY.toFixed(4)}; transform-origin: bottom center; transform: scaleY(${barScaleY.toFixed(4)})`
            : `transform-origin: bottom center; transform: scaleY(${barScaleY.toFixed(4)})`;
        return `
          <div class="relative z-[2] flex flex-col items-center justify-end h-full gap-1.5">
            <span class="text-[10px] font-bold tabular-nums ${day.isToday ? 'text-[#7fd5d8]' : 'text-[#93a3a5]'}">${valLabel}</span>
            <div class="w-full max-w-[26px] h-20 rounded-full bg-white/[0.06] flex items-end p-0.5 overflow-hidden">
              <div data-bar-idx="${idx}" class="w-full h-full rounded-full ${val > 0 ? `chart-bar-fill ${isFocus ? 'is-focus-mode' : ''}${waveClass}` : 'bg-white/10'}" style="${barStyle}"></div>
            </div>
            <span class="text-[10px] font-bold ${day.isToday ? 'text-[#7fd5d8]' : 'text-[#93a3a5]'}">${day.label}</span>
          </div>
        `;
      })
      .join('');

    if (shouldWave) {
      weeklyBarsCleanupTimer = setTimeout(() => {
        weeklyBarsCleanupTimer = null;
        weekBarsEl.querySelectorAll('.chart-bar-fill.is-bar-rising').forEach((el) => {
          el.classList.remove('is-bar-rising');
        });
      }, Math.round(450 * getMotionScaleFactor()));
    }
  }
}

function renderStatsTabView(options = {}) {
  if (!options.force && !dirtyTabViews.has('stats')) return;
  dirtyTabViews.delete('stats');

  const todayKey = getTodayKey();
  const todayTasks = getTasksForDayView('today');
  const done = todayTasks.filter((t) => t.completed).length;
  const active = todayTasks.length - done;
  const todayFocus = (state.focusHistory && state.focusHistory[todayKey]) || { sessions: 0, minutes: 0 };

  const doneEl = document.getElementById('stat-done-count');
  const activeEl = document.getElementById('stat-active-count');
  const focusMinsEl = document.getElementById('stat-focus-minutes');
  const streakEl = document.getElementById('stat-streak-count');
  if (doneEl) doneEl.textContent = toPersianDigits(done);
  if (activeEl) activeEl.textContent = toPersianDigits(active);
  if (focusMinsEl) {
    focusMinsEl.textContent = `${toPersianDigits(todayFocus.minutes || 0)} دقیقه`;
  }
  if (streakEl) streakEl.textContent = `${toPersianDigits(state.streak.count || 1)} روز`;

  renderDailyFlowScoreCard(todayTasks, done, todayFocus);
  renderStatsHeatmap();
  syncWeeklyChartModeUI({ fromScrub: false });
  renderWeeklyPerformanceChart({ animateWave: false });
  renderSmartRadarChart({ instant: true });

  const catList = document.getElementById('category-breakdown-list');
  if (catList) {
    catList.innerHTML = getAllFolders()
      .map((folder) => {
        const catTasks = todayTasks.filter((t) => t.category === folder.name);
        const catDone = catTasks.filter((t) => t.completed).length;
        const pct = catTasks.length === 0 ? 0 : Math.round((catDone / catTasks.length) * 100);
        return `
          <button
            type="button"
            data-stats-folder="${escapeHtml(folder.name)}"
            class="stats-folder-row flex flex-col gap-1.5"
          >
            <div class="flex items-center justify-between text-xs gap-2">
              <span class="inline-flex items-center gap-1.5 font-medium text-white truncate"><span class="task-meta-dot" style="background-color: ${escapeHtml(folder.dotColor || '#71717A')};"></span><span>${escapeHtml(getFolderDisplay(folder.name))}</span></span>
              <span class="text-[#93a3a5] shrink-0 tabular-nums">${toPersianDigits(catDone)} از ${toPersianDigits(catTasks.length)} (${toPersianDigits(pct)}٪)</span>
            </div>
            <div class="liquid-bar-track h-2 w-full">
              <div class="liquid-bar-fill" style="transform: scaleX(${(pct / 100).toFixed(4)})"></div>
            </div>
          </button>
        `;
      })
      .join('');
  }
}

function renderSettingsTabView(options = {}) {
  if (!options.force && !dirtyTabViews.has('settings')) return;
  dirtyTabViews.delete('settings');

  const todayKey = getTodayKey();
  const todayTasks = getTasksForDayView('today');
  const done = todayTasks.filter((t) => t.completed).length;
  const todayFocus = (state.focusHistory && state.focusHistory[todayKey]) || { sessions: 0, minutes: 0 };

  const tgName = document.getElementById('tg-profile-name-display');
  const tgBio = document.getElementById('tg-profile-bio-display');
  if (tgName) tgName.textContent = state.profile.name || 'دوست من';
  if (tgBio) tgBio.textContent = state.profile.bio || 'تمرکز عمیق و پیشرفت روزانه';
  renderAvatarInto(document.getElementById('tg-profile-avatar-display'));

  const profStreakEl = document.getElementById('settings-profile-streak');
  const profTasksEl = document.getElementById('settings-profile-tasks-count');
  const profFocusEl = document.getElementById('settings-profile-focus-mins');
  if (profStreakEl) {
    profStreakEl.innerHTML = `${renderSfIconHtml('flame', 'w-3 h-3')}<span>${toPersianDigits(state.streak.count || 1)} روز</span>`;
  }
  if (profTasksEl) {
    profTasksEl.textContent = `${toPersianDigits(done)}/${toPersianDigits(todayTasks.length)}`;
  }
  if (profFocusEl) {
    profFocusEl.textContent = `${toPersianDigits(todayFocus.minutes || 0)} دقیقه`;
  }

  const goalVal = document.getElementById('tg-val-daily-goal');
  const durVal = document.getElementById('tg-val-focus-duration');
  const defCatVal = document.getElementById('tg-val-default-category');
  const foldersCountVal = document.getElementById('tg-val-folders-count');
  const storageVal = document.getElementById('tg-val-storage-size');

  if (goalVal) goalVal.textContent = `${toPersianDigits(state.dailyGoal)} کار`;
  if (durVal) durVal.textContent = `${toPersianDigits(state.focusDurationMinutes)} دقیقه`;
  if (defCatVal) defCatVal.textContent = getFolderDisplay(state.selectedCategory);
  if (foldersCountVal) foldersCountVal.textContent = `${toPersianDigits(getAllFolders().length)} پوشه ‹`;

  setTgSwitchState(document.getElementById('tg-switch-autosort'), state.autoSortCompleted, false);
  setTgSwitchState(document.getElementById('tg-switch-privacy'), state.privacyBlur, false);
  setTgSwitchState(document.getElementById('tg-switch-sound'), state.soundEnabled, false);

  updateNotificationSettingsUI();
  updateGpuSettingsLabels();
  updateMotionProfileSettingsUI();
  updateDynamicIslandSettingsUI(false);
  updateAppVersionSettingsUI();

  if (storageVal) {
    if (deferredStorageSizeTimer) {
      clearTimeout(deferredStorageSizeTimer);
      deferredStorageSizeTimer = null;
    }
    const rawStr = memoryFallbackStorage || '';
    const approxKb = Math.max(1, Math.round(rawStr.length / 1024));
    storageVal.textContent = `${toPersianDigits(approxKb)} کیلوبایت ‹`;
    deferredStorageSizeTimer = setTimeout(() => {
      deferredStorageSizeTimer = null;
      const latestEl = document.getElementById('tg-val-storage-size');
      if (!latestEl) return;
      const latestStr = memoryFallbackStorage || '';
      const bytes = latestStr.length ? new Blob([latestStr]).size : 0;
      const exactKb = Math.max(1, Math.round(bytes / 1024));
      latestEl.textContent = `${toPersianDigits(exactKb)} کیلوبایت ‹`;
    }, 0);
  }
}

function renderSecondaryTabViews(targetTab = null, options = {}) {
  const scope = targetTab || state.activeTab;
  if (scope === 'stats') {
    renderStatsTabView(options);
  } else if (scope === 'settings') {
    renderSettingsTabView(options);
  } else if (scope === 'all') {
    renderStatsTabView(options);
    renderSettingsTabView(options);
  }
}
const activeBlobStretchAnims = new WeakMap();

function isReducedMotionActive() {
  if (state.motionProfile === 'calm' || state.activeGpuTier === 'performance') return true;
  try {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    return false;
  }
}

function triggerBlobStretch(blobEl, stepDistance = 1) {
  if (!blobEl || isReducedMotionActive()) return;
  const isVertical = blobEl.id === 'rail-nav-indicator-blob';
  if (hasFlowMotion()) {
    window.FlowMotion.pillStretch(blobEl, stepDistance, isVertical ? 'y' : 'x');
    return;
  }
  const dist = Math.max(1, Math.min(3, Number(stepDistance) || 1));
  const stretch = dist === 1 ? 1.08 : dist === 2 ? 1.13 : 1.18;
  const squash = dist === 1 ? 0.95 : dist === 2 ? 0.93 : 0.91;
  if (typeof blobEl.animate === 'function') {
    const prevAnim = activeBlobStretchAnims.get(blobEl);
    if (prevAnim) {
      try {
        prevAnim.cancel();
      } catch (e) {}
      activeBlobStretchAnims.delete(blobEl);
    }
    const peak = isVertical
      ? `scale3d(${squash}, ${stretch}, 1)`
      : `scale3d(${stretch}, ${squash}, 1)`;
    const rebound = isVertical
      ? 'scale3d(1.01, 0.985, 1)'
      : 'scale3d(0.985, 1.01, 1)';
    const anim = blobEl.animate(
      [
        { transform: 'scale3d(1, 1, 1)' },
        { transform: peak, offset: 0.34 },
        { transform: rebound, offset: 0.72 },
        { transform: 'scale3d(1, 1, 1)' },
      ],
      {
        duration: Math.max(150, Math.round(250 * getMotionScaleFactor())),
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        fill: 'none',
      }
    );
    activeBlobStretchAnims.set(blobEl, anim);
    const cleanup = () => {
      if (activeBlobStretchAnims.get(blobEl) === anim) {
        activeBlobStretchAnims.delete(blobEl);
      }
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    return;
  }
  blobEl.classList.remove('is-stretching');
  requestAnimationFrame(() => blobEl.classList.add('is-stretching'));
}

function animateMetricPop(el) {
  if (!el || isReducedMotionActive()) return;
  if (hasFlowMotion()) {
    window.FlowMotion.metricPop(el);
    return;
  }
  triggerTransientMotionClass(el, 'is-metric-updating', 280);
}

function setTaskFilter(nextFilter, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const filterOrder = ['all', 'active', 'completed', 'urgent', 'habit'];
  const oldIdx = filterOrder.indexOf(state.filter);
  const newIdx = filterOrder.indexOf(nextFilter);
  state.filter = nextFilter;

  syncDynamicPillIndicator({
    barId: 'task-filter-pill-bar',
    indicatorId: 'task-filter-indicator',
    blobId: 'task-filter-indicator-blob',
    btnSelector: '.filter-chip',
    activeValue: nextFilter,
    dataAttr: 'filter',
    stepDistance: oldIdx >= 0 && newIdx >= 0 ? Math.abs(newIdx - oldIdx) : 0,
    animateStretch: !fromScrub && oldIdx !== newIdx,
    fromScrub,
  });

  syncTasksFilterActiveBadge();
  renderTasks({ cascade: !fromScrub });
}

function handleSmartTabReTap(tabName) {
  if (tabName === 'tasks') {
    if (window.scrollY > 24) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      playTactileSound('pop');
      return;
    }
    if (state.selectedDayView !== 'today') {
      setSelectedDayView('today');
      return;
    }
    if (state.filter !== 'all' || state.folderFilter !== 'all' || state.searchQuery.trim()) {
      state.folderFilter = 'all';
      state.searchQuery = '';
      setTasksSearchOpen(false, { clearOnClose: true });
      setTasksFilterDrawerOpen(false);
      setTaskFilter('all', { fromScrub: false });
      renderFolderFilterChips();
      syncTasksFilterActiveBadge();
      updateHeaderAndProgress();
      playTactileSound('pop');
      triggerIslandToast('✨', 'نمایش همه کارهای امروز');
      return;
    }
  } else if (tabName === 'settings') {
    const islandSub = document.getElementById('tg-island-subpage');
    if (islandSub && !islandSub.classList.contains('hidden')) {
      closeIslandSettingsSubpage();
      return;
    }
    const sub = document.getElementById('tg-appearance-subpage');
    if (sub && !sub.classList.contains('hidden')) {
      closeAppearanceSettingsSubpage();
      return;
    }
  }

  if (window.scrollY > 24) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    playTactileSound('pop');
  }
}

/* ==================== موتور تعویض تب پیش‌گرم با عمق نرم ۱۲۰ هرتز (v5.3.6 — Soft Depth Settle بدون تکان افقی عصبی) ==================== */
const TabTransitionEngine = (() => {
  let activeEnterAnim = null;
  let activeEnteringEl = null;

  const resetEnteringStyles = (el) => {
    if (!el) return;
    el.classList.remove(
      'is-tab-animating',
      'is-tab-entering',
      'is-entering-depth',
      'is-entering-from-left',
      'is-entering-from-right'
    );
    el.style.transform = '';
    el.style.opacity = '';
  };

  const stopAll = () => {
    if (activeEnterAnim) {
      try {
        activeEnterAnim.onfinish = null;
        activeEnterAnim.oncancel = null;
        activeEnterAnim.cancel();
      } catch (e) {}
      activeEnterAnim = null;
    }
    if (activeEnteringEl) {
      resetEnteringStyles(activeEnteringEl);
      activeEnteringEl = null;
    }
  };

  /* آماده‌سازی پیش از Commit در فریم ۰ تا هیچ فلاش خامی پیش از شروع انیمیشن عمقی رخ ندهد */
  const prepareDepthEnter = (incomingEl) => {
    stopAll();
    if (!incomingEl) return;
    const reduced = isReducedMotionActive();
    activeEnteringEl = incomingEl;
    incomingEl.classList.add('is-tab-animating', 'is-tab-entering');
    if (typeof incomingEl.animate === 'function') {
      incomingEl.style.opacity = reduced ? '0.55' : '0.42';
      incomingEl.style.transform = reduced ? '' : 'scale3d(0.992, 0.992, 1)';
    }
  };

  /* اجرای نشست عمقی آرام روی ترد کامپوزیتور GPU هم‌فاز با لحظه Commit فنر نوبار (صفر لغزش افقی) */
  const commitDepthEnter = (incomingEl) => {
    if (!incomingEl) return;
    const reduced = isReducedMotionActive();
    const scale = getMotionScaleFactor();
    const supportsWaapi = typeof incomingEl.animate === 'function';

    if (!supportsWaapi) {
      incomingEl.style.opacity = '';
      incomingEl.style.transform = '';
      if (!reduced) {
        incomingEl.classList.add('is-entering-depth');
      }
      return;
    }

    const enterDuration = Math.max(115, Math.round((reduced ? 120 : 190) * scale));
    activeEnteringEl = incomingEl;
    incomingEl.classList.add('is-tab-animating', 'is-tab-entering');

    const enterFrames = reduced
      ? [{ opacity: '0.55' }, { opacity: '1' }]
      : [
          { opacity: '0.42', transform: 'scale3d(0.992, 0.992, 1)' },
          { opacity: '1', transform: 'scale3d(1, 1, 1)' },
        ];

    const anim = incomingEl.animate(enterFrames, {
      duration: enterDuration,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'none',
    });

    incomingEl.style.opacity = '';
    incomingEl.style.transform = '';

    activeEnterAnim = anim;
    const finalize = () => {
      if (activeEnterAnim === anim) {
        activeEnterAnim = null;
      }
      resetEnteringStyles(incomingEl);
      if (activeEnteringEl === incomingEl) {
        activeEnteringEl = null;
      }
    };
    anim.onfinish = finalize;
    anim.oncancel = finalize;
  };

  return {
    stopAll,
    prepareDepthEnter,
    commitDepthEnter,
  };
})();

/* ==================== موتور فنری مخملی ۱۲۰ هرتز سبک iOS نوبار پایین (v5.3.6 — Apple Response 0.32–0.36s، ۴۴ کی‌فریم، رنگ ثابت و Counter-Scale) ==================== */
const BottomNavSpringEngine = (() => {
  const TAB_ORDER = ['tasks', 'focus', 'stats', 'settings'];
  let restingPos = 0;
  let currentScaleX = 1;
  let currentScaleY = 1;
  let pendingStartVel = 0;
  let windowAnim = null;
  let trackAnim = null;
  let iconPopAnim = null;
  let activePulseAnim = null;
  let activeTraj = null;
  let isPressedLift = false;
  let isScrubLift = false;

  const getNodes = () => ({
    indicator: document.getElementById('tg-nav-indicator'),
    track: document.getElementById('tg-nav-active-track'),
  });

  /* اعمال هم‌زمان موقعیت و مقیاس روی پنجره کپسول و جبران دقیق ریاضی (1/sx, 1/sy) روی ریل آیکون و متن فارسی (خطای 0.000px) */
  const formatTransforms = (slotPos, sx = 1, sy = 1) => {
    const safeSx = Math.max(0.88, Math.min(1.16, sx));
    const safeSy = Math.max(0.88, Math.min(1.16, sy));
    const hasScale = Math.abs(safeSx - 1) > 0.0008 || Math.abs(safeSy - 1) > 0.0008;
    const winTransform = hasScale
      ? `translate3d(${(-slotPos * 100).toFixed(3)}%, 0, 0) scale3d(${safeSx.toFixed(4)}, ${safeSy.toFixed(4)}, 1)`
      : `translate3d(${(-slotPos * 100).toFixed(3)}%, 0, 0)`;
    const trackTransform = hasScale
      ? `scale3d(${(1 / safeSx).toFixed(5)}, ${(1 / safeSy).toFixed(5)}, 1) translate3d(${(slotPos * 25).toFixed(3)}%, 0, 0)`
      : `translate3d(${(slotPos * 25).toFixed(3)}%, 0, 0)`;
    return { winTransform, trackTransform };
  };

  const applyStaticState = (slotPos, sx = 1, sy = 1) => {
    const { indicator, track } = getNodes();
    currentScaleX = sx;
    currentScaleY = sy;
    if (!indicator) return;
    const { winTransform, trackTransform } = formatTransforms(slotPos, sx, sy);
    indicator.style.transform = winTransform;
    if (track) {
      track.style.transform = trackTransform;
    }
  };

  const syncVisualStateClasses = () => {
    const { indicator } = getNodes();
    if (!indicator) return;
    indicator.classList.toggle('is-pressing', isPressedLift);
    indicator.classList.toggle('is-scrubbing', isScrubLift);
  };

  /* نمونه‌برداری دقیق لحظه‌ای از موقعیت، سرعت و مقیاس فنر جاری (صفر getComputedStyle و صفر Reflow) */
  const sampleLiveState = (now = performance.now()) => {
    if (!activeTraj) {
      return { pos: restingPos, vel: pendingStartVel, sx: currentScaleX, sy: currentScaleY };
    }
    const elapsed = now - activeTraj.startMs;
    if (elapsed <= 0) {
      return {
        pos: activeTraj.startPos,
        vel: activeTraj.startVel,
        sx: activeTraj.startSx,
        sy: activeTraj.startSy,
      };
    }
    if (elapsed >= activeTraj.durationMs) {
      return { pos: activeTraj.targetPos, vel: 0, sx: 1, sy: 1 };
    }
    const frac = elapsed / activeTraj.durationMs;
    const fIdx = frac * activeTraj.maxIdx;
    const i0 = Math.min(activeTraj.maxIdx, Math.floor(fIdx));
    const i1 = Math.min(activeTraj.maxIdx, i0 + 1);
    const alpha = fIdx - i0;
    const pos = activeTraj.posArr[i0] + (activeTraj.posArr[i1] - activeTraj.posArr[i0]) * alpha;
    const vel = activeTraj.velArr[i0] + (activeTraj.velArr[i1] - activeTraj.velArr[i0]) * alpha;
    const sx = activeTraj.sxArr[i0] + (activeTraj.sxArr[i1] - activeTraj.sxArr[i0]) * alpha;
    const sy = activeTraj.syArr[i0] + (activeTraj.syArr[i1] - activeTraj.syArr[i0]) * alpha;
    return { pos, vel, sx, sy };
  };

  const cancelRunningAnims = () => {
    if (windowAnim) {
      try {
        windowAnim.onfinish = null;
        windowAnim.oncancel = null;
        windowAnim.cancel();
      } catch (e) {}
      windowAnim = null;
    }
    if (trackAnim) {
      try {
        trackAnim.onfinish = null;
        trackAnim.oncancel = null;
        trackAnim.cancel();
      } catch (e) {}
      trackAnim = null;
    }
    if (iconPopAnim) {
      try {
        iconPopAnim.cancel();
      } catch (e) {}
      iconPopAnim = null;
    }
    activeTraj = null;
  };

  /* فریز موقعیت و سرعت زنده در لحظه پیش از Commit یک‌فریمه تا در تپ‌های رگباری هیچ پرشی رخ ندهد */
  const holdLiveForCommit = (overrideVelocity = null) => {
    const live = sampleLiveState();
    cancelRunningAnims();
    restingPos = live.pos;
    pendingStartVel = Number.isFinite(overrideVelocity) ? overrideVelocity : live.vel;
    isPressedLift = false;
    isScrubLift = false;
    syncVisualStateClasses();
    applyStaticState(live.pos, live.sx, live.sy);
  };

  /* پیش‌محاسبه فنر مخملی ادراکی اپل (Response 0.32–0.36s، ۴۴ کی‌فریم ~۸.۵ms برای ۱۲۰Hz واقعی + کشش سرعتی ۵.۵٪ تا ۸.۵٪) */
  const buildSpringTrajectory = (
    startPos,
    targetPos,
    startVel,
    { stiffness, damping, scale = 1, startSx = 1, startSy = 1, isGestureRelease = false }
  ) => {
    const dt = 0.002;
    const maxSteps = isGestureRelease ? 230 : 220;
    let p = startPos;
    let v = Math.max(-18, Math.min(18, startVel));
    const posArr = new Float32Array(maxSteps + 1);
    const velArr = new Float32Array(maxSteps + 1);
    const sxArr = new Float32Array(maxSteps + 1);
    const syArr = new Float32Array(maxSteps + 1);
    posArr[0] = p;
    velArr[0] = v;
    let settledStep = maxSteps;

    for (let s = 1; s <= maxSteps; s++) {
      const a = -stiffness * (p - targetPos) - damping * v;
      v += a * dt;
      p += v * dt;
      posArr[s] = p;
      velArr[s] = v;
      if (s > 55 && Math.abs(p - targetPos) < 0.0025 && Math.abs(v) < 0.032) {
        settledStep = s;
        break;
      }
    }

    const durationMs = Math.max(210, Math.round(settledStep * dt * 1000 * scale));
    const dist = Math.abs(targetPos - startPos);

    /* محاسبه دقیق لحظه ورود کپسول به خانه مقصد از روی posArr برای هم‌فازی ضرب آیکون */
    let arriveStep = Math.round(settledStep * 0.34);
    const arrivalThreshold = Math.max(0.18, 0.24 * dist);
    for (let s = 0; s <= settledStep; s++) {
      if (Math.abs(posArr[s] - targetPos) <= arrivalThreshold) {
        arriveStep = s;
        break;
      }
    }
    const arrivalDelayMs = Math.max(32, Math.round((arriveStep / Math.max(1, settledStep)) * durationMs));

    /* منحنی اشباع نرم کشش سرعتی (+5.5%..+8.5% X و -2.5%..-3.8% Y) + نشست مخملی مقیاس بلندشدن */
    for (let s = 0; s <= settledStep; s++) {
      const u = s / Math.max(1, settledStep);
      const liftDecay = Math.pow(1 - Math.min(1, u / 0.58), 2.1);
      const tailFade = u > 0.86 ? (1 - u) / 0.14 : 1;
      const velStretch = Math.min(0.085, 0.085 * Math.tanh(Math.abs(velArr[s]) / 10.0)) * tailFade;
      const baseSx = 1 + (startSx - 1) * liftDecay;
      const baseSy = 1 + (startSy - 1) * liftDecay;
      sxArr[s] = s === settledStep ? 1 : baseSx + velStretch;
      syArr[s] = s === settledStep ? 1 : baseSy - velStretch * 0.45;
    }

    const sampleCount = 44;
    const windowFrames = new Array(sampleCount);
    const trackFrames = new Array(sampleCount);

    for (let i = 0; i < sampleCount; i++) {
      const u = i / (sampleCount - 1);
      const offset = i === sampleCount - 1 ? 1 : Number(u.toFixed(4));
      let val;
      let sx;
      let sy;
      if (i === sampleCount - 1) {
        val = targetPos;
        sx = 1;
        sy = 1;
      } else {
        const idx = Math.min(settledStep, Math.round(u * settledStep));
        const rawVal = posArr[idx];
        const tailBlend = u > 0.90 ? (u - 0.90) / 0.10 : 0;
        val = rawVal * (1 - tailBlend) + targetPos * tailBlend;
        sx = sxArr[idx] * (1 - tailBlend) + 1 * tailBlend;
        sy = syArr[idx] * (1 - tailBlend) + 1 * tailBlend;
      }
      const { winTransform, trackTransform } = formatTransforms(val, sx, sy);
      windowFrames[i] = { offset, transform: winTransform };
      trackFrames[i] = { offset, transform: trackTransform };
    }

    return {
      durationMs,
      arrivalDelayMs,
      windowFrames,
      trackFrames,
      posArr,
      velArr,
      sxArr,
      syArr,
      maxIdx: settledStep,
      startPos,
      startVel: Math.max(-18, Math.min(18, startVel)),
      startSx,
      startSy,
      targetPos,
    };
  };

  const snapTo = (slotIdx) => {
    const clamped = Math.max(0, Math.min(TAB_ORDER.length - 1, Number(slotIdx) || 0));
    cancelRunningAnims();
    pendingStartVel = 0;
    isPressedLift = false;
    isScrubLift = false;
    syncVisualStateClasses();
    restingPos = clamped;
    applyStaticState(clamped, 1, 1);
  };

  /* بلند شدن لمسی مخملی کپسول (scale 1.04 با رنگ کاملاً ثابت) هنگام نگه داشتن انگشت روی تب فعال */
  const setPressing = (pressing) => {
    const next = Boolean(pressing);
    if (isPressedLift === next) return;
    isPressedLift = next;
    syncVisualStateClasses();

    if (isScrubLift || isReducedMotionActive()) return;
    const { indicator, track } = getNodes();
    if (!indicator || typeof indicator.animate !== 'function') return;

    const live = sampleLiveState();
    if (activeTraj) return;

    const targetScale = next ? 1.04 : 1;
    const fromT = formatTransforms(live.pos, live.sx, live.sy);
    const toT = formatTransforms(live.pos, targetScale, targetScale);
    cancelRunningAnims();
    applyStaticState(live.pos, targetScale, targetScale);

    const animOpts = {
      duration: next ? 130 : 165,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'none',
    };
    windowAnim = indicator.animate([{ transform: fromT.winTransform }, { transform: toT.winTransform }], animOpts);
    trackAnim = track
      ? track.animate([{ transform: fromT.trackTransform }, { transform: toT.trackTransform }], animOpts)
      : null;
  };

  const setScrubbing = (scrubbing) => {
    isScrubLift = Boolean(scrubbing);
    if (isScrubLift) {
      isPressedLift = false;
      }
    syncVisualStateClasses();
  };

  const springTo = (slotIdx, options = {}) => {
    const clamped = Math.max(0, Math.min(TAB_ORDER.length - 1, Number(slotIdx) || 0));
    const { indicator, track } = getNodes();
    if (!indicator) {
      restingPos = clamped;
      pendingStartVel = 0;
      return;
    }

    if (options.instant) {
      snapTo(clamped);
      return;
    }

    const live = sampleLiveState();
    const startPos = live.pos;
    const startVel = Number.isFinite(options.velocity) ? options.velocity : live.vel;
    const startSx = live.sx;
    const startSy = live.sy;

    cancelRunningAnims();
    pendingStartVel = 0;
    isPressedLift = false;
    isScrubLift = false;
    restingPos = startPos;
    applyStaticState(startPos, startSx, startSy);

    const dist = Math.abs(clamped - startPos);
    const scaleDelta = Math.abs(startSx - 1) + Math.abs(startSy - 1);
    if (dist < 0.002 && Math.abs(startVel) < 0.03 && scaleDelta < 0.004) {
      snapTo(clamped);
      return;
    }

    const reduced = isReducedMotionActive();
    const scale = getMotionScaleFactor();
    const isGestureRelease = Boolean(options.isGestureRelease);
    const supportsWaapi = typeof indicator.animate === 'function';

    if (!supportsWaapi) {
      snapTo(clamped);
      return;
    }

    let durationMs;
    let arrivalDelayMs = 110;
    let windowFrames;
    let trackFrames;
    let traj = null;

    if (reduced) {
      durationMs = 100;
        syncVisualStateClasses();
      const fromT = formatTransforms(startPos, 1, 1);
      const toT = formatTransforms(clamped, 1, 1);
      windowFrames = [{ transform: fromT.winTransform }, { transform: toT.winTransform }];
      trackFrames = [{ transform: fromT.trackTransform }, { transform: toT.trackTransform }];
    } else {
      syncVisualStateClasses();

      let stiffness;
      let damping;
      if (isGestureRelease) {
        /* فنر پرتاب انگشت با مومنتوم واقعی (zeta = 0.84، ~1–1.5% نشست فیزیکی نرم) */
        if (dist > 1.25) {
          stiffness = 345;
          damping = 31.2;
        } else {
          stiffness = 390;
          damping = 33.2;
        }
      } else if (dist > 2.2) {
        /* فنر مخملی اپل برای پرش ۳ تب (Response = 0.36s, zeta = 0.93) */
        stiffness = 305;
        damping = 32.5;
      } else if (dist > 1.25) {
        /* فنر مخملی اپل برای پرش ۲ تب (Response = 0.34s, zeta = 0.93) */
        stiffness = 345;
        damping = 34.6;
      } else {
        /* فنر مخملی اپل برای تپ مجاور (Response = 0.32s, zeta = 0.93) */
        stiffness = 390;
        damping = 36.7;
      }
      traj = buildSpringTrajectory(startPos, clamped, startVel, {
        stiffness,
        damping,
        scale,
        startSx,
        startSy,
        isGestureRelease,
      });
      durationMs = traj.durationMs;
      arrivalDelayMs = traj.arrivalDelayMs;
      windowFrames = traj.windowFrames;
      trackFrames = traj.trackFrames;
    }

    const animOpts = {
      duration: durationMs,
      easing: reduced ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'linear',
      fill: 'forwards',
    };

    const wAnim = indicator.animate(windowFrames, animOpts);
    const tAnim = track ? track.animate(trackFrames, animOpts) : null;
    windowAnim = wAnim;
    trackAnim = tAnim;

    if (traj) {
      activeTraj = {
        startMs: performance.now(),
        durationMs,
        posArr: traj.posArr,
        velArr: traj.velArr,
        sxArr: traj.sxArr,
        syArr: traj.syArr,
        maxIdx: traj.maxIdx,
        startPos,
        startVel,
        startSx,
        startSy,
        targetPos: clamped,
      };
    } else {
      activeTraj = null;
    }

    /* ضرب بسیار لطیف آیکون مقصد دقیقاً در لحظه واقعی رسیدن کپسول به خانه مقصد */
    if (!reduced && dist >= 0.25 && track) {
      const tabKey = TAB_ORDER[clamped];
      const iconSvg = track.querySelector(`.tg-nav-active-slot[data-active-slot="${tabKey}"] svg`);
      if (iconSvg && typeof iconSvg.animate === 'function') {
        try {
          iconPopAnim = iconSvg.animate(
            [
              { transform: 'scale3d(1, 1, 1) translate3d(0, 0, 0)' },
              { transform: 'scale3d(1.07, 1.07, 1) translate3d(0, -1px, 0)', offset: 0.42 },
              { transform: 'scale3d(0.992, 0.992, 1) translate3d(0, 0, 0)', offset: 0.78 },
              { transform: 'scale3d(1, 1, 1) translate3d(0, 0, 0)' },
            ],
            {
              duration: Math.max(135, Math.round(175 * scale)),
              delay: arrivalDelayMs,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'none',
            }
          );
        } catch (e) {}
      }
    }

    const finalize = () => {
      if (windowAnim !== wAnim) return;
      restingPos = clamped;
      pendingStartVel = 0;
      activeTraj = null;
        syncVisualStateClasses();
      applyStaticState(clamped, 1, 1);
      try {
        wAnim.cancel();
      } catch (e) {}
      if (tAnim) {
        try {
          tAnim.cancel();
        } catch (e) {}
      }
      windowAnim = null;
      trackAnim = null;
    };

    wAnim.onfinish = finalize;
  };

  /* ردگیری مستقیم ۱:۱ هنگام کشیدن انگشت با بلندشدن مخملی کپسول (1.04) و فشردگی نرم دیواره در Rubber-Banding */
  const setLiveScrub = (dampedSlot, edgeOvershoot = 0) => {
    cancelRunningAnims();
    pendingStartVel = 0;
    restingPos = dampedSlot;
    const reduced = isReducedMotionActive();
    if (reduced) {
      applyStaticState(dampedSlot, 1, 1);
      return;
    }
    const baseLift = 1.04;
    const edgeSquash = Math.min(0.044, Math.abs(edgeOvershoot) * 0.16);
    const sx = baseLift - edgeSquash;
    const sy = baseLift + edgeSquash * 0.45;
    applyStaticState(dampedSlot, sx, sy);
  };

  const pulseCurrent = (slotIdx) => {
    if (isReducedMotionActive()) return;
    const { track } = getNodes();
    const tabKey = TAB_ORDER[Math.max(0, Math.min(TAB_ORDER.length - 1, Number(slotIdx) || 0))];
    const slotEl = track?.querySelector(`.tg-nav-active-slot[data-active-slot="${tabKey}"]`);
    if (slotEl && typeof slotEl.animate === 'function') {
      if (activePulseAnim) {
        try {
          activePulseAnim.cancel();
        } catch (e) {}
      }
      activePulseAnim = slotEl.animate(
        [
          { transform: 'scale3d(1, 1, 1)' },
          { transform: 'scale3d(0.93, 0.93, 1)', offset: 0.36 },
          { transform: 'scale3d(1, 1, 1)' },
        ],
        { duration: 175, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' }
      );
    }
  };

  return {
    snapTo,
    holdLiveForCommit,
    springTo,
    setPressing,
    setScrubbing,
    setLiveScrub,
    pulseCurrent,
    getPosition: () => sampleLiveState().pos,
  };
})();

function switchTab(tabName, options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const tabOrder = ['tasks', 'focus', 'stats', 'settings'];
  const prevTabName = state.activeTab;
  const oldIdx = Math.max(0, tabOrder.indexOf(prevTabName));
  const newIdx = Math.max(0, tabOrder.indexOf(tabName));
  const stepDelta = newIdx - oldIdx;
  const isSameTab = stepDelta === 0;

  if (isSameTab) {
    if (!fromScrub) {
      BottomNavSpringEngine.pulseCurrent(newIdx);
      if (window.innerWidth >= 1024) {
        triggerBlobStretch(document.getElementById('rail-nav-indicator-blob'), 1);
      }
      handleSmartTabReTap(tabName);
    }
    return;
  }

  const targetView = document.getElementById(`tab-view-${tabName}`);

  // ==================== فاز ۱: پاک‌سازی و نوشتن دسته‌ای پیش از Commit (صفر Forced Reflow) ====================
  if (pendingTabCommitRafId !== null) {
    cancelAnimationFrame(pendingTabCommitRafId);
    pendingTabCommitRafId = null;
  }

  BottomNavSpringEngine.holdLiveForCommit(
    Number.isFinite(options.releaseVelocitySlots) ? options.releaseVelocitySlots : null
  );
  TabTransitionEngine.stopAll();

  if (isHomeMoreMenuOpen()) {
    closeHomeMoreMenu(true);
  }

  state.activeTab = tabName;
  if (tabName !== 'focus' && state.zenMode) {
    setZenMode(false, { silent: true });
  }

  stopDynamicIslandLiveDemo(true);
  if (tabName === 'settings') {
    document.getElementById('tg-appearance-subpage')?.classList.add('hidden');
    document.getElementById('tg-appearance-subpage')?.classList.remove('flex');
    document.getElementById('tg-island-subpage')?.classList.add('hidden');
    document.getElementById('tg-island-subpage')?.classList.remove('flex');
    document.getElementById('tg-settings-main')?.classList.remove('hidden');
  }

  /* سوئیچ پیش‌گرم با .is-tab-hidden + inert (صفر display:none و صفر تخریب درخت Layout) */
  document.querySelectorAll('.tab-view').forEach((view) => {
    const isTarget = view === targetView;
    view.classList.remove('hidden', 'is-entering-depth', 'is-entering-from-left', 'is-entering-from-right');
    view.classList.toggle('is-tab-hidden', !isTarget);
    view.setAttribute('aria-hidden', isTarget ? 'false' : 'true');
    try {
      view.inert = !isTarget;
    } catch (e) {}
  });

  // بازرندر هوشمند صرفاً در صورت تغییر داده (Dirty-Flag Gating)
  if (tabName === 'tasks') {
    syncTaskViewModeUI({ fromScrub: true });
    const activeDayKey = state.selectedDayView || 'today';
    const timelineNeedsTick =
      state.taskViewMode === 'timeline' && getCurrentClockMeta().key !== lastTimelineNowMinuteKey;
    if (dirtyDayChannels.has(activeDayKey) || timelineNeedsTick) {
      renderTasks({ cascade: false });
    }
  } else if (tabName === 'stats') {
    renderStatsTabView();
  } else if (tabName === 'settings') {
    renderSettingsTabView();
  }

  document.querySelectorAll('.tg-nav-btn, .rail-nav-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle('is-active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
    btn.classList.remove('is-bouncing');
  });

  syncDynamicIslandHiddenState();
  if (window.innerWidth >= 1024) {
    syncDesktopRailUI();
  }

  /* آماده‌سازی حالت شروع عمق نرم روی تب مقصد پیش از Commit (بدون فلاش opacity: 1) */
  TabTransitionEngine.prepareDepthEnter(targetView);

  // ==================== فاز ۲: شلیک هم‌فاز در مرز Commit (تک-rAF: فنر نوبار + عمق نرم تب + صدا + لمس از ۰٪ واقعی) ====================
  const releaseVelocity = options.releaseVelocitySlots;
  pendingTabCommitRafId = requestAnimationFrame(() => {
    pendingTabCommitRafId = null;

    syncBottomNavIndicator({
      instant: false,
      isGestureRelease: fromScrub,
      velocity: releaseVelocity,
    });

    TabTransitionEngine.commitDepthEnter(targetView);

    if (!fromScrub) {
      if (window.innerWidth >= 1024) {
        triggerBlobStretch(document.getElementById('rail-nav-indicator-blob'), Math.abs(stepDelta));
      }
      playTactileSound('nav-step', stepDelta);
      triggerHaptic(8);
    }

    if (tabName === 'tasks') {
      const filterDrawer = document.getElementById('tasks-filter-drawer-wrap');
      if (filterDrawer && !filterDrawer.classList.contains('hidden')) {
        syncDynamicPillIndicator({
          barId: 'task-filter-pill-bar',
          indicatorId: 'task-filter-indicator',
          blobId: 'task-filter-indicator-blob',
          btnSelector: '.filter-chip',
          activeValue: state.filter,
          dataAttr: 'filter',
          animateStretch: false,
          fromScrub: true,
        });
      }
    }
  });

  // تعویق کارهای غیربصری (مدیریت تاریخچه دکمه Back) به پس از نقاشی فریم اول
  if (typeof syncBackLayerCallback === 'function') {
    if (deferredBackLayerTimer) {
      clearTimeout(deferredBackLayerTimer);
    }
    deferredBackLayerTimer = setTimeout(() => {
      deferredBackLayerTimer = null;
      if (typeof syncBackLayerCallback === 'function') {
        syncBackLayerCallback();
      }
    }, 0);
  }
}

/* ==================== همگام‌سازی فنری کپسول نوبار پایین (صفر خوانش Layout) ==================== */
function syncBottomNavIndicator(options = {}) {
  const tabOrder = ['tasks', 'focus', 'stats', 'settings'];
  const activeIdx = Math.max(0, tabOrder.indexOf(state.activeTab));

  if (bottomNavSettleTimer) {
    clearTimeout(bottomNavSettleTimer);
    bottomNavSettleTimer = null;
  }

  if (options.instant) {
    BottomNavSpringEngine.snapTo(activeIdx);
    return;
  }

  BottomNavSpringEngine.springTo(activeIdx, {
    instant: false,
    isGestureRelease: Boolean(options.isGestureRelease),
    velocity: options.velocity,
  });
}

/* ==================== لمس ۰ms روی pointerup + اسکرول انگشتی ۱:۱ با حفظ Grab Offset و مومنتوم iOS ==================== */
function setupBottomNavScrubbing() {
  const barEl = document.getElementById('tg-nav-pill') || document.querySelector('.tg-nav-pill');
  if (!barEl) return;

  const tabOrder = ['tasks', 'focus', 'stats', 'settings'];
  const edgeInset = 4;

  let activePointerId = null;
  let isTracking = false;
  let isScrubbing = false;
  let suppressClickUntil = 0;
  let pressedTab = null;
  let startX = 0;
  let startY = 0;
  let latestX = 0;
  let barRight = 0;
  let usableWidth = 1;
  let grabOffsetSlots = 0;
  let hoveredIdx = 0;
  let currentDampedSlot = 0;
  let samples = [];
  let rafId = null;

  const computeVelocitySlotsPerSec = () => {
    if (samples.length < 2) return 0;
    const newest = samples[samples.length - 1];
    let oldest = samples[0];
    for (let i = samples.length - 2; i >= 0; i--) {
      if (newest.t - samples[i].t >= 42) {
        oldest = samples[i];
        break;
      }
    }
    const dt = Math.max(8, newest.t - oldest.t);
    const slotW = Math.max(1, usableWidth / tabOrder.length);
    /* در RTL حرکت به چپ (کاهش clientX) معادل افزایش اندیس تب است */
    return ((oldest.x - newest.x) / slotW) / (dt / 1000);
  };

  const renderScrubFrame = () => {
    rafId = null;
    if (!isScrubbing) return;

    const relOffset = barRight - edgeInset - latestX;
    const rawSlotPos = (relOffset / usableWidth) * tabOrder.length - 0.5 + grabOffsetSlots;
    const minSlot = 0;
    const maxSlot = tabOrder.length - 1;
    let dampedSlot = rawSlotPos;
    let edgeOvershoot = 0;

    if (rawSlotPos < minSlot) {
      edgeOvershoot = rawSlotPos - minSlot;
      dampedSlot = minSlot + computeIosRubberBand(edgeOvershoot, 0.28);
    } else if (rawSlotPos > maxSlot) {
      edgeOvershoot = rawSlotPos - maxSlot;
      dampedSlot = maxSlot + computeIosRubberBand(edgeOvershoot, 0.28);
    }
    currentDampedSlot = dampedSlot;

    BottomNavSpringEngine.setLiveScrub(dampedSlot, edgeOvershoot);

    const nextIdx = Math.max(0, Math.min(tabOrder.length - 1, Math.round(dampedSlot)));
    if (nextIdx !== hoveredIdx) {
      const stepDir = nextIdx - hoveredIdx;
      hoveredIdx = nextIdx;
      triggerHaptic(5);
      playTactileSound('scrub-tick', stepDir);
    }
  };

  /* جلوگیری قطعی از اجرای دوبل توسط رویداد تأخیری click پس از اجرای مستقیم در pointerup یا اسکرول انگشتی */
  barEl.addEventListener(
    'click',
    (e) => {
      if (performance.now() < suppressClickUntil) {
        e.stopImmediatePropagation();
        e.preventDefault();
        suppressClickUntil = 0;
      }
    },
    true
  );

  /* صفر خوانش getBoundingClientRect در pointerdown برای تپ آنی + بلند شدن لمسی مخملی کپسول فعال */
  barEl.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      isTracking = true;
      isScrubbing = false;
      startX = e.clientX;
      startY = e.clientY;
      latestX = e.clientX;
      grabOffsetSlots = 0;
      samples = [{ x: e.clientX, t: performance.now() }];
      hoveredIdx = Math.max(0, tabOrder.indexOf(state.activeTab));
      currentDampedSlot = BottomNavSpringEngine.getPosition();

      const btn = e.target.closest('.tg-nav-btn');
      pressedTab = btn ? btn.dataset.tab || null : null;
      if (pressedTab === state.activeTab) {
        BottomNavSpringEngine.setPressing(true);
      }
    },
    { passive: true }
  );

  barEl.addEventListener(
    'pointermove',
    (e) => {
      if (!isTracking || e.pointerId !== activePointerId) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!isScrubbing) {
        if (Math.abs(dy) > Math.abs(dx) * 1.25 && Math.abs(dy) > 8) {
          isTracking = false;
          activePointerId = null;
          pressedTab = null;
          BottomNavSpringEngine.setPressing(false);
          return;
        }
        if (Math.abs(dx) < 8) return;

        /* خوانش تکی مختصات نوبار صرفاً پس از شروع واقعی کشیدن انگشت + حفظ دقیق Grab Offset */
        const rect = barEl.getBoundingClientRect();
        barRight = rect.right;
        usableWidth = Math.max(1, rect.width - edgeInset * 2);

        const rawStartSlot = ((barRight - edgeInset - startX) / usableWidth) * tabOrder.length - 0.5;
        const livePos = BottomNavSpringEngine.getPosition();
        grabOffsetSlots = Math.max(-0.45, Math.min(0.45, livePos - rawStartSlot));

        isScrubbing = true;
        suppressClickUntil = performance.now() + 700;
        BottomNavSpringEngine.setScrubbing(true);
        try {
          barEl.setPointerCapture(activePointerId);
        } catch (err) {}
      }

      latestX = e.clientX;
      samples.push({ x: e.clientX, t: performance.now() });
      if (samples.length > 6) samples.shift();

      if (!rafId) {
        rafId = requestAnimationFrame(renderScrubFrame);
      }
    },
    { passive: true }
  );

  barEl.addEventListener(
    'touchmove',
    (e) => {
      if (isScrubbing && e.cancelable) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  const finishInteraction = (e, isCancel = false) => {
    if (!isTracking || (e && e.pointerId !== undefined && e.pointerId !== activePointerId)) return;

    isTracking = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (activePointerId !== null) {
      try {
        if (barEl.hasPointerCapture(activePointerId)) {
          barEl.releasePointerCapture(activePointerId);
        }
      } catch (err) {}
      activePointerId = null;
    }

    if (isScrubbing) {
      isScrubbing = false;
      BottomNavSpringEngine.setScrubbing(false);
      suppressClickUntil = performance.now() + 450;

      const releaseVelSlots = isCancel ? 0 : computeVelocitySlotsPerSec();
      samples = [];
      pressedTab = null;

      if (isCancel) {
        syncBottomNavIndicator({ instant: false, isGestureRelease: true, velocity: 0 });
        return;
      }

      /* پیش‌بینی مومنتوم اپل: پرتاب سریع به تب بعدی می‌نشیند و توقف آرام روی تب زیر انگشت */
      const projectedOffset = Math.max(-0.55, Math.min(0.55, releaseVelSlots * 0.055));
      const landedIdx = Math.max(
        0,
        Math.min(tabOrder.length - 1, Math.round(currentDampedSlot + projectedOffset))
      );
      const targetTab = tabOrder[landedIdx];

      if (targetTab && targetTab !== state.activeTab) {
        switchTab(targetTab, { fromScrub: true, releaseVelocitySlots: releaseVelSlots });
      } else {
        syncBottomNavIndicator({
          instant: false,
          isGestureRelease: true,
          velocity: releaseVelSlots,
        });
      }
      return;
    }

    /* تپ عادی بدون تأخیر ۴۰–۱۲۰ms کلیک: اجرای مستقیم switchTab در همان لحظه pointerup */
    const candidateTab = pressedTab;
    pressedTab = null;
    samples = [];
    BottomNavSpringEngine.setPressing(false);

    if (isCancel || !e) return;

    const travel = Math.hypot(e.clientX - startX, e.clientY - startY);
    if (travel > 18) return;

    const directBtn = e.target?.closest?.('.tg-nav-btn');
    let resolvedTab = directBtn?.dataset?.tab || candidateTab;
    if (!resolvedTab && typeof document.elementFromPoint === 'function') {
      const hitEl = document.elementFromPoint(e.clientX, e.clientY);
      resolvedTab = hitEl?.closest?.('.tg-nav-btn')?.dataset?.tab || null;
    }

    if (resolvedTab) {
      suppressClickUntil = performance.now() + 450;
      switchTab(resolvedTab);
    }
  };

  barEl.addEventListener('pointerup', (e) => finishInteraction(e, false));
  barEl.addEventListener('pointercancel', (e) => finishInteraction(e, true));
}

/* ==================== سر خوردن کپسول شیشه‌ای زیر انگشت ==================== */
function setupLiquidBarScrubbing({ barEl, indicatorId, blobId, items, getCurrentIndex, onSelectIndex, direction = 'rtl', edgeInset = 4 }) {
  if (!barEl || !Array.isArray(items) || items.length < 2) return;

  let startX = 0;
  let startY = 0;
  let isScrubbing = false;
  let lastIdx = 0;
  let suppressBarClick = false;
  let scrubRafPending = false;
  let pendingTranslatePct = 0;
  let cachedBarLeft = 0;
  let cachedBarRight = 0;
  let cachedUsableWidth = 1;
  const isLtr = direction === 'ltr';

  const indicatorEl = () => document.getElementById(indicatorId);
  const blobEl = () => document.getElementById(blobId);

  const applyScrubFrame = () => {
    scrubRafPending = false;
    if (!isScrubbing) return;
    const ind = indicatorEl();
    if (ind) {
      ind.style.transform = `translate3d(${pendingTranslatePct.toFixed(2)}%, 0, 0)`;
    }
  };

  barEl.addEventListener(
    'click',
    (e) => {
      if (suppressBarClick) {
        e.stopImmediatePropagation();
        e.preventDefault();
        suppressBarClick = false;
      }
    },
    true
  );

  barEl.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const rect = barEl.getBoundingClientRect();
      cachedBarLeft = rect.left;
      cachedBarRight = rect.right;
      cachedUsableWidth = Math.max(1, rect.width - edgeInset * 2);
      startX = t.clientX;
      startY = t.clientY;
      isScrubbing = false;
      lastIdx = Math.max(0, getCurrentIndex());
    },
    { passive: true }
  );

  barEl.addEventListener(
    'touchmove',
    (e) => {
      if (!startX || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (!isScrubbing) {
        if (Math.abs(dy) > Math.abs(dx) * 1.25 && Math.abs(dy) > 8) {
          startX = 0;
          return;
        }
        if (Math.abs(dx) < 8) return;
        isScrubbing = true;
        suppressBarClick = true;
        indicatorEl()?.classList.add('is-scrubbing');
        blobEl()?.classList.add('is-scrubbing-blob');
      }

      if (e.cancelable) e.preventDefault();

      const usableWidth = cachedUsableWidth;
      const relOffset = isLtr ? t.clientX - cachedBarLeft - edgeInset : cachedBarRight - edgeInset - t.clientX;
      const rawSlotPos = (relOffset / usableWidth) * items.length - 0.5;

      const minSlot = 0;
      const maxSlot = items.length - 1;
      let dampedSlot = rawSlotPos;
      if (rawSlotPos < minSlot) {
        dampedSlot = minSlot + computeIosRubberBand(rawSlotPos - minSlot, 0.35);
      } else if (rawSlotPos > maxSlot) {
        dampedSlot = maxSlot + computeIosRubberBand(rawSlotPos - maxSlot, 0.35);
      }

      pendingTranslatePct = isLtr ? dampedSlot * 100 : -dampedSlot * 100;
      if (!scrubRafPending) {
        scrubRafPending = true;
        requestAnimationFrame(applyScrubFrame);
      }

      const clampedRatio = Math.max(0, Math.min(0.9999, relOffset / usableWidth));
      const hoveredIdx = Math.floor(clampedRatio * items.length);

      if (hoveredIdx !== lastIdx) {
        const stepDir = hoveredIdx - lastIdx;
        lastIdx = hoveredIdx;
        onSelectIndex(hoveredIdx, true);
        playTactileSound('scrub-tick', stepDir);
        triggerHaptic(6);
      }
    },
    { passive: false }
  );

  const finishScrub = () => {
    startX = 0;
    if (!isScrubbing) return;
    isScrubbing = false;
    scrubRafPending = false;

    const ind = indicatorEl();
    const blb = blobEl();
    ind?.classList.remove('is-scrubbing');
    blb?.classList.remove('is-scrubbing-blob');

    if (ind) {
      ind.style.transform = `translate3d(${(isLtr ? lastIdx : -lastIdx) * 100}%, 0, 0)`;
    }
    triggerBlobStretch(blb, 1);

    setTimeout(() => {
      suppressBarClick = false;
    }, 90);
  };

  barEl.addEventListener('touchend', finishScrub);
  barEl.addEventListener('touchcancel', finishScrub);
}

/* اسکرول انگشتی برای کپسول‌های با عرض متغیر (فقط زمانی که تمام دکمه‌ها بدون اسکرول افقی جا شوند) */
function setupDynamicPillScrubbing({ barEl, indicatorId, blobId, btnSelector, dataAttr, getCurrentValue, onSelectValue }) {
  if (!barEl) return;

  let startX = 0;
  let startY = 0;
  let isScrubbing = false;
  let lastVal = '';
  let suppressBarClick = false;
  let scrubRafPending = false;
  let pendingX = 0;
  let pendingW = 0;
  let cachedButtons = [];

  const indicatorEl = () => document.getElementById(indicatorId);
  const blobEl = () => document.getElementById(blobId);

  const applyFrame = () => {
    scrubRafPending = false;
    if (!isScrubbing) return;
    const ind = indicatorEl();
    if (ind && pendingW > 0) {
      ind.style.width = `${pendingW}px`;
      ind.style.transform = `translate3d(${pendingX}px, 0, 0)`;
    }
  };

  barEl.addEventListener(
    'click',
    (e) => {
      if (suppressBarClick) {
        e.stopImmediatePropagation();
        e.preventDefault();
        suppressBarClick = false;
      }
    },
    true
  );

  barEl.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      if (barEl.scrollWidth > barEl.clientWidth + 2) {
        startX = 0;
        return;
      }
      cachedButtons = Array.from(barEl.querySelectorAll(btnSelector)).map((btn) => {
        const rect = btn.getBoundingClientRect();
        return {
          val: btn.dataset[dataAttr],
          center: rect.left + rect.width / 2,
          offsetLeft: btn.offsetLeft,
          offsetWidth: btn.offsetWidth,
        };
      });
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      isScrubbing = false;
      lastVal = getCurrentValue();
    },
    { passive: true }
  );

  barEl.addEventListener(
    'touchmove',
    (e) => {
      if (!startX || e.touches.length !== 1 || cachedButtons.length === 0) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (!isScrubbing) {
        if (Math.abs(dy) > Math.abs(dx) * 1.25 && Math.abs(dy) > 8) {
          startX = 0;
          return;
        }
        if (Math.abs(dx) < 8) return;
        isScrubbing = true;
        suppressBarClick = true;
        indicatorEl()?.classList.add('is-scrubbing');
        blobEl()?.classList.add('is-scrubbing-blob');
      }

      if (e.cancelable) e.preventDefault();

      let matchedItem = null;
      let matchedIdx = -1;
      let minDist = Infinity;
      for (let i = 0; i < cachedButtons.length; i++) {
        const item = cachedButtons[i];
        const dist = Math.abs(t.clientX - item.center);
        if (dist < minDist) {
          minDist = dist;
          matchedItem = item;
          matchedIdx = i;
        }
      }

      if (!matchedItem) return;

      pendingX = matchedItem.offsetLeft;
      pendingW = matchedItem.offsetWidth;
      if (!scrubRafPending) {
        scrubRafPending = true;
        requestAnimationFrame(applyFrame);
      }

      const nextVal = matchedItem.val;
      if (nextVal && nextVal !== lastVal) {
        const oldIdx = cachedButtons.findIndex((b) => b.val === lastVal);
        lastVal = nextVal;
        onSelectValue(nextVal, true);
        playTactileSound('scrub-tick', matchedIdx - oldIdx);
        triggerHaptic(6);
      }
    },
    { passive: false }
  );

  const finishScrub = () => {
    startX = 0;
    if (!isScrubbing) return;
    isScrubbing = false;
    scrubRafPending = false;

    const ind = indicatorEl();
    const blb = blobEl();
    ind?.classList.remove('is-scrubbing');
    blb?.classList.remove('is-scrubbing-blob');

    const activeBtn = Array.from(barEl.querySelectorAll(btnSelector)).find(
      (b) => b.dataset[dataAttr] === lastVal
    );
    if (ind && activeBtn && activeBtn.offsetWidth > 0) {
      ind.style.width = `${activeBtn.offsetWidth}px`;
      ind.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
    }
    triggerBlobStretch(blb, 1);

    setTimeout(() => {
      suppressBarClick = false;
    }, 90);
  };

  barEl.addEventListener('touchend', finishScrub);
  barEl.addEventListener('touchcancel', finishScrub);
}

/* ==================== موتور سراسری مورف شیشه‌ای تلگرامی ۱۲۰ فریم (GlassMorphEngine — WAAPI GPU + Masked Reveal) ==================== */
const GlassMorphEngine = (() => {
  const activeAnims = new WeakMap();
  const cleanupTimers = new WeakMap();
  const popoverTimers = new WeakMap();
  const modalOrigins = new WeakMap();

  const OPEN_SPRING = 'cubic-bezier(0.2, 1.08, 0.32, 1)';
  const CLOSE_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const SUBPAGE_EASE = 'cubic-bezier(0.18, 1.04, 0.32, 1)';

  const isReducedMotion = () => {
    if (state.motionProfile === 'calm') return true;
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  };

  const trackAnim = (el, anim) => {
    if (!el || !anim) return anim;
    let list = activeAnims.get(el);
    if (!list) {
      list = [];
      activeAnims.set(el, list);
    }
    list.push(anim);
    const remove = () => {
      const cur = activeAnims.get(el);
      if (!cur) return;
      const idx = cur.indexOf(anim);
      if (idx !== -1) cur.splice(idx, 1);
    };
    anim.onfinish = remove;
    anim.oncancel = remove;
    return anim;
  };

  const stop = (el) => {
    if (!el) return;
    const timer = cleanupTimers.get(el);
    if (timer) {
      clearTimeout(timer);
      cleanupTimers.delete(el);
    }
    const list = activeAnims.get(el);
    if (list && list.length) {
      list.slice().forEach((anim) => {
        try {
          anim.cancel();
        } catch (e) {}
      });
      list.length = 0;
    }
    el.classList.remove('is-glass-morphing', 'is-subpage-morphing');
    const sheet = el.classList?.contains('sheet-animate') ? el : el.querySelector?.('.sheet-animate');
    if (sheet) {
      Array.from(sheet.children).forEach((child) => {
        child.classList.remove(
          'glass-morph-content-entering',
          'glass-morph-content-visible',
          'glass-morph-content-exiting'
        );
      });
    }
  };

  const getValidRect = (el) => {
    if (!(el instanceof Element) || !el.isConnected) return null;
    try {
      const rect = el.getBoundingClientRect();
      if (!rect || (!rect.width && !rect.height)) return null;
      if (rect.bottom < -40 || rect.top > window.innerHeight + 40) return null;
      return {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      };
    } catch (e) {
      return null;
    }
  };

  const computeMorphVector = (srcRect, dstRect, isDesktop) => {
    if (!srcRect || !dstRect || !dstRect.width || !dstRect.height) {
      return {
        dx: 0,
        dy: isDesktop ? 16 : 44,
        sx: isDesktop ? 0.94 : 0.95,
        sy: isDesktop ? 0.94 : 0.96,
        hasOrigin: false,
      };
    }
    const dstCx = dstRect.left + dstRect.width / 2;
    const dstCy = dstRect.top + dstRect.height / 2;
    const rawDx = srcRect.cx - dstCx;
    const rawDy = srcRect.cy - dstCy;
    const dx = Math.max(-220, Math.min(220, Math.round(rawDx * 0.72)));
    const dy = Math.max(-260, Math.min(260, Math.round(rawDy * 0.76)));
    const ratioX = srcRect.width / Math.max(1, dstRect.width);
    const ratioY = srcRect.height / Math.max(1, dstRect.height);
    const sx = Math.max(0.58, Math.min(0.92, 0.54 + ratioX * 0.42));
    const sy = Math.max(0.58, Math.min(0.92, 0.54 + ratioY * 0.42));
    return { dx, dy, sx, sy, hasOrigin: true };
  };

  const isEnabledForModal = (modalEl) =>
    Boolean(modalEl && modalEl.dataset && modalEl.dataset.morphEngine === 'glass' && typeof modalEl.animate === 'function');

  const openModal = (modalEl, sourceEl = null) => {
    const sheet = modalEl?.querySelector('.sheet-animate');
    if (!modalEl || !sheet || typeof modalEl.animate !== 'function') return false;

    stop(modalEl);
    stop(sheet);

    const validSource = sourceEl instanceof Element ? sourceEl : null;
    const srcRect = getValidRect(validSource);
    modalOrigins.set(modalEl, { sourceEl: validSource, fallbackRect: srcRect });

    const scale = getMotionScaleFactor();
    const reduced = isReducedMotion();
    const isDesktop = window.innerWidth >= 640;
    const dstRect = sheet.getBoundingClientRect();
    const vec = reduced
      ? { dx: 0, dy: 8, sx: 0.97, sy: 0.97, hasOrigin: false }
      : computeMorphVector(srcRect, dstRect, isDesktop);

    const openDur = Math.max(170, Math.round((reduced ? 190 : vec.hasOrigin ? 360 : 320) * scale));
    const backdropDur = Math.max(140, Math.round(240 * scale));

    modalEl.classList.add('is-glass-morphing');

    // افکت Masked Content Reveal روی فرزندان مستقیم شیت
    const revealTargets = !reduced
      ? Array.from(sheet.children).filter((ch) => !ch.hasAttribute('data-sheet-handle'))
      : [];
    revealTargets.forEach((child) => {
      child.classList.remove('glass-morph-content-visible', 'glass-morph-content-exiting');
      child.classList.add('glass-morph-content-entering');
    });

    const backdropAnim = trackAnim(
      modalEl,
      modalEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: backdropDur,
        easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
        fill: 'none',
      })
    );

    const sheetAnim = trackAnim(
      sheet,
      sheet.animate(
        [
          {
            opacity: reduced ? 0 : 0.28,
            transform: `translate3d(${vec.dx}px, ${vec.dy}px, 0) scale3d(${vec.sx.toFixed(3)}, ${vec.sy.toFixed(3)}, 1)`,
          },
          {
            opacity: 1,
            transform: 'translate3d(0, 0, 0) scale3d(1, 1, 1)',
          },
        ],
        {
          duration: openDur,
          easing: reduced ? 'ease-out' : OPEN_SPRING,
          fill: 'none',
        }
      )
    );

    if (revealTargets.length) {
      requestAnimationFrame(() => {
        revealTargets.forEach((child) => {
          child.classList.remove('glass-morph-content-entering');
          child.classList.add('glass-morph-content-visible');
        });
      });
    }

    const doneTimer = setTimeout(() => {
      cleanupTimers.delete(modalEl);
      modalEl.classList.remove('is-glass-morphing');
      revealTargets.forEach((child) => {
        child.classList.remove('glass-morph-content-entering', 'glass-morph-content-visible');
      });
    }, openDur + 60);
    cleanupTimers.set(modalEl, doneTimer);

    return Boolean(backdropAnim && sheetAnim);
  };

  const closeModal = (modalEl, { fromDrag = false } = {}) => {
    const sheet = modalEl?.querySelector('.sheet-animate');
    if (!modalEl || !sheet || typeof modalEl.animate !== 'function') {
      return { handled: false, durationMs: 280 };
    }

    stop(modalEl);
    if (!fromDrag) stop(sheet);

    const scale = getMotionScaleFactor();
    const reduced = isReducedMotion();
    const isDesktop = window.innerWidth >= 640;

    if (fromDrag) {
      const fadeDur = Math.max(150, Math.round(280 * scale));
      trackAnim(
        modalEl,
        modalEl.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: fadeDur,
          easing: CLOSE_EASE,
          fill: 'forwards',
        })
      );
      return { handled: true, durationMs: fadeDur + 20 };
    }

    const originMeta = modalOrigins.get(modalEl) || {};
    const liveSrcRect = getValidRect(originMeta.sourceEl) || originMeta.fallbackRect || null;
    const dstRect = sheet.getBoundingClientRect();
    const vec = reduced
      ? { dx: 0, dy: 6, sx: 0.97, sy: 0.97, hasOrigin: false }
      : computeMorphVector(liveSrcRect, dstRect, isDesktop);

    const closeDur = Math.max(150, Math.round((reduced ? 160 : vec.hasOrigin ? 260 : 240) * scale));

    modalEl.classList.add('is-glass-morphing');

    // محو سریع‌تر محتوا پیش از جمع شدن شیشه (Masked Content Hide — جلوگیری از فشردگی متن)
    if (!reduced) {
      Array.from(sheet.children).forEach((child) => {
        if (!child.hasAttribute('data-sheet-handle')) {
          child.classList.remove('glass-morph-content-entering', 'glass-morph-content-visible');
          child.classList.add('glass-morph-content-exiting');
        }
      });
    }

    trackAnim(
      modalEl,
      modalEl.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: closeDur,
        easing: CLOSE_EASE,
        fill: 'forwards',
      })
    );

    trackAnim(
      sheet,
      sheet.animate(
        [
          {
            opacity: 1,
            transform: 'translate3d(0, 0, 0) scale3d(1, 1, 1)',
          },
          {
            opacity: 0,
            transform: `translate3d(${vec.dx}px, ${vec.dy}px, 0) scale3d(${vec.sx.toFixed(3)}, ${vec.sy.toFixed(3)}, 1)`,
          },
        ],
        {
          duration: closeDur,
          easing: CLOSE_EASE,
          fill: 'forwards',
        }
      )
    );

    return { handled: true, durationMs: closeDur + 24 };
  };

  const syncPopover = (shellEl, isOpen) => {
    if (!shellEl) return;
    const prevTimer = popoverTimers.get(shellEl);
    if (prevTimer) {
      clearTimeout(prevTimer);
      popoverTimers.delete(shellEl);
    }
    shellEl.classList.add('is-morphing');
    const dur = Math.max(220, Math.round((isOpen ? 420 : 340) * getMotionScaleFactor()));
    const timer = setTimeout(() => {
      popoverTimers.delete(shellEl);
      shellEl.classList.remove('is-morphing');
    }, dur);
    popoverTimers.set(shellEl, timer);
  };

  const morphSubpage = (targetEl, { reverse = false, sourceRect = null } = {}) => {
    if (!targetEl || typeof targetEl.animate !== 'function') return;
    stop(targetEl);

    const scale = getMotionScaleFactor();
    const reduced = isReducedMotion();
    const dur = Math.max(160, Math.round((reduced ? 170 : 320) * scale));
    const offsetX = reduced ? 0 : reverse ? 18 : -18;
    let offsetY = 0;

    if (!reduced && !reverse && sourceRect) {
      const dstRect = targetEl.getBoundingClientRect();
      offsetY = Math.max(-24, Math.min(28, Math.round((sourceRect.top - dstRect.top) * 0.14)));
    }

    targetEl.classList.add('is-subpage-morphing');
    trackAnim(
      targetEl,
      targetEl.animate(
        [
          {
            opacity: 0,
            transform: `translate3d(${offsetX}px, ${offsetY}px, 0) scale3d(${reduced ? 0.99 : 0.978}, ${reduced ? 0.99 : 0.978}, 1)`,
          },
          {
            opacity: 1,
            transform: 'translate3d(0, 0, 0) scale3d(1, 1, 1)',
          },
        ],
        {
          duration: dur,
          easing: reduced ? 'ease-out' : SUBPAGE_EASE,
          fill: 'none',
        }
      )
    );

    const timer = setTimeout(() => {
      cleanupTimers.delete(targetEl);
      targetEl.classList.remove('is-subpage-morphing');
    }, dur + 40);
    cleanupTimers.set(targetEl, timer);
  };

  return {
    isEnabledForModal,
    openModal,
    closeModal,
    syncPopover,
    morphSubpage,
    stop,
  };
})();

/* ==================== مدیریت شیت‌ها و تولد پیوسته از المان مبدا (Shared-Element Morphing) ==================== */
const modalCloseTimers = new Map();

const ALL_MODAL_IDS = [
  'command-palette-modal',
  'note-editor-modal',
  'notebook-modal',
  'task-composer-modal',
  'task-edit-modal',
  'folders-modal',
  'profile-modal',
  'sync-modal',
  'cleanup-modal',
];

function isAnyModalOpen() {
  return ALL_MODAL_IDS.some((id) => {
    const el = document.getElementById(id);
    return Boolean(el && !el.classList.contains('hidden') && !el.classList.contains('is-closing'));
  });
}

function applySheetMorphOrigin(modalEl, sourceEl) {
  if (!modalEl) return;
  const sheet = modalEl.querySelector('.sheet-animate');
  if (!sheet) return;

  if (!(sourceEl instanceof Element) || typeof sourceEl.getBoundingClientRect !== 'function') {
    sheet.style.removeProperty('--sheet-origin-x');
    sheet.style.removeProperty('--sheet-origin-y');
    sheet.style.removeProperty('--sheet-origin-scale');
    sheet.style.removeProperty('--morph-from-x');
    sheet.style.removeProperty('--morph-from-y');
    sheet.style.removeProperty('--morph-from-scale');
    return;
  }

  const rect = sourceEl.getBoundingClientRect();
  if (!rect.width && !rect.height) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const srcCenterX = rect.left + rect.width / 2;
  const srcCenterY = rect.top + rect.height / 2;
  const screenCenterX = vw / 2;
  const screenCenterY = vh / 2;

  const offsetX = Math.max(-140, Math.min(140, Math.round((srcCenterX - screenCenterX) * 0.42)));
  const offsetY = Math.max(-220, Math.min(260, Math.round((srcCenterY - screenCenterY) * 0.46)));

  sheet.style.setProperty('--sheet-origin-x', `${Math.round(offsetX * 0.55)}px`);
  sheet.style.setProperty('--sheet-origin-y', `${Math.max(48, Math.round(rect.top * 0.35))}px`);
  sheet.style.setProperty('--sheet-origin-scale', '0.93');
  sheet.style.setProperty('--morph-from-x', `${offsetX}px`);
  sheet.style.setProperty('--morph-from-y', `${offsetY}px`);
  sheet.style.setProperty('--morph-from-scale', '0.9');
}

// باگ ۱۶: ذخیره و پاک‌سازی شناسه تایمر mainStageDepthTimer و پاک‌سازی inline transition
function updateMainStageDepth(depthRatio, smoothTransition = true) {
  const mainStage = document.getElementById('app-main-stage');
  if (!mainStage) return;

  if (mainStageDepthTimer) {
    clearTimeout(mainStageDepthTimer);
    mainStageDepthTimer = null;
  }

  if (depthRatio <= 0.001) {
    mainStage.classList.remove('is-stage-settled-back');
    if (smoothTransition) {
      mainStage.style.transition = '';
      mainStage.classList.add('is-stage-animating', 'is-stage-restoring');
      mainStage.style.transform = '';
      mainStageDepthTimer = setTimeout(() => {
        mainStageDepthTimer = null;
        mainStage.classList.remove('is-stage-animating', 'is-stage-restoring');
        mainStage.style.transition = '';
      }, 480);
    } else {
      mainStage.classList.remove('is-stage-animating', 'is-stage-restoring');
      mainStage.style.transition = '';
      mainStage.style.transform = '';
    }
    return;
  }

  const clamped = Math.max(0, Math.min(1, depthRatio));
  const scale = 1 - clamped * 0.046;
  const translateY = clamped * 10;

  mainStage.classList.add('is-stage-animating', 'is-stage-settled-back');
  if (smoothTransition) {
    mainStage.style.transition = 'transform calc(0.46s * var(--motion-scale)) cubic-bezier(0.19, 1, 0.22, 1)';
  } else {
    mainStage.style.transition = 'none';
  }
  mainStage.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
}

function resetSheetInlineStyles(modalEl) {
  if (!modalEl) return;
  GlassMorphEngine.stop(modalEl);
  if (hasFlowMotion()) {
    window.FlowMotion.stop(modalEl);
  }
  modalEl.style.opacity = '';
  modalEl.style.transition = '';
  modalEl.style.animation = '';
  modalEl.classList.remove('is-drag-closing', 'is-glass-morphing');
  const sheet = modalEl.querySelector('.sheet-animate');
  if (sheet) {
    GlassMorphEngine.stop(sheet);
    if (hasFlowMotion()) {
      window.FlowMotion.stop(sheet);
    }
    sheet.style.transform = '';
    sheet.style.transition = '';
    sheet.style.opacity = '';
    sheet.style.animation = '';
    sheet.style.clipPath = '';
    sheet.style.removeProperty('--sheet-origin-x');
    sheet.style.removeProperty('--sheet-origin-y');
    sheet.style.removeProperty('--sheet-origin-scale');
    sheet.style.removeProperty('--morph-from-x');
    sheet.style.removeProperty('--morph-from-y');
    sheet.style.removeProperty('--morph-from-scale');
  }
}

function openModal(id, sourceEl = null) {
  const el = document.getElementById(id);
  if (!el) return;
  const safeSource = sourceEl instanceof Element ? sourceEl : null;
  if (isHomeMoreMenuOpen()) {
    closeHomeMoreMenu(true);
  }
  if (modalCloseTimers.has(id)) {
    clearTimeout(modalCloseTimers.get(id));
    modalCloseTimers.delete(id);
  }
  if (el.dataset.instant === 'true') {
    resetSheetInlineStyles(el);
    el.classList.remove('hidden', 'is-closing');
    el.classList.add('flex');
    if (typeof syncBackLayerCallback === 'function') {
      syncBackLayerCallback();
    }
    return;
  }
  const isMobileComposer = id === 'task-composer-modal' && window.innerWidth < 640 && composerShutterController;
  const useGlassMorph = !isMobileComposer && GlassMorphEngine.isEnabledForModal(el);

  if (!isMobileComposer) {
    resetSheetInlineStyles(el);
    if (!useGlassMorph && safeSource) {
      applySheetMorphOrigin(el, safeSource);
    }
  } else {
    el.classList.remove('is-drag-closing');
  }
  el.classList.remove('hidden', 'is-closing');
  el.classList.add('flex');

  if (useGlassMorph) {
    GlassMorphEngine.openModal(el, safeSource);
  } else if (!isMobileComposer && hasFlowMotion()) {
    const sheet = el.querySelector('.sheet-animate');
    if (sheet) {
      window.FlowMotion.modalOpen(el, sheet);
    }
  }

  if (id !== 'task-composer-modal' && window.innerWidth < 1024) {
    updateMainStageDepth(0.65, true);
  }

  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }
}

function closeModal(id, fromDrag = false) {
  const el = document.getElementById(id);
  if (!el || el.classList.contains('hidden') || el.classList.contains('is-closing')) return;

  if (el.dataset.instant === 'true') {
    el.classList.add('hidden');
    el.classList.remove('flex', 'is-closing', 'is-drag-closing', 'is-prewarming');
    resetSheetInlineStyles(el);
    if (typeof syncBackLayerCallback === 'function') {
      syncBackLayerCallback();
    }
    return;
  }

  const isMobileComposer = id === 'task-composer-modal' && window.innerWidth < 640 && composerShutterController;
  const useGlassMorph = !isMobileComposer && GlassMorphEngine.isEnabledForModal(el);

  let closeDelay = 340;
  if (isMobileComposer && !fromDrag) {
    const animDur = composerShutterController.animateClose();
    closeDelay = typeof animDur === 'number' && animDur > 0 ? animDur + 20 : 410;
  } else if (isMobileComposer && fromDrag) {
    el.classList.add('is-drag-closing');
    closeDelay = 410;
  } else if (useGlassMorph) {
    if (fromDrag) {
      el.classList.add('is-drag-closing');
    }
    const res = GlassMorphEngine.closeModal(el, { fromDrag });
    closeDelay = res && typeof res.durationMs === 'number' ? res.durationMs : 280;
  } else if (!fromDrag) {
    const sheet = el.querySelector('.sheet-animate');
    if (sheet && hasFlowMotion()) {
      const res = window.FlowMotion.modalClose(el, sheet);
      closeDelay = res && typeof res.durationMs === 'number' ? res.durationMs : 280;
    } else {
      resetSheetInlineStyles(el);
    }
  } else {
    el.classList.add('is-drag-closing');
  }

  el.classList.add('is-closing');

  const notebookOpen =
    id === 'note-editor-modal' &&
    !document.getElementById('notebook-modal')?.classList.contains('hidden');

  if (!isMobileComposer && !notebookOpen) {
    updateMainStageDepth(0, true);
  }

  if (typeof syncBackLayerCallback === 'function') {
    syncBackLayerCallback();
  }

  const timer = setTimeout(() => {
    el.classList.add('hidden');
    el.classList.remove('flex', 'is-closing', 'is-drag-closing', 'is-prewarming');
    resetSheetInlineStyles(el);
    if (id === 'task-composer-modal') {
      isSubmittingComposer = false;
      if (composerShutterController) {
        composerShutterController.resetState();
      }
      // انتقال پاک‌سازی فرم به پس از بسته شدن شیت تا لمس بعدی + هیچ کار اضافه روی CPU نداشته باشد
      resetComposerFormToDefaults(null);
    }
    modalCloseTimers.delete(id);
  }, closeDelay);

  modalCloseTimers.set(id, timer);
}

/* ==================== موتور لغزش جیوه‌ای خالص Telegram × iOS بخش «کار جدید» (Pure Silk Slide-Up WAAPI) ==================== */
function initComposerShutterGesture() {
  const modal = document.getElementById('task-composer-modal');
  const sheet = document.getElementById('composer-shutter-sheet');
  const scrollBody = document.getElementById('composer-scroll-body');
  const leadingBtn = document.getElementById('composer-leading-btn');
  const grabberZone = document.getElementById('composer-grabber-zone');
  const unifiedHeader = document.getElementById('composer-unified-header');
  const formEl = document.getElementById('task-composer-form');
  if (!modal || !sheet || !scrollBody) return null;

  let isFullscreen = false;
  let restY = 240;
  let cachedVh = 0;
  let cachedMetrics = null;
  let cachedMetricsTs = 0;
  let dragging = false;
  let suppressComposerTap = false;
  let startTouchY = 0;
  let startTouchX = 0;
  let lastTouchY = 0;
  let lastTouchTime = 0;
  let startedOnDragZone = false;
  let touchSamples = [];
  let dragRafPending = false;
  let dragLocked = false;
  let detentHapticFired = false;

  /* کنترلر انیمیشن تک‌محوره WAAPI روی ترد کامپوزیتور GPU (فقط translateY + opacity پس‌زمینه) */
  let activeSheetAnim = null;
  let activeModalAnim = null;
  let animGeneration = 0;
  let prewarmClearTimer = null;

  const live = {
    y: 0,
    bd: 0,
  };

  const isMobileShutter = () => window.innerWidth < 640;
  const supportsWAAPI = () => typeof sheet.animate === 'function';

  const getViewportH = () => getEffectiveAppViewportMetrics().height;

  const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));

  const clearAuxTimers = () => {
    if (prewarmClearTimer) {
      clearTimeout(prewarmClearTimer);
      prewarmClearTimer = null;
    }
  };

  const cancelAllWaapi = () => {
    animGeneration += 1;
    if (activeSheetAnim) {
      try {
        activeSheetAnim.cancel();
      } catch (e) {}
      activeSheetAnim = null;
    }
    if (activeModalAnim) {
      try {
        activeModalAnim.cancel();
      } catch (e) {}
      activeModalAnim = null;
    }
  };

  /* خواندن دقیق موقعیت عمودی شیت و شفافیت پس‌زمینه از ترد کامپوزیتور هنگام قطع وسط حرکت */
  const captureCompositorState = () => {
    try {
      const m = new DOMMatrixReadOnly(getComputedStyle(sheet).transform);
      if (Number.isFinite(m.m42)) live.y = m.m42;
      const modalOp = parseFloat(getComputedStyle(modal).opacity);
      if (Number.isFinite(modalOp)) live.bd = clampNum(modalOp, 0, 1);
    } catch (e) {}
  };

  /* اعمال مستقیم تک‌محوره روی GPU بدون هیچ تغییر مقیاس یا بازمحاسبه صفحه پشت */
  const applyLiveInlineStyles = () => {
    sheet.style.transform = `translate3d(0, ${live.y.toFixed(2)}px, 0)`;
    modal.style.opacity = clampNum(live.bd, 0, 1).toFixed(3);
  };

  /* حل‌کننده دقیق فنر هارمونیک تک‌محوره برای تولید کی‌فریم‌های WAAPI روی ترد گرافیک */
  const solveSlideSpringKeyframes = (yCfg, bdCfg, maxMs = 680, sampleCount = 44, clampMinY = -Infinity) => {
    const dt = 0.004;
    const maxSteps = Math.ceil(maxMs / 1000 / dt);
    let yp = yCfg.p;
    let yv = yCfg.v;
    let bp = bdCfg.p;
    let bv = bdCfg.v;

    const traceY = new Float32Array(maxSteps + 1);
    const traceB = new Float32Array(maxSteps + 1);
    let settledStep = maxSteps;

    for (let step = 0; step <= maxSteps; step++) {
      traceY[step] = yp < clampMinY ? clampMinY : yp;
      traceB[step] = clampNum(bp, 0, 1);

      if (
        step > 20 &&
        Math.abs(yp - yCfg.t) <= yCfg.epsP &&
        Math.abs(yv) <= yCfg.epsV &&
        Math.abs(bp - bdCfg.t) <= bdCfg.epsP &&
        Math.abs(bv) <= bdCfg.epsV
      ) {
        settledStep = step;
        break;
      }

      const ya = -yCfg.k * (yp - yCfg.t) - yCfg.c * yv;
      yv += ya * dt;
      yp += yv * dt;

      const ba = -bdCfg.k * (bp - bdCfg.t) - bdCfg.c * bv;
      bv += ba * dt;
      bp += bv * dt;
    }

    const duration = Math.max(180, Math.round(settledStep * dt * 1000));
    const sheetFrames = new Array(sampleCount);
    const modalFrames = new Array(sampleCount);

    for (let i = 0; i < sampleCount; i++) {
      const frac = i / (sampleCount - 1);
      const offset = i === sampleCount - 1 ? 1 : Number(frac.toFixed(4));
      const idx = i === sampleCount - 1 ? settledStep : Math.min(settledStep, Math.round(frac * settledStep));
      const yVal = i === sampleCount - 1 ? yCfg.t : traceY[idx];
      const bVal = i === sampleCount - 1 ? clampNum(bdCfg.t, 0, 1) : traceB[idx];

      sheetFrames[i] = {
        offset,
        transform: `translate3d(0, ${yVal.toFixed(2)}px, 0)`,
      };
      modalFrames[i] = {
        offset,
        opacity: bVal.toFixed(3),
      };
    }

    return { duration, sheetFrames, modalFrames };
  };

  /* اجرای لغزش ابریشمی مستقیم روی Compositor Thread (بدون حرکت صفحه پشت و بدون بازمحاسبه بلورها) */
  const runCompositorSlide = (yCfg, bdCfg, options = {}) => {
    cancelAllWaapi();
    const gen = animGeneration;
    const { duration, sheetFrames, modalFrames } = solveSlideSpringKeyframes(
      yCfg,
      bdCfg,
      options.maxMs || 680,
      options.sampleCount || 44,
      options.clampMinY !== undefined ? options.clampMinY : -Infinity
    );

    const commitFinalState = () => {
      live.y = yCfg.t;
      live.bd = clampNum(bdCfg.t, 0, 1);
      applyLiveInlineStyles();
    };

    if (!supportsWAAPI()) {
      commitFinalState();
      if (typeof options.onComplete === 'function') options.onComplete();
      return 16;
    }

    const animOpts = {
      duration,
      easing: 'linear',
      fill: 'forwards',
    };

    activeSheetAnim = sheet.animate(sheetFrames, animOpts);
    activeModalAnim = modal.animate(modalFrames, animOpts);

    activeSheetAnim.onfinish = () => {
      if (gen !== animGeneration) return;
      commitFinalState();
      cancelAllWaapi();
      if (typeof options.onComplete === 'function') {
        options.onComplete();
      }
    };

    return duration;
  };

  const syncIslandVisibilityForFullscreen = (hideIsland) => {
    syncDynamicIslandHiddenState(Boolean(hideIsland));
  };

  const setFullscreenState = (nextFs) => {
    if (isFullscreen === nextFs) {
      syncIslandVisibilityForFullscreen(nextFs);
      return;
    }
    isFullscreen = nextFs;
    sheet.classList.toggle('is-fullscreen', isFullscreen);
    syncIslandVisibilityForFullscreen(isFullscreen);
  };

  const computeHalfMetrics = (useCache = false) => {
    const now = performance.now();
    const vh = getViewportH();
    if (useCache && cachedMetrics && cachedMetrics.vh === vh && now - cachedMetricsTs < 600) {
      return cachedMetrics;
    }
    const grabH = grabberZone ? grabberZone.offsetHeight : 20;
    const headH = unifiedHeader ? unifiedHeader.offsetHeight : 52;
    const formH = formEl ? formEl.offsetHeight : 360;
    const bottomSafePad = 24;

    const totalContentH = grabH + headH + formH + bottomSafePad;
    const maxHalfH = Math.round(vh * 0.84);
    const visibleH = Math.min(maxHalfH, Math.max(260, totalContentH));
    const computedRestY = Math.max(54, vh - visibleH);
    const maxScrollBodyH = Math.max(160, visibleH - grabH - headH);

    cachedMetrics = { vh, restY: computedRestY, maxScrollBodyH };
    cachedMetricsTs = now;
    return cachedMetrics;
  };

  /* پیش‌گرم‌سازی لایه GPU و کش ابعاد در لحظه لمس دکمه + تا فریم ۰ با تأخیر صفر اجرا شود */
  const prewarm = () => {
    if (!isMobileShutter()) return;
    if (!modal.classList.contains('hidden')) return;
    if (prewarmClearTimer) {
      clearTimeout(prewarmClearTimer);
      prewarmClearTimer = null;
    }
    modal.classList.add('is-prewarming');
    const metrics = computeHalfMetrics(false);
    cachedVh = metrics.vh;
    restY = metrics.restY;
    const nextH = `${metrics.vh}px`;
    if (sheet.style.getPropertyValue('--composer-sheet-h') !== nextH) {
      sheet.style.setProperty('--composer-sheet-h', nextH);
    }
    const nextMaxScroll = `${metrics.maxScrollBodyH}px`;
    if (scrollBody.style.maxHeight !== nextMaxScroll) {
      scrollBody.style.maxHeight = nextMaxScroll;
    }
  };

  const releasePrewarm = () => {
    if (prewarmClearTimer) clearTimeout(prewarmClearTimer);
    prewarmClearTimer = setTimeout(() => {
      prewarmClearTimer = null;
      if (modal.classList.contains('hidden')) {
        modal.classList.remove('is-prewarming');
      }
    }, 240);
  };

  const snapToHalf = (initialVel = 0) => {
    if (!isMobileShutter()) return;
    clearAuxTimers();
    if (activeSheetAnim) {
      captureCompositorState();
    }
    setFullscreenState(false);

    const metrics = computeHalfMetrics(false);
    cachedVh = metrics.vh;
    restY = metrics.restY;
    sheet.style.setProperty('--composer-sheet-h', `${metrics.vh}px`);

    const clampedVel = clampNum(initialVel, -2800, 2800);
    runCompositorSlide(
      { p: live.y, v: clampedVel, t: restY, k: 215, c: 24.6, epsP: 0.15, epsV: 1.5 },
      { p: live.bd, v: 0, t: 1, k: 260, c: 30.0, epsP: 0.003, epsV: 0.03 },
      {
        maxMs: 680,
        onComplete: () => {
          if (!isFullscreen) {
            scrollBody.style.maxHeight = `${metrics.maxScrollBodyH}px`;
          }
        },
      }
    );
  };

  const snapToFullscreen = (initialVel = 0) => {
    if (!isMobileShutter()) return;
    clearAuxTimers();
    if (activeSheetAnim) {
      captureCompositorState();
    }

    const metrics = computeHalfMetrics(false);
    cachedVh = metrics.vh;
    restY = metrics.restY;
    sheet.style.setProperty('--composer-sheet-h', `${metrics.vh}px`);

    scrollBody.style.maxHeight = '';
    setFullscreenState(true);

    const clampedVel = clampNum(initialVel, -2800, 2800);
    runCompositorSlide(
      { p: live.y, v: clampedVel, t: 0, k: 230, c: 28.8, epsP: 0.15, epsV: 1.5 },
      { p: live.bd, v: 0, t: 1, k: 260, c: 30.0, epsP: 0.003, epsV: 0.03 },
      {
        maxMs: 640,
        clampMinY: 0,
      }
    );

    playTactileSound('pop');
    triggerHaptic(8);
  };

  const syncFullscreenHeight = () => {
    if (!isMobileShutter() || !isFullscreen || dragging) return;
    if (modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
    const vh = getViewportH();
    cachedVh = vh;
    sheet.style.setProperty('--composer-sheet-h', `${vh}px`);
    scrollBody.style.maxHeight = '';
  };

  const recalculateHalfHeight = () => {
    if (!isMobileShutter() || dragging) return;
    if (isFullscreen) {
      syncFullscreenHeight();
      return;
    }
    if (modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
    if (activeSheetAnim) {
      captureCompositorState();
    }
    const metrics = computeHalfMetrics(false);
    cachedVh = metrics.vh;
    restY = metrics.restY;
    sheet.style.setProperty('--composer-sheet-h', `${metrics.vh}px`);
    scrollBody.style.maxHeight = `${metrics.maxScrollBodyH}px`;

    runCompositorSlide(
      { p: live.y, v: 0, t: restY, k: 220, c: 25.2, epsP: 0.15, epsV: 1.5 },
      { p: 1, v: 0, t: 1, k: 260, c: 30.0, epsP: 0.003, epsV: 0.03 },
      { maxMs: 520, sampleCount: 34 }
    );
  };

  const handleDesktopResize = () => {
    cancelAllWaapi();
    clearAuxTimers();
    setFullscreenState(false);
    modal.classList.remove('is-prewarming');
    scrollBody.style.maxHeight = '';
    sheet.style.removeProperty('--composer-sheet-h');
    sheet.classList.remove('is-fullscreen');
    sheet.style.transition = '';
    sheet.style.transform = '';
    sheet.style.opacity = '';
    modal.style.transition = '';
    modal.style.opacity = '';
  };

  /* لغزش ابریشمی خالص از پایین صفحه با فنر جیوه مایع روی ترد کامپوزیتور (Pure Silk Slide-Up) */
  const animateOpen = () => {
    cancelAllWaapi();
    clearAuxTimers();
    if (!isMobileShutter()) {
      handleDesktopResize();
      return;
    }

    setFullscreenState(false);
    if (scrollBody.scrollTop !== 0) {
      scrollBody.scrollTop = 0;
    }
    scrollBody.classList.remove('is-scrolled');

    const metrics = computeHalfMetrics(true);
    const vh = metrics.vh;
    cachedVh = vh;
    restY = metrics.restY;

    const nextH = `${vh}px`;
    if (sheet.style.getPropertyValue('--composer-sheet-h') !== nextH) {
      sheet.style.setProperty('--composer-sheet-h', nextH);
    }
    const nextMaxScroll = `${metrics.maxScrollBodyH}px`;
    if (scrollBody.style.maxHeight !== nextMaxScroll) {
      scrollBody.style.maxHeight = nextMaxScroll;
    }

    live.y = vh;
    live.bd = 0;

    // فنر جیوه مایع (zeta=0.827): لغزش مستقیم ۱:۱ از پایین تا restY با ترمز مخملی ۳.۴px و آرام‌گیری ۶۶۰ms
    runCompositorSlide(
      { p: vh, v: -160, t: restY, k: 225, c: 24.8, epsP: 0.15, epsV: 1.5 },
      { p: 0, v: 0, t: 1, k: 270, c: 31.0, epsP: 0.003, epsV: 0.03 },
      {
        maxMs: 680,
        sampleCount: 46,
      }
    );
  };

  /* لغزش نرم به پایین برای بستن با حفظ سرعت واقعی انگشت (Pure Silk Slide-Down) */
  const animateClose = (initialVel = 0) => {
    if (!isMobileShutter()) return 340;
    if (activeSheetAnim) {
      captureCompositorState();
    }
    cancelAllWaapi();
    clearAuxTimers();
    setFullscreenState(false);

    const vh = cachedVh || getViewportH();
    const targetY = vh + 24;
    const releaseVelY = clampNum(initialVel, -400, 3200);
    const startVelY = releaseVelY > 180 ? releaseVelY : 220;

    return runCompositorSlide(
      { p: live.y, v: startVelY, t: targetY, k: 295, c: 34.0, epsP: 0.6, epsV: 6.0 },
      { p: live.bd || 1, v: -0.4, t: 0, k: 300, c: 34.0, epsP: 0.004, epsV: 0.03 },
      {
        maxMs: 400,
        sampleCount: 38,
      }
    );
  };

  const resetState = () => {
    cancelAllWaapi();
    clearAuxTimers();
    isFullscreen = false;
    dragging = false;
    suppressComposerTap = false;
    dragLocked = false;
    dragRafPending = false;
    touchSamples = [];

    live.y = 0;
    live.bd = 0;

    syncIslandVisibilityForFullscreen(false);
    modal.classList.remove('is-prewarming');
    modal.style.transition = '';
    modal.style.opacity = '';
    scrollBody.style.maxHeight = '';
    scrollBody.classList.remove('is-scrolled');
    sheet.style.removeProperty('--composer-sheet-h');
    sheet.classList.remove('is-fullscreen');
    sheet.style.transition = '';
    sheet.style.opacity = '';
    sheet.style.transform = '';
  };

  sheet.addEventListener(
    'click',
    (e) => {
      if (suppressComposerTap) {
        e.stopImmediatePropagation();
        e.preventDefault();
        suppressComposerTap = false;
      }
    },
    true
  );

  scrollBody.addEventListener(
    'scroll',
    () => {
      scrollBody.classList.toggle('is-scrolled', scrollBody.scrollTop > 4);
    },
    { passive: true }
  );

  scrollBody.addEventListener('focusin', (e) => {
    if (!isMobileShutter() || dragging) return;
    const tag = e.target?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && !isFullscreen) {
      scrollBody.scrollTop = 0;
      snapToFullscreen(-260);
    }
  });

  leadingBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobileShutter() && isFullscreen) {
      snapToHalf(220);
      playTactileSound('pop');
    } else {
      closeModal('task-composer-modal');
    }
  });

  grabberZone?.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    if (!isMobileShutter() || dragging) return;
    if (!isFullscreen) {
      snapToFullscreen(-340);
    }
  });

  /* دنبال‌کننده ۱:۱ قفل‌شده روی انگشت حین درگ (صرفاً translate3d عمودی بدون تغییر سایز) */
  const renderDragFrame = () => {
    dragRafPending = false;
    if (!dragging) return;
    applyLiveInlineStyles();
  };

  const computeReleaseVelocity = () => {
    if (touchSamples.length < 2) return 0;
    const newest = touchSamples[touchSamples.length - 1];
    let oldest = touchSamples[0];
    for (let i = touchSamples.length - 2; i >= 0; i--) {
      if (newest.t - touchSamples[i].t >= 45) {
        oldest = touchSamples[i];
        break;
      }
    }
    const dt = Math.max(8, newest.t - oldest.t);
    return ((newest.y - oldest.y) / dt) * 1000;
  };

  /* قطع آنی انیمیشن WAAPI وسط حرکت و تحویل بی‌درنگ به انگشت (Zero-Jump Interrupt) */
  sheet.addEventListener(
    'touchstart',
    (e) => {
      if (!isMobileShutter() || e.touches.length !== 1) return;
      if (e.target.closest('[data-liquid-scrub-bar]')) return;

      if (activeSheetAnim) {
        captureCompositorState();
      }
      cancelAllWaapi();
      clearAuxTimers();

      cachedVh = getViewportH();
      sheet.style.setProperty('--composer-sheet-h', `${cachedVh}px`);

      live.bd = live.bd > 0.1 ? live.bd : 1;
      applyLiveInlineStyles();

      const touch = e.touches[0];
      const now = performance.now();
      startTouchY = touch.clientY;
      startTouchX = touch.clientX;
      lastTouchY = touch.clientY;
      lastTouchTime = now;
      startedOnDragZone = Boolean(e.target.closest('[data-composer-drag-zone]'));
      touchSamples = [{ y: touch.clientY, t: now }];
      dragging = false;
      suppressComposerTap = false;
      dragLocked = false;
      detentHapticFired = false;
    },
    { passive: true }
  );

  /* اتصال پیوسته اسکرول به ارتفاع شیت (Scroll-Driven Detent) روی محور خالص Y */
  sheet.addEventListener(
    'touchmove',
    (e) => {
      if (!isMobileShutter() || !startTouchY || dragLocked) return;
      const touch = e.touches[0];
      const totalDy = touch.clientY - startTouchY;
      const totalDx = touch.clientX - startTouchX;
      const stepDy = touch.clientY - lastTouchY;
      const now = performance.now();
      lastTouchY = touch.clientY;
      lastTouchTime = now;

      if (!dragging) {
        if (Math.abs(totalDx) > Math.abs(totalDy) * 1.25 && Math.abs(totalDx) > 10) {
          dragLocked = true;
          return;
        }
        if (Math.abs(totalDy) < 6) return;

        // ۱) لمس روی نوار هدر یا دستگیره: همیشه شیت را جابه‌جا کند
        if (startedOnDragZone) {
          dragging = true;
        }
        // ۲) شیت نیمه‌باز است و کاربر به بالا می‌کشد: ابتدا شیت با انگشت تا سقف بالا برود
        else if (!isFullscreen && totalDy < 0) {
          dragging = true;
        }
        // ۳) شیت در سقف است و کاربر به بالا می‌کشد: اسکرول طبیعی محتوای داخلی
        else if (isFullscreen && totalDy < 0) {
          return;
        }
        // ۴) کاربر به پایین می‌کشد و اسکرول داخلی به ابتدای لیست رسیده است: جمع شدن یا بسته شدن شیت
        else if (totalDy > 0 && scrollBody.scrollTop <= 2) {
          dragging = true;
        }
        // ۵) کاربر به پایین می‌کشد اما هنوز در میانه محتوای اسکرول‌شده است: اسکرول طبیعی به بالا
        else {
          return;
        }

        if (dragging) {
          suppressComposerTap = true;
          scrollBody.style.maxHeight = '';
          if (document.activeElement && document.activeElement.closest('#composer-shutter-sheet')) {
            document.activeElement.blur();
          }
        }
      }

      if (dragging) {
        // انتقال پیوسته (Hand-off): وقتی شیت به سقف رسید و لمس روی محتوا بود، ادامه حرکت تبدیل به اسکرول شود
        if (!startedOnDragZone && stepDy < 0 && live.y <= 0.5) {
          live.y = 0;
          live.bd = 1;
          setFullscreenState(true);
          if (!dragRafPending) {
            dragRafPending = true;
            requestAnimationFrame(renderDragFrame);
          }
          scrollBody.scrollTop = Math.max(0, scrollBody.scrollTop - stepDy);
          return;
        }

        // انتقال پیوسته معکوس: اگر بعد از اسکرول به پایین برگردد و هنوز به ابتدای لیست نرسیده باشد
        if (!startedOnDragZone && stepDy > 0 && scrollBody.scrollTop > 2) {
          scrollBody.scrollTop = Math.max(0, scrollBody.scrollTop - stepDy);
          return;
        }

        if (e.cancelable) e.preventDefault();
        touchSamples.push({ y: touch.clientY, t: now });
        if (touchSamples.length > 6) touchSamples.shift();

        let nextY = live.y + stepDy;
        const vh = cachedVh || getViewportH();

        if (nextY < 0) {
          nextY = startedOnDragZone ? computeIosRubberBand(nextY, 44) : 0;
          live.bd = 1;
        } else if (nextY > restY) {
          const dismissProgress = Math.min(1, (nextY - restY) / Math.max(120, vh - restY));
          live.bd = Math.max(0.18, 1 - dismissProgress * 0.82);
        } else {
          live.bd = 1;
          if (!detentHapticFired && nextY <= 16) {
            detentHapticFired = true;
            setFullscreenState(true);
            triggerHaptic(6);
          } else if (detentHapticFired && nextY > 36) {
            detentHapticFired = false;
            setFullscreenState(false);
          }
        }

        live.y = nextY;

        if (!dragRafPending) {
          dragRafPending = true;
          requestAnimationFrame(renderDragFrame);
        }
      }
    },
    { passive: false }
  );

  const finishShutterDrag = () => {
    startTouchY = 0;
    dragLocked = false;
    if (!dragging) return;
    dragging = false;
    dragRafPending = false;

    const velocityY = computeReleaseVelocity();
    touchSamples = [];
    const closeThresholdY = restY + 85;

    if (live.y >= closeThresholdY || (velocityY > 640 && live.y > restY + 22)) {
      animateClose(velocityY);
      playTactileSound('pop');
      triggerHaptic(8);
      closeModal('task-composer-modal', true);
    } else if (live.y <= restY * 0.48 || (velocityY < -500 && live.y < restY * 0.85)) {
      snapToFullscreen(velocityY);
    } else {
      snapToHalf(velocityY);
    }

    setTimeout(() => {
      suppressComposerTap = false;
    }, 80);
  };

  sheet.addEventListener('touchend', finishShutterDrag);
  sheet.addEventListener('touchcancel', finishShutterDrag);

  return {
    prewarm,
    releasePrewarm,
    animateOpen,
    animateClose,
    resetState,
    snapToHalf,
    snapToFullscreen,
    syncFullscreenHeight,
    recalculateHalfHeight,
    handleDesktopResize,
    isFullscreenMode: () => isFullscreen,
  };
}

function setupSheetSwipeToClose(modalId) {
  const modal = document.getElementById(modalId);
  const sheet = modal?.querySelector('.sheet-animate');
  if (!modal || !sheet) return;

  let startY = 0;
  let startX = 0;
  let currentDy = 0;
  let canDrag = false;
  let startedOnHandle = false;
  let isDragging = false;
  let sheetRafPending = false;
  let lastY = 0;
  let lastT = 0;
  let velY = 0;

  // باگ ۲۰: بررسی کانتینرهای اسکرول‌شونده داخلی (مثل لیست یادداشت‌ها و زیرکارها) تا اسکرول به بالا باعث بسته شدن مودال نشود
  const hasScrolledInnerContainer = (targetEl) => {
    let node = targetEl;
    while (node && node !== sheet) {
      if (node.scrollTop > 2 && node.scrollHeight > node.clientHeight + 2) {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  };

  const applySheetDragFrame = () => {
    sheetRafPending = false;
    if (!isDragging) return;
    sheet.style.transform = `translate3d(0, ${currentDy}px, 0)`;
  };

  sheet.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest('[data-liquid-scrub-bar]')) return;
      startedOnHandle = Boolean(e.target.closest('[data-sheet-handle]'));
      canDrag = startedOnHandle || (sheet.scrollTop <= 2 && !hasScrolledInnerContainer(e.target));
      if (!canDrag) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      lastY = startY;
      lastT = performance.now();
      velY = 0;
      currentDy = 0;
      isDragging = false;
    },
    { passive: true }
  );

  sheet.addEventListener(
    'touchmove',
    (e) => {
      if (!canDrag) return;
      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;

      if (!isDragging) {
        if (dy < 0) {
          canDrag = false;
          return;
        }
        if (!startedOnHandle && hasScrolledInnerContainer(e.target)) {
          canDrag = false;
          return;
        }
        if (dy > 10 && dy > Math.abs(dx) * 1.2 && sheet.scrollTop <= 0) {
          isDragging = true;
          GlassMorphEngine.stop(modal);
          GlassMorphEngine.stop(sheet);
          sheet.style.animation = 'none';
          sheet.style.transition = 'none';
        } else {
          return;
        }
      }

      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      velY = ((e.touches[0].clientY - lastY) / dt) * 1000;
      lastY = e.touches[0].clientY;
      lastT = now;

      currentDy = Math.max(0, dy);
      if (!sheetRafPending) {
        sheetRafPending = true;
        requestAnimationFrame(applySheetDragFrame);
      }
    },
    { passive: false }
  );

  const finishDrag = () => {
    if (!isDragging) {
      canDrag = false;
      return;
    }
    isDragging = false;
    canDrag = false;
    sheetRafPending = false;

    if (currentDy > 90 || velY > 580) {
      sheet.style.transition = 'transform 0.34s cubic-bezier(0.32, 0.72, 0, 1)';
      sheet.style.transform = 'translate3d(0, 100%, 0)';
      playTactileSound('pop');
      triggerHaptic(8);
      closeModal(modalId, true);
    } else {
      sheet.style.transition = 'transform 0.44s cubic-bezier(0.19, 1, 0.22, 1)';
      sheet.style.transform = 'translate3d(0, 0, 0)';
    }
  };

  sheet.addEventListener('touchend', finishDrag);
  sheet.addEventListener('touchcancel', finishDrag);
}

/* ==================== پروفایل، پشتیبان‌گیری و مودال‌های ویرایش ==================== */
function updateProfileModalPreview() {
  const previewEl = document.getElementById('profile-modal-preview');
  const removeBtn = document.getElementById('remove-avatar-photo-btn');
  if (previewEl) {
    if (state.draftPhotoDataUrl) {
      previewEl.innerHTML = `<img src="${state.draftPhotoDataUrl}" alt="پیش‌نمایش" class="w-full h-full object-cover" />`;
    } else {
      previewEl.textContent = state.draftAvatar || '🧑‍💻';
    }
  }
  if (removeBtn) {
    removeBtn.classList.toggle('hidden', !state.draftPhotoDataUrl);
  }
  document.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
    const selected = !state.draftPhotoDataUrl && btn.dataset.avatar === state.draftAvatar;
    btn.classList.toggle('bg-[#7fd5d8]/25', selected);
    btn.classList.toggle('border', selected);
    btn.classList.toggle('border-[#7fd5d8]', selected);
  });
}

function openProfileModal(sourceEl = null) {
  state.draftAvatar = state.profile.avatar || '🧑‍💻';
  state.draftPhotoDataUrl = state.profile.photoDataUrl || '';
  const nameInput = document.getElementById('profile-name-input');
  const bioInput = document.getElementById('profile-bio-input');
  if (nameInput) nameInput.value = state.profile.name || '';
  if (bioInput) bioInput.value = state.profile.bio || '';
  updateProfileModalPreview();
  openModal('profile-modal', sourceEl);
}

function encodeSyncCode(dataObj) {
  const jsonStr = JSON.stringify(dataObj);
  const bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return 'DF2:' + btoa(binary);
}

function decodeSyncCode(codeStr) {
  const clean = String(codeStr || '').trim();
  if (!clean) throw new Error('EMPTY_BACKUP');
  if (clean.startsWith('{')) {
    return JSON.parse(clean);
  }
  const rawB64 = clean.startsWith('DF2:') ? clean.slice(4) : clean;
  const binary = atob(rawB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const jsonStr = new TextDecoder().decode(bytes);
  return JSON.parse(jsonStr);
}

function openSyncModal(sourceEl = null) {
  const codeBox = document.getElementById('sync-code-box');
  const importInput = document.getElementById('import-code-input');
  if (importInput) importInput.value = '';
  if (codeBox) {
    try {
      // باگ ۸: افزودن dailyHistory، clearedCompletedHistory و focusDurationMinutes به کد انتقال
      const exportPayload = {
        tasks: state.tasks,
        taskViewMode: state.taskViewMode,
        weeklyChartMode: state.weeklyChartMode,
        customFolders: state.customFolders,
        quickNotes: state.quickNotes,
        focusHistory: state.focusHistory,
        focusDurationMinutes: state.focusDurationMinutes,
        ambientVolume: state.ambientVolume,
        dailyHistory: state.dailyHistory,
        clearedCompletedHistory: state.clearedCompletedHistory,
        selectedCategory: state.selectedCategory,
        autoSortCompleted: state.autoSortCompleted,
        privacyBlur: state.privacyBlur,
        soundEnabled: state.soundEnabled,
        dailyGoal: state.dailyGoal,
        dailyReminderEnabled: state.dailyReminderEnabled,
        dailyReminderTime: state.dailyReminderTime,
        accentTheme: state.accentTheme,
        colorMode: state.colorMode,
        aliveWorld: state.aliveWorld,
        lastDarkWorld: state.lastDarkWorld,
        glassStyle: state.glassStyle,
        reduceTransparency: state.reduceTransparency,
        wallpaperEnabled: state.wallpaperEnabled,
        wallpaperDepth: state.wallpaperDepth,
        cardRadius: state.cardRadius,
        motionProfile: state.motionProfile,
        islandSeparation: state.islandSeparation,
        islandProgressRing: state.islandProgressRing,
        islandContentBlur: state.islandContentBlur,
        islandMorphHaptics: state.islandMorphHaptics,
        lastHabitResetDay: state.lastHabitResetDay,
        profile: {
          name: state.profile.name,
          bio: state.profile.bio,
          avatar: state.profile.avatar,
        },
        streak: state.streak,
      };
      codeBox.value = encodeSyncCode(exportPayload);
    } catch (e) {
      codeBox.value = memoryFallbackStorage || '';
    }
  }
  openModal('sync-modal', sourceEl instanceof Element ? sourceEl : null);
}

function exportBackupJsonFile() {
  saveState();
  const dataStr = memoryFallbackStorage || JSON.stringify({ tasks: state.tasks }, null, 2);
  const fileName = `daily-flow-backup-${getTodayKey()}.json`;

  if (window.AndroidNative && typeof window.AndroidNative.shareBackupText === 'function') {
    window.AndroidNative.shareBackupText(fileName, dataStr);
    triggerIslandToast('💾', 'پنجره ذخیره پشتیبان باز شد');
    return;
  }

  try {
    const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    triggerIslandToast('💾', 'فایل پشتیبان JSON دانلود شد');
  } catch (e) {
    openSyncModal();
    triggerIslandToast('📋', 'از گزینه «کپی کد انتقال» استفاده کن');
  }
}

function renderTaskEditModalControls() {
  const task = state.tasks.find((t) => t.id === state.editingTaskId);
  if (!task) return;

  const daySection = document.getElementById('edit-task-day-section');
  if (daySection) {
    daySection.classList.toggle('hidden', Boolean(state.draftEditHabit));
    daySection.querySelectorAll('.edit-day-choice-btn').forEach((btn) => {
      const active = btn.dataset.editDay === state.draftEditDay;
      btn.classList.toggle('bg-[#7fd5d8]', active);
      btn.classList.toggle('text-[#0b1617]', active);
      btn.classList.toggle('border-[#7fd5d8]', active);
      btn.classList.toggle('bg-white/[0.06]', !active);
      btn.classList.toggle('border-white/10', !active);
      btn.classList.toggle('text-slate-300', !active);
    });
  }

  const catContainer = document.getElementById('edit-task-categories');
  if (catContainer) {
    catContainer.innerHTML = getAllFolders()
      .map((folder) => {
        const active = state.draftEditCategory === folder.name;
        return `
          <button
            type="button"
            data-edit-cat="${escapeHtml(folder.name)}"
            class="spring-btn text-xs px-3 py-1.5 rounded-full border cursor-pointer ${
              active
                ? 'bg-[#7fd5d8] text-[#0b1617] border-[#7fd5d8] font-bold'
                : 'bg-white/[0.06] border-white/10 text-slate-300'
            }"
          >
            ${escapeHtml(getFolderDisplay(folder.name))}
          </button>
        `;
      })
      .join('');

    catContainer.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.draftEditCategory = btn.dataset.editCat;
        renderTaskEditModalControls();
        playTactileSound('pop');
      });
    });
  }

  const urgentBtn = document.getElementById('edit-task-urgent-btn');
  if (urgentBtn) {
    urgentBtn.classList.toggle('bg-amber-500/20', state.draftEditUrgent);
    urgentBtn.classList.toggle('border-amber-400/45', state.draftEditUrgent);
    urgentBtn.classList.toggle('text-amber-300', state.draftEditUrgent);
  }

  const habitBtn = document.getElementById('edit-task-habit-btn');
  if (habitBtn) {
    habitBtn.classList.toggle('bg-indigo-500/20', state.draftEditHabit);
    habitBtn.classList.toggle('border-indigo-400/45', state.draftEditHabit);
    habitBtn.classList.toggle('text-indigo-300', state.draftEditHabit);
  }

  const editReminderInp = document.getElementById('edit-task-reminder-time-input');
  const editClearReminderBtn = document.getElementById('edit-task-clear-reminder-btn');
  const editRemSub = document.getElementById('edit-task-reminder-subtext');
  if (editReminderInp && document.activeElement !== editReminderInp) {
    editReminderInp.value = state.draftEditReminderTime || '';
  }
  syncPersianTimePill('edit-task-reminder-time-pill', 'edit-task-reminder-time-display', state.draftEditReminderTime);
  if (editClearReminderBtn) {
    editClearReminderBtn.classList.toggle('hidden', !state.draftEditReminderTime);
    editClearReminderBtn.classList.toggle('inline-flex', Boolean(state.draftEditReminderTime));
  }
  if (editRemSub) {
    const origRem = normalizeReminderTime(task.reminderTime);
    const origDay = getDayViewFromKey(task.scheduledDate || getTodayKey());
    const keepingExistingTodayRem =
      !task.isHabit && !state.draftEditHabit && origDay === 'today' && state.draftEditDay === 'today' && state.draftEditReminderTime === origRem;
    if (!state.draftEditReminderTime) {
      editRemSub.textContent = 'ارسال نوتیفیکیشن سر ساعت انتخاب‌شده';
    } else if (!state.draftEditHabit && state.draftEditDay === 'today' && hasTodayTimePassed(state.draftEditReminderTime)) {
      editRemSub.textContent = keepingExistingTodayRem
        ? `ساعت ${toPersianDigits(state.draftEditReminderTime)} امروز گذشته (کار در امروز باقی می‌ماند)`
        : `ساعت ${toPersianDigits(state.draftEditReminderTime)} امروز گذشته — برای فردا تنظیم می‌شود`;
    } else {
      editRemSub.textContent = `یادآور روی ساعت ${toPersianDigits(state.draftEditReminderTime)} تنظیم شد`;
    }
  }

  const editTargetDayKey = getDayKeyForView(state.editingTaskDayView || 'today');
  const dayAwareTaskState = getTaskStateForDayKey(task, editTargetDayKey);
  const subs = Array.isArray(dayAwareTaskState.subtasks) ? dayAwareTaskState.subtasks : [];
  const counterEl = document.getElementById('edit-subtasks-counter');
  const listEl = document.getElementById('edit-subtasks-list');
  if (counterEl) {
    counterEl.textContent = `${toPersianDigits(subs.length)} مرحله`;
  }
  if (listEl) {
    listEl.innerHTML = subs
      .map(
        (sub) => `
        <div class="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] border border-white/[0.08] px-3 py-2">
          <button type="button" data-edit-sub-toggle="${sub.id}" class="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer">
            <span class="subtask-check ${sub.completed ? 'checked' : ''}">
              ${sub.completed ? '<svg class="w-3 h-3 text-[#0b1617]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>' : ''}
            </span>
            <span dir="auto" class="text-xs truncate ${sub.completed ? 'line-through text-[#7d8e90]' : 'text-white'}">${escapeHtml(sub.title)}</span>
          </button>
          <button type="button" data-edit-sub-del="${sub.id}" aria-label="حذف مرحله" class="spring-btn icon-circle-btn w-6 h-6 rounded-full bg-white/10 text-slate-300 shrink-0 cursor-pointer">
            <svg width="12" height="12" class="w-3 h-3 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      `
      )
      .join('');

    listEl.querySelectorAll('[data-edit-sub-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleSubtask(task.id, btn.dataset.editSubToggle, true, state.editingTaskDayView || 'today');
        renderTaskEditModalControls();
      });
    });

    listEl.querySelectorAll('[data-edit-sub-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subIdToDel = btn.dataset.editSubDel;
        task.subtasks = (task.subtasks || []).filter((s) => s.id !== subIdToDel);
        if (task.isHabit && task.habitHistory) {
          Object.keys(task.habitHistory).forEach((dKey) => {
            const rec = task.habitHistory[dKey];
            if (rec && Array.isArray(rec.doneSubIds)) {
              rec.doneSubIds = rec.doneSubIds.filter((id) => id !== subIdToDel);
            }
          });
        }
        saveState();
        renderTasks();
        updateFocusUI();
        renderTaskEditModalControls();
        playTactileSound('delete');
      });
    });
  }
}

function openTaskEditModal(taskId, dayView = state.selectedDayView, sourceEl = null) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  state.editingTaskId = taskId;
  state.editingTaskDayView = dayView || state.selectedDayView || 'today';
  state.draftEditCategory = task.category || 'شخصی';
  state.draftEditDay = getDayViewFromKey(task.scheduledDate || getTodayKey());
  state.draftEditUrgent = Boolean(task.urgent);
  state.draftEditHabit = Boolean(task.isHabit);
  state.draftEditReminderTime = normalizeReminderTime(task.reminderTime);

  const titleInput = document.getElementById('edit-task-title-input');
  const descInput = document.getElementById('edit-task-desc-input');
  const newSubInput = document.getElementById('new-subtask-input');
  const reminderInp = document.getElementById('edit-task-reminder-time-input');
  if (titleInput) titleInput.value = task.title;
  if (descInput) descInput.value = task.description || '';
  if (newSubInput) newSubInput.value = '';
  if (reminderInp) reminderInp.value = state.draftEditReminderTime || '';

  renderTaskEditModalControls();
  const resolvedSource =
    sourceEl ||
    document.querySelector(`#day-channel-${state.editingTaskDayView} .task-card[data-task-id="${CSS.escape ? CSS.escape(taskId) : taskId}"]`);
  openModal('task-edit-modal', resolvedSource);
}

function addSubtaskFromEditModal() {
  const task = state.tasks.find((t) => t.id === state.editingTaskId);
  const input = document.getElementById('new-subtask-input');
  if (!task || !input) return;
  const clean = input.value.trim();
  if (!clean) return;
  if (!Array.isArray(task.subtasks)) task.subtasks = [];
  task.subtasks.push({
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    title: clean,
    completed: false,
  });
  // باگ ۵: بازگرداندن وضعیت تکمیل کار به انجام‌نشده هنگام افزودن زیرکار جدید در حالت تکمیل خودکار
  if (task.autoCompleteSubtasks !== false && task.completed) {
    task.completed = false;
    if (task.isHabit) {
      syncHabitDaySnapshot(task, getTodayKey());
    }
    scheduleTaskReminderNotification(task);
  }
  input.value = '';
  saveState();
  renderTasks();
  updateFocusUI();
  renderTaskEditModalControls();
  playTactileSound('pop');
}

function renderCustomFoldersManageList() {
  const listEl = document.getElementById('custom-folders-manage-list');
  if (!listEl) return;

  document.querySelectorAll('.folder-emoji-chip').forEach((chip) => {
    const selected = chip.dataset.folderEmoji === state.draftFolderEmoji;
    chip.classList.toggle('bg-[#7fd5d8]/20', selected);
    chip.classList.toggle('border-[#7fd5d8]/45', selected);
    chip.classList.toggle('bg-[#161e20]', !selected);
    chip.classList.toggle('border-white/10', !selected);
  });

  listEl.innerHTML = getAllFolders()
    .map(
      (folder) => `
      <div class="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5">
        <span class="text-xs font-bold text-white">${escapeHtml(folder.emoji)} ${escapeHtml(folder.name)}</span>
        ${
          folder.builtIn
            ? '<span class="text-[10px] text-[#93a3a5]">پیش‌فرض</span>'
            : `<button type="button" data-delete-folder="${escapeHtml(folder.name)}" class="spring-btn text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 cursor-pointer">حذف</button>`
        }
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('[data-delete-folder]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const folderName = btn.dataset.deleteFolder;
      state.customFolders = state.customFolders.filter((f) => f.name !== folderName);
      if (state.folderFilter === folderName) state.folderFilter = 'all';
      if (state.selectedCategory === folderName) state.selectedCategory = 'شخصی';
      if (state.composerCategory === folderName) {
        state.composerCategory = 'شخصی';
        composerFormDirty = true;
      }
      state.tasks.forEach((t) => {
        if (t.category === folderName) {
          t.category = 'شخصی';
          scheduleTaskReminderNotification(t);
        }
      });
      saveState();
      renderFolderFilterChips();
      renderCustomFoldersManageList();
      renderTasks();
      updateHeaderAndProgress();
      updateFocusUI();
      if (state.activeTab === 'stats' || state.activeTab === 'settings') renderSecondaryTabViews();
      playTactileSound('delete');
    });
  });
}

function openFoldersModal(sourceEl = null) {
  state.draftFolderEmoji = '🎓';
  const input = document.getElementById('custom-folder-name-input');
  if (input) input.value = '';
  renderCustomFoldersManageList();
  openModal('folders-modal', sourceEl instanceof Element ? sourceEl : null);
}

/* ==================== منطق فرم شیت کرکره‌ای کار جدید ==================== */
function updateComposerSmartBadges() {
  const badgesEl = document.getElementById('composer-smart-detect-badges');
  const titleInput = document.getElementById('composer-title-input');
  const descInput = document.getElementById('composer-desc-input');
  const submitBtn = document.getElementById('composer-submit-btn');
  if (!badgesEl || !titleInput) return;

  const titleVal = titleInput.value.trim();
  const isDisabled = titleVal.length === 0;
  if (submitBtn) submitBtn.disabled = isDisabled;

  const weights = analyzeTaskSmartDimensions({
    title: titleVal,
    description: descInput ? descInput.value.trim() : '',
    category: state.composerCategory,
    isHabit: state.composerHabit,
    urgent: state.composerUrgent,
    subtasks: state.composerSubtasks.map((t) => ({ title: t })),
  });

  const activeAxes = Object.entries(weights)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2);

  badgesEl.innerHTML = activeAxes
    .map(([axisKey]) => {
      const ax = RADAR_AXES[axisKey];
      return `<span class="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-lg bg-[#7fd5d8]/15 text-[#7fd5d8]">${renderSfIconHtml(ax.icon, 'w-3 h-3')}<span>${ax.label}</span></span>`;
    })
    .join('');
}

function renderComposerSubtasks() {
  const listEl = document.getElementById('composer-subtasks-list');
  const badgeEl = document.getElementById('composer-subtasks-badge');
  const addBtn = document.getElementById('composer-add-option-btn');
  const hintEl = document.getElementById('composer-remaining-hint');
  if (!listEl) return;

  const count = state.composerSubtasks.length;
  if (badgeEl) badgeEl.textContent = `${toPersianDigits(count)} مورد`;
  if (addBtn) addBtn.classList.toggle('hidden', count >= 12);
  if (hintEl) {
    const rem = Math.max(0, 12 - count);
    hintEl.textContent =
      rem === 0
        ? 'حداکثر ۱۲ زیرکار اضافه شده است.'
        : `تا ${toPersianDigits(rem)} زیرکار دیگر می‌توانید اضافه کنید.`;
  }

  listEl.innerHTML = state.composerSubtasks
    .map(
      (val, idx) => `
      <div class="flex items-center gap-2 px-4 py-2">
        <span class="w-4 h-4 rounded-md border border-[#7fd5d8]/45 shrink-0"></span>
        <input
          type="text"
          dir="auto"
          maxlength="90"
          data-composer-sub-idx="${idx}"
          value="${escapeHtml(val)}"
          placeholder="زیرکار ${toPersianDigits(idx + 1)}"
          class="flex-1 min-w-0 bg-transparent py-1 text-xs text-white placeholder-[#7d8e90] outline-none"
        />
        <button
          type="button"
          data-composer-sub-remove="${idx}"
          aria-label="حذف زیرکار"
          class="spring-btn icon-circle-btn w-6 h-6 rounded-full bg-white/10 text-slate-300 shrink-0 cursor-pointer"
        >
          <svg width="12" height="12" class="w-3 h-3 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('[data-composer-sub-idx]').forEach((inp) => {
    const idx = Number(inp.dataset.composerSubIdx);
    inp.addEventListener('input', () => {
      state.composerSubtasks[idx] = inp.value;
      updateComposerSmartBadges();
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (state.composerSubtasks.length < 12) {
          state.composerSubtasks.push('');
          renderComposerSubtasks();
          setTimeout(() => {
            const inputs = listEl.querySelectorAll('[data-composer-sub-idx]');
            inputs[inputs.length - 1]?.focus();
          }, 30);
        }
      }
    });
  });

  listEl.querySelectorAll('[data-composer-sub-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.composerSubRemove);
      state.composerSubtasks.splice(idx, 1);
      renderComposerSubtasks();
      updateComposerSmartBadges();
      playTactileSound('delete');
    });
  });

  if (composerShutterController) {
    composerShutterController.recalculateHalfHeight();
  }
}

function updateComposerTogglesUI(options = {}) {
  const fromScrub = Boolean(options.fromScrub);
  const animateSwitches = Boolean(options.animateSwitches);
  const catVal = document.getElementById('composer-val-category');
  const fsFolderTag = document.getElementById('composer-fs-folder-tag');
  const fsDayTag = document.getElementById('composer-fs-day-tag');
  const daySubtext = document.getElementById('composer-day-subtext');
  const folderLabel = getFolderDisplay(state.composerCategory);
  const dayMeta = getDayViewMeta(state.composerDay);

  if (catVal) catVal.textContent = folderLabel;
  if (fsFolderTag) fsFolderTag.textContent = folderLabel;
  if (fsDayTag) {
    fsDayTag.classList.add('inline-flex', 'items-center', 'gap-1');
    fsDayTag.innerHTML = `${renderSfIconHtml(dayMeta.icon, 'w-3 h-3')}<span>${dayMeta.label}</span>`;
  }

  if (daySubtext) {
    if (state.composerHabit) {
      daySubtext.textContent = 'به عنوان عادت، هر روز تکرار می‌شود';
    } else if (state.composerDay === 'tomorrow') {
      daySubtext.textContent = `فردا (${formatJalaliForDayView('tomorrow')}) در لیست امروز می‌آید`;
    } else if (state.composerDay === 'yesterday') {
      daySubtext.textContent = `در سابقه دیروز (${formatJalaliForDayView('yesterday')}) ثبت می‌شود`;
    } else {
      daySubtext.textContent = 'فقط در برنامه امروز نمایش داده می‌شود';
    }
  }

  const dayRow = document.getElementById('composer-day-row');
  const dayPillGroup = document.getElementById('composer-day-pill-group');
  if (dayRow) {
    dayRow.classList.toggle('opacity-50', Boolean(state.composerHabit));
  }
  if (dayPillGroup) {
    dayPillGroup.classList.toggle('pointer-events-none', Boolean(state.composerHabit));
  }

  const dayOrder = ['yesterday', 'today', 'tomorrow'];
  const dayIdx = Math.max(0, dayOrder.indexOf(state.composerDay));
  const dayIndicator = document.getElementById('composer-day-indicator');
  if (dayIndicator && !fromScrub) {
    dayIndicator.style.transform = `translate3d(${-dayIdx * 100}%, 0, 0)`;
  }

  document.querySelectorAll('.composer-day-chip').forEach((chip) => {
    const active = chip.dataset.composerDay === state.composerDay;
    chip.classList.toggle('is-active', active);
    chip.classList.toggle('text-[#0b1617]', active);
    chip.classList.toggle('font-semibold', active);
    chip.classList.toggle('font-medium', !active);
    chip.classList.toggle('text-slate-300', !active);
  });

  setTgSwitchState(document.getElementById('composer-switch-autocomplete'), state.composerAutoComplete, animateSwitches);
  setTgSwitchState(document.getElementById('composer-switch-urgent'), state.composerUrgent, animateSwitches);
  setTgSwitchState(document.getElementById('composer-switch-habit'), state.composerHabit, animateSwitches);

  const remInp = document.getElementById('composer-reminder-time-input');
  const remClearBtn = document.getElementById('composer-clear-reminder-btn');
  const remSubtext = document.getElementById('composer-reminder-subtext');
  if (remInp && document.activeElement !== remInp) {
    remInp.value = state.composerReminderTime || '';
  }
  syncPersianTimePill('composer-reminder-time-pill', 'composer-reminder-time-display', state.composerReminderTime);
  if (remClearBtn) {
    remClearBtn.classList.toggle('hidden', !state.composerReminderTime);
    remClearBtn.classList.toggle('inline-flex', Boolean(state.composerReminderTime));
  }
  if (remSubtext) {
    if (!state.composerReminderTime) {
      remSubtext.textContent = 'اختیاری — ارسال اعلان سر ساعت مشخص';
    } else if (!state.composerHabit && state.composerDay === 'today' && hasTodayTimePassed(state.composerReminderTime)) {
      remSubtext.textContent = `ساعت ${toPersianDigits(state.composerReminderTime)} امروز گذشته — برای فردا تنظیم می‌شود`;
    } else {
      remSubtext.textContent = `یادآور روی ساعت ${toPersianDigits(state.composerReminderTime)} تنظیم شد`;
    }
  }
}

function getComposerDefaultSignature(defaultDayOverride = null) {
  const day = defaultDayOverride || state.selectedDayView || 'today';
  const cat = state.folderFilter !== 'all' ? state.folderFilter : state.selectedCategory || 'شخصی';
  const urgent = state.filter === 'urgent';
  const habit = state.filter === 'habit';
  return `${day}|${cat}|${urgent ? 1 : 0}|${habit ? 1 : 0}`;
}

function resetComposerFormToDefaults(defaultDayOverride = null) {
  isSubmittingComposer = false;
  state.composerSubtasks = [];
  state.composerDay = defaultDayOverride || state.selectedDayView || 'today';
  state.composerCategory = state.folderFilter !== 'all' ? state.folderFilter : state.selectedCategory || 'شخصی';
  state.composerAutoComplete = true;
  state.composerUrgent = state.filter === 'urgent';
  state.composerHabit = state.filter === 'habit';
  state.composerReminderTime = '';

  const titleInput = document.getElementById('composer-title-input');
  const descInput = document.getElementById('composer-desc-input');
  const remInp = document.getElementById('composer-reminder-time-input');
  if (titleInput && titleInput.value !== '') titleInput.value = '';
  if (descInput && descInput.value !== '') descInput.value = '';
  if (remInp && remInp.value !== '') remInp.value = '';

  updateComposerTogglesUI({ animateSwitches: false });
  renderComposerSubtasks();
  updateComposerSmartBadges();

  composerFormDirty = false;
  composerFormSyncSignature = getComposerDefaultSignature(defaultDayOverride);
}

function openTaskComposer(defaultDayOverride = null, sourceEl = null) {
  isSubmittingComposer = false;
  const desiredSig = getComposerDefaultSignature(defaultDayOverride);
  if (composerFormDirty || composerFormSyncSignature !== desiredSig) {
    resetComposerFormToDefaults(defaultDayOverride);
  }
  composerFormDirty = true;

  const originBtn =
    sourceEl ||
    (window.innerWidth >= 1024
      ? document.getElementById('rail-new-task-btn')
      : document.getElementById('fab-quick-add-btn'));
  if (composerShutterController && window.innerWidth >= 640) {
    composerShutterController.handleDesktopResize();
  }
  openModal('task-composer-modal', originBtn);

  if (composerShutterController && window.innerWidth < 640) {
    composerShutterController.animateOpen();
  }

  const titleInput = document.getElementById('composer-title-input');
  const isMobileTouch =
    window.innerWidth < 768 ||
    ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth < 1024);

  if (isMobileTouch) {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  } else {
    setTimeout(() => titleInput?.focus(), 90);
  }
}

/* ==================== پنجره فرمان سریع (Command Palette) ==================== */
function renderCommandPaletteList(queryText = '') {
  const listEl = document.getElementById('command-palette-list');
  if (!listEl) return;

  const q = String(queryText || '').trim().toLowerCase();
  const items = [
    {
      icon: 'plus',
      title: q ? `ایجاد کار برای امروز: «${queryText.trim()}»` : 'ایجاد کار برای امروز',
      sub: 'ثبت تسک در برنامه امروز',
      action: () => {
        closeModal('command-palette-modal');
        if (q) {
          addTask(queryText.trim(), { dayView: 'today' });
        } else {
          openTaskComposer('today');
        }
      },
    },
    {
      icon: 'sunrise',
      title: q ? `برنامه‌ریزی برای فردا: «${queryText.trim()}»` : 'ثبت تسک فردایی',
      sub: 'آماده‌سازی کار برای فردا',
      action: () => {
        closeModal('command-palette-modal');
        if (q) {
          addTask(queryText.trim(), { dayView: 'tomorrow' });
        } else {
          openTaskComposer('tomorrow');
        }
      },
    },
    {
      icon: state.taskViewMode === 'timeline' ? 'list-bullet' : 'timeline',
      title: state.taskViewMode === 'timeline' ? 'تغییر نمای کارها به لیست' : 'تغییر نمای کارها به خط زمانی',
      sub: 'جابه‌جایی بین نمای کارت‌ها و محور ساعت روزانه',
      action: () => {
        closeModal('command-palette-modal');
        switchTab('tasks');
        setTaskViewMode(state.taskViewMode === 'timeline' ? 'list' : 'timeline');
      },
    },
    {
      icon: 'clock-rewind',
      title: 'مشاهده کارهای دیروز (و انتقال به امروز)',
      sub: 'بررسی عملکرد دیروز یا انتقال کارهای ناتمام',
      action: () => {
        closeModal('command-palette-modal');
        switchTab('tasks');
        setSelectedDayView('yesterday');
      },
    },
    {
      icon: 'notebook',
      title: 'باز کردن دفترچه یادداشت',
      sub: 'مشاهده و جستجو در یادداشت‌ها و ایده‌ها',
      action: () => {
        closeModal('command-palette-modal');
        openNotebookModal();
      },
    },
    {
      icon: 'edit',
      title: q ? `ثبت در دفترچه: «${queryText.trim()}»` : 'نوشتن یادداشت جدید در دفترچه',
      sub: 'ثبت عنوان و متن چندخطی با تاریخ شمسی',
      action: () => {
        closeModal('command-palette-modal');
        if (q) {
          addQuickNote(queryText.trim());
        } else {
          openNoteEditorModal(null);
        }
      },
    },
    {
      icon: state.focusRunning ? 'pause' : 'timer',
      title: state.focusRunning ? 'توقف تایمر تمرکز' : 'شروع تایمر تمرکز عمیق',
      sub: 'همگام با داینامیک آیلند',
      action: () => {
        closeModal('command-palette-modal');
        state.focusRunning ? pauseFocusTimer() : startFocusTimer();
      },
    },
    {
      icon: state.zenMode ? 'zen-exit' : 'zen-enter',
      title: state.zenMode ? 'خروج از حالت ذِن' : 'ورود به حالت ذِن (اتاق تمرکز تمام‌صفحه)',
      sub: 'خلوت‌سازی کامل صفحه برای تمرکز عمیق بدون حواس‌پرتی',
      action: () => {
        closeModal('command-palette-modal');
        setZenMode(!state.zenMode);
      },
    },
    {
      icon: state.colorMode === 'dark' ? 'sun' : 'moon',
      title: state.colorMode === 'dark' ? 'تغییر به حالت روز' : 'تغییر به حالت شب',
      sub: 'تغییر حالت تاریک و روشن برنامه',
      action: () => {
        closeModal('command-palette-modal');
        toggleColorMode();
      },
    },
    {
      icon: 'photo',
      title: state.wallpaperEnabled ? 'خاموش کردن والپیپر پس‌زمینه' : 'فعال کردن والپیپر اختصاصی تم',
      sub: 'تغییر سریع بین پس‌زمینه والپیپر و حالت ساده اتمسفریک',
      action: () => {
        closeModal('command-palette-modal');
        setWallpaperEnabled(!state.wallpaperEnabled, { animate: true });
      },
    },
    {
      icon: 'chart',
      title: 'نمایش آمار و نمودار راداری رشد',
      sub: 'تحلیل ذهن، کارایی، انضباط و جسم',
      action: () => {
        closeModal('command-palette-modal');
        switchTab('stats');
      },
    },
    {
      icon: 'settings',
      title: 'تنظیمات، اعلان‌ها و پشتیبان‌گیری آفلاین',
      sub: 'مدیریت یادآورها، پوشه‌ها و خروجی JSON',
      action: () => {
        closeModal('command-palette-modal');
        switchTab('settings');
      },
    },
  ];

  getTasksForDayView('today').slice(0, 6).forEach((task) => {
    items.push({
      icon: task.completed ? 'check-circle' : 'target',
      title: `تمرکز روی: ${task.title}`,
      sub: getFolderDisplay(task.category),
      action: () => {
        closeModal('command-palette-modal');
        setFocusedTask(task.id);
      },
    });
  });

  currentCmdItems = q
    ? items.filter((it, idx) => idx <= 1 || idx === 4 || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q))
    : items;

  cmdSelectedIndex = Math.min(cmdSelectedIndex, Math.max(0, currentCmdItems.length - 1));

  listEl.innerHTML = currentCmdItems
    .map(
      (item, idx) => `
      <button
        type="button"
        data-cmd-idx="${idx}"
        class="cmd-item w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-transparent text-right cursor-pointer ${
          idx === cmdSelectedIndex ? 'is-selected' : 'hover:bg-white/[0.06]'
        }"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="ui-badge-icon w-7 h-7 rounded-xl bg-[#7fd5d8]/15 text-[#7fd5d8] inline-flex items-center justify-center shrink-0">${renderSfIconHtml(item.icon, 'w-3.5 h-3.5')}</span>
          <div class="min-w-0">
            <div dir="auto" class="text-xs font-bold text-white truncate">${escapeHtml(item.title)}</div>
            <div class="text-[10px] text-[#93a3a5] truncate">${escapeHtml(item.sub)}</div>
          </div>
        </div>
        <span class="text-[10px] text-[#7fd5d8] shrink-0">↵</span>
      </button>
    `
    )
    .join('');

  listEl.querySelectorAll('[data-cmd-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = currentCmdItems[Number(btn.dataset.cmdIdx)];
      if (item) item.action();
    });
  });

  // باگ ۱۴: اسکرول خودکار آیتم انتخاب‌شده به ناحیه دید هنگام پیمایش با کیبورد
  const selectedBtn = listEl.querySelector('.cmd-item.is-selected');
  if (selectedBtn && typeof selectedBtn.scrollIntoView === 'function') {
    selectedBtn.scrollIntoView({ block: 'nearest' });
  }
}

function openCommandPalette(sourceEl = null) {
  const input = document.getElementById('command-palette-input');
  cmdSelectedIndex = 0;
  if (input) input.value = '';
  renderCommandPaletteList('');
  openModal('command-palette-modal', sourceEl instanceof Element ? sourceEl : null);
  input?.focus();
}

/* ==================== مدیریت دکمه بازگشت اندروید و نمایشگر تمام‌صفحه ==================== */
function setupAndroidBackButtonHandler() {
  let hasBackLayer = false;
  let ignoreNextPop = false;
  const isNativeWrapper = Boolean(window.AndroidNative);

  const isModalVisible = (id) => {
    const el = document.getElementById(id);
    return Boolean(el && !el.classList.contains('hidden') && !el.classList.contains('is-closing'));
  };

  const isAnyLayerOpen = () => {
    for (let i = 0; i < ALL_MODAL_IDS.length; i++) {
      if (isModalVisible(ALL_MODAL_IDS[i])) return true;
    }
    if (isHomeMoreMenuOpen()) return true;
    if (state.zenMode) return true;
    if (state.islandMode === 'expanded') return true;
    const appearanceSubpage = document.getElementById('tg-appearance-subpage');
    if (appearanceSubpage && !appearanceSubpage.classList.contains('hidden')) return true;
    const islandSubpage = document.getElementById('tg-island-subpage');
    if (islandSubpage && !islandSubpage.classList.contains('hidden')) return true;
    if (state.inspectedTaskId) return true;
    if (state.activeTab !== 'tasks') return true;
    return false;
  };

  const syncBackLayerState = () => {
    if (isNativeWrapper) return;
    const shouldHaveLayer = isAnyLayerOpen();
    if (shouldHaveLayer && !hasBackLayer) {
      hasBackLayer = true;
      try {
        window.history.pushState({ dfLayer: true }, '');
      } catch (e) {}
    } else if (!shouldHaveLayer && hasBackLayer) {
      hasBackLayer = false;
      ignoreNextPop = true;
      try {
        window.history.back();
      } catch (e) {
        ignoreNextPop = false;
      }
    }
  };

  syncBackLayerCallback = syncBackLayerState;

  const handleHardwareBackAction = () => {
    // باگ ۱۷: جلوگیری از عملکرد دکمه بازگشت در حین اعمال بروزرسانی اتمی
    if (state.isApplyingUpdate) {
      return true;
    }

    for (let i = 0; i < ALL_MODAL_IDS.length; i++) {
      if (isModalVisible(ALL_MODAL_IDS[i])) {
        if (
          ALL_MODAL_IDS[i] === 'task-composer-modal' &&
          composerShutterController &&
          composerShutterController.isFullscreenMode()
        ) {
          composerShutterController.snapToHalf();
          playTactileSound('pop');
          return true;
        }
        closeModal(ALL_MODAL_IDS[i]);
        playTactileSound('pop');
        return true;
      }
    }

    if (isHomeMoreMenuOpen()) {
      closeHomeMoreMenu(false);
      return true;
    }

    if (state.islandMode === 'expanded') {
      setIslandMode('idle');
      playTactileSound('pop');
      return true;
    }

    if (state.zenMode) {
      setZenMode(false);
      return true;
    }

    const islandSubpage = document.getElementById('tg-island-subpage');
    if (islandSubpage && !islandSubpage.classList.contains('hidden')) {
      closeIslandSettingsSubpage();
      return true;
    }

    const appearanceSubpage = document.getElementById('tg-appearance-subpage');
    if (appearanceSubpage && !appearanceSubpage.classList.contains('hidden')) {
      closeAppearanceSettingsSubpage();
      return true;
    }

    if (state.inspectedTaskId) {
      closeDesktopInspector();
      playTactileSound('pop');
      return true;
    }

    if (state.activeTab !== 'tasks') {
      switchTab('tasks');
      return true;
    }

    return false;
  };

  window.__handleNativeBack = () => handleHardwareBackAction();

  window.addEventListener('popstate', () => {
    if (ignoreNextPop) {
      ignoreNextPop = false;
      return;
    }
    hasBackLayer = false;
    const consumed = handleHardwareBackAction();
    if (consumed) {
      syncBackLayerState();
    }
  });

  document.addEventListener('backbutton', (e) => {
    const consumed = handleHardwareBackAction();
    if (consumed) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      syncBackLayerState();
    }
  });
}

function getEffectiveAppViewportMetrics() {
  const vv = window.visualViewport;
  const vvHeight = vv ? Math.round(vv.height) : window.innerHeight;
  const vvKeyboard = vv
    ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
    : 0;
  const nativeIme = Math.max(0, Math.round(nativeViewportInsets.ime || 0));
  /* در WebView Edge-to-Edge برخی رام‌ها (مانند MIUI/اندروید ۱۳) visualViewport هنگام باز شدن کیبورد کوچک نمی‌شود */
  const vvDidNotShrink = nativeIme > 40 && vvKeyboard < nativeIme * 0.5;
  const effectiveHeight = vvDidNotShrink
    ? Math.max(260, vvHeight - nativeIme)
    : vvHeight;
  const effectiveKeyboard = vvDidNotShrink ? nativeIme : vvKeyboard;
  return {
    height: effectiveHeight,
    keyboardHeight: effectiveKeyboard,
  };
}

function applyNativeInsetsToDom(topPx, bottomPx, imePx) {
  const nextTop = Math.max(0, Math.round(Number(topPx) || 0));
  const nextBottom = Math.max(0, Math.round(Number(bottomPx) || 0));
  const nextIme = Math.max(0, Math.round(Number(imePx) || 0));
  if (
    nativeViewportInsets.top === nextTop &&
    nativeViewportInsets.bottom === nextBottom &&
    nativeViewportInsets.ime === nextIme
  ) {
    return;
  }
  nativeViewportInsets.top = nextTop;
  nativeViewportInsets.bottom = nextBottom;
  nativeViewportInsets.ime = nextIme;

  if (!nativeInsetsRafPending) {
    nativeInsetsRafPending = true;
    requestAnimationFrame(() => {
      nativeInsetsRafPending = false;
      const root = document.documentElement;
      root.style.setProperty('--native-inset-top', `${nativeViewportInsets.top}px`);
      root.style.setProperty(
        '--native-inset-bottom',
        `${nativeViewportInsets.ime > 40 ? 0 : nativeViewportInsets.bottom}px`
      );
      if (typeof syncViewportCallback === 'function') {
        syncViewportCallback();
      }
    });
  }
}

window.__applyNativeInsets = applyNativeInsetsToDom;

function setupFullScreenViewportSync() {
  const root = document.documentElement;
  let lastVpWidth = -1;
  let lastVpHeight = -1;
  let lastVpKeyboard = -1;
  let vpSyncRafPending = false;

  const syncViewportNow = (force = false) => {
    const width = window.innerWidth;
    const { height, keyboardHeight } = getEffectiveAppViewportMetrics();
    const widthChanged = width !== lastVpWidth;
    const heightChanged = height !== lastVpHeight;
    const keyboardChanged = keyboardHeight !== lastVpKeyboard;

    if (!force && !widthChanged && !heightChanged && !keyboardChanged) {
      return;
    }

    const isFirstSync = lastVpWidth === -1;
    lastVpWidth = width;
    lastVpHeight = height;
    lastVpKeyboard = keyboardHeight;

    if (isFirstSync || heightChanged) {
      root.style.setProperty('--app-viewport-height', `${height}px`);
    }
    if (isFirstSync || keyboardChanged) {
      root.style.setProperty('--keyboard-offset', `${keyboardHeight}px`);
    }

    // باگ ۲۰: پاک‌سازی استایل‌های موبایل شیت هنگام تغییر سایز به دسکتاپ و بازمحاسبه ارتفاع نیمه‌باز در موبایل
    if (width >= 640) {
      if (isFirstSync || widthChanged) {
        syncDynamicIslandHiddenState(false);
      }
      if (
        composerShutterController &&
        !document.getElementById('task-composer-modal')?.classList.contains('hidden')
      ) {
        composerShutterController.handleDesktopResize();
      }
    } else if (composerShutterController && (heightChanged || keyboardChanged || widthChanged)) {
      composerShutterController.recalculateHalfHeight();
    }

    if (isFirstSync || widthChanged) {
      syncDynamicIslandExpandedHeight();
      syncBottomNavIndicator({ instant: true });
      syncDynamicPillIndicator({
        barId: 'task-filter-pill-bar',
        indicatorId: 'task-filter-indicator',
        blobId: 'task-filter-indicator-blob',
        btnSelector: '.filter-chip',
        activeValue: state.filter,
        dataAttr: 'filter',
        animateStretch: false,
        fromScrub: true,
      });
      if (!document.getElementById('notebook-modal')?.classList.contains('hidden')) {
        syncDynamicPillIndicator({
          barId: 'notebook-filter-pill-bar',
          indicatorId: 'notebook-filter-indicator',
          blobId: 'notebook-filter-indicator-blob',
          btnSelector: '.notebook-filter-chip',
          activeValue: state.notebookFilter,
          dataAttr: 'noteFilter',
          animateStretch: false,
          fromScrub: true,
        });
      }
    }
  };

  const syncViewport = () => {
    if (vpSyncRafPending) return;
    vpSyncRafPending = true;
    requestAnimationFrame(() => {
      vpSyncRafPending = false;
      syncViewportNow(false);
    });
  };

  syncViewportCallback = syncViewport;
  if (window.__dfInitialNativeInsets && typeof window.__dfInitialNativeInsets === 'object') {
    const initIns = window.__dfInitialNativeInsets;
    applyNativeInsetsToDom(initIns.top, initIns.bottom, initIns.ime);
  }
  syncViewportNow(true);
  window.addEventListener('resize', syncViewport, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(() => syncViewportNow(true), 120), { passive: true });

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncViewport, { passive: true });
    window.visualViewport.addEventListener('scroll', syncViewport, { passive: true });
  }

  document.addEventListener('focusin', (e) => {
    const target = e.target;
    if (!target || (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA')) return;
    const insideComposer = Boolean(target.closest('#composer-shutter-sheet'));
    setTimeout(() => {
      syncViewport();
      if (insideComposer) {
        const scrollBody = document.getElementById('composer-scroll-body');
        if (scrollBody && scrollBody.scrollTop <= 16) return;
      }
      try {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } catch (err) {}
    }, 260);
  });
}

/* ==================== سیستم بروزرسانی اتمی با داینامیک آیلند و پرده تمام‌صفحه ==================== */
function renderUpdateOverlayNotes(notesList) {
  const notesEl = document.getElementById('update-overlay-notes');
  if (!notesEl) return;
  const cleanNotes = Array.isArray(notesList)
    ? notesList.map((n) => String(n || '').trim()).filter(Boolean)
    : [];

  if (cleanNotes.length === 0) {
    notesEl.classList.add('hidden');
    notesEl.innerHTML = '';
    return;
  }

  notesEl.classList.remove('hidden');
  notesEl.innerHTML = cleanNotes
    .slice(0, 4)
    .map(
      (item) => `
      <li class="flex items-start gap-2 leading-relaxed">
        <span class="task-meta-dot mt-1.5 shrink-0" style="background-color: var(--mint-accent);"></span>
        <span>${escapeHtml(item)}</span>
      </li>
    `
    )
    .join('');
}

function setUpdateOverlayProgress({ icon, version, title, status, stepLabel, percent, notes }) {
  const iconEl = document.getElementById('update-overlay-icon');
  const versionEl = document.getElementById('update-overlay-version');
  const titleEl = document.getElementById('update-overlay-title');
  const statusEl = document.getElementById('update-overlay-status');
  const stepEl = document.getElementById('update-overlay-step-label');
  const pctEl = document.getElementById('update-overlay-percent');
  const fillEl = document.getElementById('update-overlay-progress-fill');

  if (icon && iconEl) {
    iconEl.classList.add('inline-flex', 'items-center', 'justify-center');
    iconEl.innerHTML = renderToastIconHtml(icon, 'w-8 h-8');
  }
  if (version && versionEl) versionEl.textContent = version;
  if (title && titleEl) titleEl.textContent = title;
  if (status && statusEl) statusEl.textContent = status;
  if (stepLabel && stepEl) stepEl.textContent = stepLabel;
  if (typeof percent === 'number') {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (pctEl) pctEl.textContent = `${toPersianDigits(clamped)}٪`;
    if (fillEl) fillEl.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`;
  }
  if (notes !== undefined) {
    renderUpdateOverlayNotes(notes);
  }
}

function showUpdateReadyInDynamicIsland() {
  if (!state.pendingUpdateWorker || state.isApplyingUpdate) return;

  const activeTag = document.activeElement?.tagName;
  if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
    const resumeAfterTyping = () => {
      document.removeEventListener('focusout', resumeAfterTyping);
      setTimeout(() => {
        if (state.pendingUpdateWorker && !state.isApplyingUpdate) {
          showUpdateReadyInDynamicIsland();
        }
      }, 650);
    };
    document.addEventListener('focusout', resumeAfterTyping, { once: true });
    return;
  }

  const meta = state.pendingUpdateVersionMeta;
  const verText = meta && meta.version ? `v${String(meta.version).replace(/^v/i, '')}` : '';
  const toastMessage = verText
    ? `بروزرسانی ${verText} آماده است`
    : 'بروزرسانی جدید آماده است';

  // باگ ۱۱: ارسال پرچم isUpdateToast: true تا تنها لمس اعلان آپدیت باعث اجرای نصب شود
  triggerIslandToast('✨', toastMessage, {
    duration: 20000,
    actionLabel: 'نصب',
    isUpdateToast: true,
    onAction: () => {
      startAtomicAppUpdate();
    },
  });
}

function startAtomicAppUpdate() {
  if (state.isApplyingUpdate) return;
  const worker = state.pendingUpdateWorker;
  if (!worker) return;

  state.isApplyingUpdate = true;
  clearActiveIslandToastState();
  if (state.islandMode === 'expanded') {
    setIslandMode('idle', { skipMorph: true });
  }

  ALL_MODAL_IDS.forEach((mId) => closeModal(mId));

  const meta = state.pendingUpdateVersionMeta || {
    version: 'جدید',
    title: 'بهبود سرعت و امکانات جدید برنامه',
    notes: ['آماده‌سازی فایل‌های نسخه جدید بدون بهم‌ریختگی'],
  };
  const formattedVersion = meta.version
    ? /^v/i.test(String(meta.version))
      ? String(meta.version)
      : `v${meta.version}`
    : 'نسخه جدید';

  try {
    sessionStorage.setItem('df_applying_update', '1');
    sessionStorage.setItem('df_update_meta', JSON.stringify(meta));
  } catch (e) {}

  setUpdateOverlayProgress({
    icon: '✨',
    version: formattedVersion,
    title: 'در حال دریافت و آماده‌سازی...',
    status: meta.title || 'هماهنگ‌سازی فایل‌های نسخه جدید',
    stepLabel: 'بررسی بسته‌های بروزرسانی...',
    percent: 18,
    notes: meta.notes || [],
  });

  const overlay = document.getElementById('app-update-overlay');
  if (overlay) {
    overlay.classList.remove('hidden', 'is-overlay-fading-out');
    overlay.classList.add('flex', 'is-overlay-entering');
  }

  playTactileSound('pop');
  triggerHaptic(10);

  const safetyReloadTimer = setTimeout(() => {
    window.location.reload();
  }, 8000);

  setTimeout(() => {
    setUpdateOverlayProgress({
      title: 'در حال نصب بروزرسانی...',
      stepLabel: 'پاک‌سازی کش قبلی و جایگزینی فایل‌ها...',
      percent: 54,
    });
    try {
      if (window.AndroidNative && typeof window.AndroidNative.clearWebCache === 'function') {
        window.AndroidNative.clearWebCache();
      }
    } catch (e) {}
  }, 460);

  setTimeout(() => {
    setUpdateOverlayProgress({
      title: 'در حال اعمال تغییرات...',
      stepLabel: 'فعال‌سازی نسخه جدید...',
      percent: 78,
    });

    try {
      worker.postMessage({ type: 'SKIP_WAITING' });
    } catch (e) {
      clearTimeout(safetyReloadTimer);
      window.location.reload();
      return;
    }

    setTimeout(() => {
      clearTimeout(safetyReloadTimer);
      window.location.reload();
    }, 1600);
  }, 980);
}

function updateAppVersionSettingsUI() {
  const valEl = document.getElementById('tg-val-app-update');
  const subEl = document.getElementById('tg-app-update-subtext');
  const hasReadyUpdate = Boolean(state.pendingUpdateWorker);

  if (hasReadyUpdate) {
    const remoteVer = state.pendingUpdateVersionMeta?.version
      ? `v${String(state.pendingUpdateVersionMeta.version).replace(/^v/i, '')}`
      : 'جدید';
    if (valEl) valEl.textContent = `نصب ${remoteVer} ‹`;
    if (subEl) subEl.textContent = 'بروزرسانی آماده است — برای نصب لمس کنید';
  } else {
    if (valEl) valEl.textContent = `v${APP_VERSION} ✓`;
    if (subEl) subEl.textContent = `نسخه فعلی v${APP_VERSION} — لمس برای بررسی بروزرسانی`;
  }
}

async function checkForAppUpdateManually() {
  if (state.pendingUpdateWorker) {
    startAtomicAppUpdate();
    return;
  }

  const valEl = document.getElementById('tg-val-app-update');
  if (valEl) valEl.textContent = 'در حال بررسی...';
  playTactileSound('pop');

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('./');
      if (reg) {
        await reg.update();
        if (reg.waiting && navigator.serviceWorker.controller) {
          await handleWaitingServiceWorker(reg.waiting);
          updateAppVersionSettingsUI();
          return;
        }
        // باگ ۱۲: انتظار برای اتمام نصب نسخه جدید در صورتی که کارگر در وضعیت installing باشد
        if (reg.installing) {
          if (valEl) valEl.textContent = 'در حال دریافت...';
          const installingWorker = reg.installing;
          await new Promise((resolve) => {
            let settled = false;
            const done = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            const waitTimeout = setTimeout(done, 12000);
            installingWorker.addEventListener('statechange', () => {
              if (
                installingWorker.state === 'installed' ||
                installingWorker.state === 'activated' ||
                installingWorker.state === 'redundant'
              ) {
                clearTimeout(waitTimeout);
                done();
              }
            });
          });
          if (reg.waiting && navigator.serviceWorker.controller) {
            await handleWaitingServiceWorker(reg.waiting);
            updateAppVersionSettingsUI();
            return;
          }
        }
      }
    }
  } catch (e) {}

  updateAppVersionSettingsUI();
  if (!state.pendingUpdateWorker) {
    triggerIslandToast('✅', `برنامه روی آخرین نسخه (v${APP_VERSION}) است`);
  }
}

async function handleWaitingServiceWorker(worker) {
  if (!worker) return;
  state.pendingUpdateWorker = worker;

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 4000) : null;
    const res = await fetch(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    if (timeoutId) clearTimeout(timeoutId);
    if (res && res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') {
        state.pendingUpdateVersionMeta = data;
      }
    }
  } catch (e) {}

  updateAppVersionSettingsUI();
  updateHeaderAndProgress();
  showUpdateReadyInDynamicIsland();
}

function registerOfflineServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') return;

  let isRefreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isRefreshing) return;
    if (state.isApplyingUpdate) {
      isRefreshing = true;
      window.location.reload();
    }
  });

  const runSwRegistration = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) {
          handleWaitingServiceWorker(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              handleWaitingServiceWorker(newWorker);
            }
          });
        });

        setTimeout(() => {
          reg.update().catch(() => {});
        }, 1600);

        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) {
            reg.update().catch(() => {});
          }
        });

        setInterval(() => {
          reg.update().catch(() => {});
        }, 25 * 60 * 1000);
      })
      .catch(() => {});
  };

  if (document.readyState === 'complete') {
    runSwRegistration();
  } else {
    window.addEventListener('load', runSwRegistration, { once: true });
  }
}

function finishPostReloadUpdateCurtain() {
  let applyingFlag = null;
  let metaRaw = null;
  try {
    applyingFlag = sessionStorage.getItem('df_applying_update');
    metaRaw = sessionStorage.getItem('df_update_meta');
  } catch (e) {}

  if (applyingFlag !== '1') return;

  try {
    sessionStorage.removeItem('df_applying_update');
    sessionStorage.removeItem('df_update_meta');
  } catch (e) {}

  let meta = null;
  if (metaRaw) {
    try {
      meta = JSON.parse(metaRaw);
    } catch (e) {}
  }

  const formattedVersion =
    meta && meta.version
      ? /^v/i.test(String(meta.version))
        ? String(meta.version)
        : `v${meta.version}`
      : `v${APP_VERSION}`;

  setUpdateOverlayProgress({
    icon: '✅',
    version: formattedVersion,
    title: 'بروزرسانی نصب شد',
    status: (meta && meta.title) || 'نسخه جدید آماده استفاده است',
    stepLabel: 'تکمیل نصب و اعمال تغییرات',
    percent: 100,
    notes: (meta && meta.notes) || [],
  });

  const overlay = document.getElementById('app-update-overlay');
  if (overlay) {
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    setTimeout(() => {
      overlay.classList.add('is-overlay-fading-out');
      setTimeout(() => {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex', 'is-overlay-entering', 'is-overlay-fading-out');
      }, 380);
    }, 650);
  }

  playTactileSound('complete');
  triggerHaptic(14);
}

/* ==================== راه‌اندازی اولیه برنامه ==================== */
function initApp() {
  const supportsGpuIslandClip =
    typeof CSS !== 'undefined' &&
    typeof CSS.registerProperty === 'function' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('clip-path', 'inset(0px round 22px)');
  document.body.classList.toggle('island-legacy-box', !supportsGpuIslandClip);

  loadState();
  applyAdaptiveRenderCalibration();
  initAdaptiveRenderEngine();
  initGyroscopeSpecularEngine();
  applyThemePreferences();
  applyMotionProfilePreferences();
  applyDynamicIslandPreferences();
  setupTaskListDelegation();
  syncTaskViewModeUI({ fromScrub: false });
  renderFolderFilterChips();
  syncTasksFilterActiveBadge();
  renderTasks({ cascade: true });
  renderQuickNotes();
  syncIslandAmbientButtonUI();
  syncFocusAmbientPanelUI();
  updateFocusUI();
  updateHeaderAndProgress();
  updateAppVersionSettingsUI();
  finishPostReloadUpdateCurtain();
  syncDynamicIslandExpandedHeight();
  syncBottomNavIndicator({ instant: true });

  const resyncLayoutMetrics = () => {
    syncDynamicIslandExpandedHeight();
    syncBottomNavIndicator({ instant: true });
    syncDynamicPillIndicator({
      barId: 'task-filter-pill-bar',
      indicatorId: 'task-filter-indicator',
      blobId: 'task-filter-indicator-blob',
      btnSelector: '.filter-chip',
      activeValue: state.filter,
      dataAttr: 'filter',
      animateStretch: false,
      fromScrub: true,
    });
  };

  // باگ ۲۰: همگام‌سازی مجدد کپسول فیلترها پس از لود فونت Vazirmatn و Tailwind CDN
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resyncLayoutMetrics).catch(() => {});
  }
  const runLoadResync = () => {
    resyncLayoutMetrics();
    setTimeout(resyncLayoutMetrics, 220);
  };
  if (document.readyState === 'complete') {
    runLoadResync();
  } else {
    window.addEventListener('load', runLoadResync, { once: true });
  }

  setupFullScreenViewportSync();
  setupAndroidBackButtonHandler();
  registerOfflineServiceWorker();

  /* تعاملات زنده کاشی‌های داشبورد بنتو HyperOS 4 */
  document.getElementById('bento-rings-tile')?.addEventListener('click', () => {
    switchTab('stats');
  });

  document.getElementById('bento-goal-pill')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const goals = [3, 5, 8, 10, 12];
    state.dailyGoal = goals[(goals.indexOf(state.dailyGoal) + 1) % goals.length];
    saveState();
    updateHeaderAndProgress();
    if (state.activeTab === 'stats' || state.activeTab === 'settings') renderSecondaryTabViews();
    playTactileSound('pop');
    triggerHaptic(7);
    triggerIslandToast('🎯', `هدف روزانه روی ${toPersianDigits(state.dailyGoal)} کار تنظیم شد`);
  });

  document.getElementById('bento-streak-tile')?.addEventListener('click', () => {
    switchTab('stats');
  });

  document.getElementById('bento-spotlight-start-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const focusedTask = getFocusedTaskForDisplay();
    if (!focusedTask && !state.focusRunning) {
      openTaskComposer(null, e.currentTarget);
      return;
    }
    state.focusRunning ? pauseFocusTimer() : startFocusTimer();
  });

  document.getElementById('bento-spotlight-tile')?.addEventListener('click', (e) => {
    if (e.target.closest('#bento-spotlight-start-btn')) return;
    e.stopPropagation();
    const focusedTask = getFocusedTaskForDisplay();
    if (!focusedTask) {
      openTaskComposer(null, e.currentTarget);
      return;
    }
    setIslandMode('expanded');
    playTactileSound('pop');
  });

  // باگ ۳: نمایش اعلان تکمیل جلسه تمرکزی که هنگام بسته بودن برنامه به پایان رسیده است
  if (pendingOfflineFocusCompletionMinutes) {
    const mins = pendingOfflineFocusCompletionMinutes;
    pendingOfflineFocusCompletionMinutes = null;
    setTimeout(() => {
      triggerIslandToast('🎉', `جلسه ${toPersianDigits(mins)} دقیقه‌ای تمرکز شما کامل و ثبت شد`, {
        duration: 3600,
      });
    }, 500);
  }

  window.__onNativeNotificationPermission = (granted) => {
    const isGranted = Boolean(granted);
    updateNotificationSettingsUI();
    if (isGranted && state.dailyReminderEnabled) {
      syncDailyStreakReminderNotification(true, false);
    }
    if (isGranted) {
      syncAllTaskReminderNotifications();
    }
    if (typeof pendingNativeNotifPermResolver === 'function') {
      const done = pendingNativeNotifPermResolver;
      pendingNativeNotifPermResolver = null;
      done(isGranted);
    }
  };

  window.__onNativeNotificationOpen = (channel) => {
    if (channel === 'focus') {
      switchTab('focus');
    } else if (channel === 'tasks' || channel === 'daily') {
      switchTab('tasks');
      if (state.selectedDayView !== 'today') {
        setSelectedDayView('today');
      }
    }
  };

  if (window.__dfPendingNotificationChannel) {
    const pendingCh = window.__dfPendingNotificationChannel;
    window.__dfPendingNotificationChannel = null;
    window.__onNativeNotificationOpen(pendingCh);
  }

  if (state.dailyReminderEnabled) {
    syncDailyStreakReminderNotification(true, true);
  }
  syncAllTaskReminderNotifications();
  updateNotificationSettingsUI();

  if (state.focusRunning && typeof state.focusEndTimestamp === 'number') {
    syncFocusTimerTick(true);
    if (state.focusRunning) {
      ensureFocusIntervalLoop();
      scheduleFocusEndNotification();
    }
  }

  const wakeUpAtomicTimer = () => {
    checkAndHandleMidnightRollover();
    syncTimelineLiveNowIfNeeded();
    if (state.focusRunning) {
      syncFocusTimerTick(true);
      if (state.focusRunning) {
        ensureFocusIntervalLoop();
      }
    }
    if (state.ambientMode && state.ambientMode !== 'off') {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      } else if (!audioCtx || audioCtx.state === 'closed' || !activeAmbientCleanup) {
        setAmbientMode(state.ambientMode);
      }
    }
    updateNotificationSettingsUI();
  };
  setInterval(() => {
    if (document.hidden) return;
    checkAndHandleMidnightRollover();
    syncTimelineLiveNowIfNeeded();
  }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseFocusIntervalLoop();
    } else {
      wakeUpAtomicTimer();
    }
  });
  window.addEventListener('pageshow', wakeUpAtomicTimer, { passive: true });
  window.addEventListener('focus', wakeUpAtomicTimer, { passive: true });

  composerShutterController = initComposerShutterGesture();
  requestAnimationFrame(() => {
    resetComposerFormToDefaults(null);
  });

  /* رویدادها و اسکرول انگشتی نوار سه‌روزه: دیروز | امروز | فردا */
  const dayOrderList = ['yesterday', 'today', 'tomorrow'];
  document.querySelectorAll('.day-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSelectedDayView(btn.dataset.dayView || 'today');
    });
  });

  setupLiquidBarScrubbing({
    barEl: document.getElementById('day-switcher-bar'),
    indicatorId: 'day-nav-indicator',
    blobId: 'day-nav-indicator-blob',
    items: dayOrderList,
    getCurrentIndex: () => dayOrderList.indexOf(state.selectedDayView),
    onSelectIndex: (idx, fromScrub) => {
      const targetDay = dayOrderList[idx];
      if (targetDay) setSelectedDayView(targetDay, { fromScrub });
    },
    direction: 'rtl',
    edgeInset: 4,
  });

  initDaySwipePager();

  setupBottomNavScrubbing();
  
  const islandTimerMinsList = [15, 25, 45, 60];
  setupLiquidBarScrubbing({
    barEl: document.getElementById('island-timer-pill-group'),
    indicatorId: 'island-timer-indicator',
    blobId: 'island-timer-indicator-blob',
    items: islandTimerMinsList,
    getCurrentIndex: () => islandTimerMinsList.indexOf(state.focusDurationMinutes),
    onSelectIndex: (idx, fromScrub) => {
      const targetMin = islandTimerMinsList[idx];
      if (targetMin) setFocusDuration(targetMin, { fromScrub });
    },
    direction: 'ltr',
    edgeInset: 2,
  });

  setupLiquidBarScrubbing({
    barEl: document.getElementById('focus-duration-pill-bar'),
    indicatorId: 'focus-duration-indicator',
    blobId: 'focus-duration-blob',
    items: islandTimerMinsList,
    getCurrentIndex: () => islandTimerMinsList.indexOf(state.focusDurationMinutes),
    onSelectIndex: (idx, fromScrub) => {
      const targetMin = islandTimerMinsList[idx];
      if (targetMin) setFocusDuration(targetMin, { fromScrub });
    },
    direction: 'rtl',
    edgeInset: 4,
  });

  setupLiquidBarScrubbing({
    barEl: document.getElementById('composer-day-pill-group'),
    indicatorId: 'composer-day-indicator',
    blobId: 'composer-day-indicator-blob',
    items: dayOrderList,
    getCurrentIndex: () => dayOrderList.indexOf(state.composerDay),
    onSelectIndex: (idx, fromScrub) => {
      const nextDay = dayOrderList[idx];
      if (nextDay) {
        state.composerDay = nextDay;
        updateComposerTogglesUI({ fromScrub, animateSwitches: false });
      }
    },
    direction: 'rtl',
    edgeInset: 4,
  });

  const taskViewModes = ['list', 'timeline'];
  document.querySelectorAll('.task-view-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTaskViewMode(btn.dataset.taskViewMode || 'list');
    });
  });

  setupLiquidBarScrubbing({
    barEl: document.getElementById('task-view-mode-bar'),
    indicatorId: 'task-view-mode-indicator',
    blobId: 'task-view-mode-blob',
    items: taskViewModes,
    getCurrentIndex: () => taskViewModes.indexOf(state.taskViewMode),
    onSelectIndex: (idx, fromScrub) => {
      const targetMode = taskViewModes[idx];
      if (targetMode) setTaskViewMode(targetMode, { fromScrub });
    },
    direction: 'rtl',
    edgeInset: 4,
  });

  const weeklyModesList = ['tasks', 'focus'];
  document.querySelectorAll('.weekly-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setWeeklyChartMode(btn.dataset.weeklyMode || 'tasks');
    });
  });

  setupLiquidBarScrubbing({
    barEl: document.getElementById('weekly-chart-mode-bar'),
    indicatorId: 'weekly-chart-mode-indicator',
    blobId: 'weekly-chart-mode-blob',
    items: weeklyModesList,
    getCurrentIndex: () => weeklyModesList.indexOf(state.weeklyChartMode),
    onSelectIndex: (idx, fromScrub) => {
      const targetMode = weeklyModesList[idx];
      if (targetMode) setWeeklyChartMode(targetMode, { fromScrub });
    },
    direction: 'rtl',
    edgeInset: 4,
  });

  const glassStyleModesList = ['clear', 'tinted'];
  setupLiquidBarScrubbing({
    barEl: document.getElementById('glass-style-pill-bar'),
    indicatorId: 'glass-style-indicator',
    blobId: 'glass-style-blob',
    items: glassStyleModesList,
    getCurrentIndex: () => glassStyleModesList.indexOf(state.glassStyle === 'clear' ? 'clear' : 'tinted'),
    onSelectIndex: (idx, fromScrub) => {
      const targetStyle = glassStyleModesList[idx];
      if (targetStyle) setGlassStyle(targetStyle, { fromScrub });
    },
    direction: 'rtl',
    edgeInset: 4,
  });

  const wallpaperDepthModesList = ['sharp', 'soft', 'mist'];
  setupLiquidBarScrubbing({
    barEl: document.getElementById('wallpaper-depth-pill-bar'),
    indicatorId: 'wallpaper-depth-indicator',
    blobId: 'wallpaper-depth-blob',
    items: wallpaperDepthModesList,
    getCurrentIndex: () => Math.max(0, wallpaperDepthModesList.indexOf(state.wallpaperDepth)),
    onSelectIndex: (idx, fromScrub) => {
      const targetDepth = wallpaperDepthModesList[idx];
      if (targetDepth) setWallpaperDepth(targetDepth, { fromScrub });
    },
    direction: 'rtl',
    edgeInset: 4,
  });
  WallpaperEngine.hydrateCustomFromStorage();

  setupDynamicPillScrubbing({
    barEl: document.getElementById('task-filter-pill-bar'),
    indicatorId: 'task-filter-indicator',
    blobId: 'task-filter-indicator-blob',
    btnSelector: '.filter-chip',
    dataAttr: 'filter',
    getCurrentValue: () => state.filter,
    onSelectValue: (val, fromScrub) => setTaskFilter(val, { fromScrub }),
  });

  setupDynamicPillScrubbing({
    barEl: document.getElementById('notebook-filter-pill-bar'),
    indicatorId: 'notebook-filter-indicator',
    blobId: 'notebook-filter-indicator-blob',
    btnSelector: '.notebook-filter-chip',
    dataAttr: 'noteFilter',
    getCurrentValue: () => state.notebookFilter,
    onSelectValue: (val, fromScrub) => setNotebookFilter(val, { fromScrub }),
  });

  /* ==================== ژست‌ها و تعاملات داینامیک آیلند ==================== */
  const islandEl = document.getElementById('dynamic-island');
  const islandIdleLayerEl = document.getElementById('island-idle-layer');
  if (islandEl) {
    let islandTouchStartX = 0;
    let islandTouchStartY = 0;
    let islandGestureAxis = null;
    let islandPullActive = false;
    let islandPullDx = 0;
    let islandPullDy = 0;
    let islandDetentCrossed = false;
    let islandPullRafPending = false;
    let islandSuppressClick = false;
    let islandPressReleaseTimer = null;
    let pendingIslandTransform = '';
    let pendingIdleParallaxX = 0;
    let pendingSpecularPct = 50;
    let lastAppliedSpecularPct = 50;
    let cachedIslandShellLeft = 0;
    let cachedIslandShellWidth = 0;

    ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'click'].forEach((evtName) => {
      islandEl.addEventListener(
        evtName,
        (ev) => {
          ev.stopPropagation();
        },
        { passive: true }
      );
    });

    islandIdleLayerEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state.islandMode === 'idle') {
          setIslandMode('expanded');
          playTactileSound('pop');
          setTimeout(() => {
            document.getElementById('island-toggle-timer-btn')?.focus();
          }, 60);
        }
      }
    });

    islandEl.addEventListener('animationend', () => {
      clearIslandAnimationClasses(islandEl);
    });

    const applyIslandPullFrame = () => {
      islandPullRafPending = false;
      if (!islandPullActive) return;
      islandEl.style.transform = pendingIslandTransform;
      if (state.islandMode === 'expanded' && Math.abs(pendingSpecularPct - lastAppliedSpecularPct) >= 2) {
        lastAppliedSpecularPct = pendingSpecularPct;
        islandEl.style.setProperty('--island-specular-x', `${Math.round(pendingSpecularPct)}%`);
      }
      if (islandIdleLayerEl && islandGestureAxis === 'horizontal') {
        islandIdleLayerEl.style.transform = `translate3d(calc(-50% + ${pendingIdleParallaxX.toFixed(2)}px), 0, 0)`;
      }
    };

    islandEl.addEventListener(
      'click',
      (e) => {
        if (islandPressReleaseTimer) {
          clearTimeout(islandPressReleaseTimer);
          islandPressReleaseTimer = null;
        }
        islandEl.classList.remove('is-island-pressing');

        if (islandSuppressClick) {
          e.stopImmediatePropagation();
          e.preventDefault();
          islandSuppressClick = false;
          return;
        }
        if (state.islandMode === 'idle') {
          setIslandMode('expanded');
          playTactileSound('pop');
        } else if (state.islandMode === 'toast' && !e.target.closest('#island-undo-btn')) {
          // باگ ۱۱: اجرای آپدیت صرفاً زمانی که اعلان فعلی واقعاً اعلان بروزرسانی باشد
          if (state.pendingUpdateWorker && state.activeIslandToast?.isUpdateToast) {
            startAtomicAppUpdate();
          } else {
            setIslandMode('expanded');
            playTactileSound('pop');
          }
        }
      },
      true
    );

    islandEl.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1 || islandEl.classList.contains('is-hidden-for-sheet')) return;
        const activeLayer = e.target.closest('.island-layer');
        if (!activeLayer || activeLayer.classList.contains('is-hidden')) {
          islandTouchStartY = 0;
          return;
        }
        if (
          state.islandMode === 'expanded' &&
          (e.target.closest('button') ||
            e.target.closest('[data-liquid-scrub-bar]') ||
            e.target.closest('#island-expanded-toast-banner'))
        ) {
          islandTouchStartY = 0;
          return;
        }
        if (islandPressReleaseTimer) {
          clearTimeout(islandPressReleaseTimer);
          islandPressReleaseTimer = null;
        }
        const t = e.touches[0];
        const initRect = islandEl.getBoundingClientRect();
        cachedIslandShellLeft = initRect.left;
        cachedIslandShellWidth = initRect.width;
        islandTouchStartX = t.clientX;
        islandTouchStartY = t.clientY;
        islandGestureAxis = null;
        islandPullActive = false;
        islandPullDx = 0;
        islandPullDy = 0;
        islandDetentCrossed = false;
        clearIslandAnimationClasses(islandEl);
        if (state.islandMode === 'expanded') {
          islandEl.classList.add('is-island-pressing');
        }
      },
      { passive: true }
    );

    islandEl.addEventListener(
      'touchmove',
      (e) => {
        if (!islandTouchStartY || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = t.clientX - islandTouchStartX;
        const dy = t.clientY - islandTouchStartY;

        if (!islandPullActive) {
          if (Math.abs(dy) < 6 && Math.abs(dx) < 7) return;
          if (Math.abs(dx) > Math.abs(dy) * 1.15) {
            if (state.islandMode !== 'idle') {
              islandTouchStartY = 0;
              islandEl.classList.remove('is-island-pressing');
              return;
            }
            islandGestureAxis = 'horizontal';
          } else {
            islandGestureAxis = 'vertical';
          }
          islandPullActive = true;
          islandSuppressClick = true;
          islandEl.classList.remove('is-island-pressing');
          islandEl.classList.add('is-island-pulling', 'is-island-rim-glow');
          if (islandIdleLayerEl && islandGestureAxis === 'horizontal') {
            islandIdleLayerEl.style.transition = 'none';
          }
        }

        if (e.cancelable) e.preventDefault();
        islandPullDx = dx;
        islandPullDy = dy;

        if (state.islandMode === 'expanded' && cachedIslandShellWidth > 0) {
          pendingSpecularPct = Math.max(12, Math.min(88, ((t.clientX - cachedIslandShellLeft) / cachedIslandShellWidth) * 100));
        }

        let stretchX = 1;
        let stretchY = 1;
        let shiftX = 0;
        let shiftY = 0;

        if (islandGestureAxis === 'horizontal') {
          const pullH = computeIosRubberBand(dx, 70);
          shiftX = pullH * 0.42;
          stretchX = 1 + Math.abs(pullH) * 0.0024;
          stretchY = Math.max(0.96, 1 - Math.abs(pullH) * 0.0009);
          pendingIdleParallaxX = pullH * 0.24;

          const crossed = Math.abs(dx) > 36;
          if (crossed !== islandDetentCrossed) {
            islandDetentCrossed = crossed;
            triggerHaptic(7);
            playTactileSound('scrub-tick', dx < 0 ? 1 : -1);
          }
        } else if (state.islandMode === 'idle' || state.islandMode === 'toast') {
          if (dy > 0) {
            const pull = computeIosRubberBand(dy, 72);
            stretchY = 1 + pull * 0.0095;
            stretchX = 1 + pull * 0.0024;
            shiftY = pull * 0.16;

            const crossed = dy > 38;
            if (crossed !== islandDetentCrossed) {
              islandDetentCrossed = crossed;
              triggerHaptic(7);
              playTactileSound('scrub-tick', crossed ? 1 : -1);
            }
          } else {
            const push = computeIosRubberBand(Math.abs(dy), 48);
            stretchY = Math.max(0.88, 1 - push * 0.0045);
            stretchX = 1 + push * 0.0022;
            shiftY = -push * 0.12;
            islandDetentCrossed = false;
          }
        } else if (state.islandMode === 'expanded') {
          if (dy < 0) {
            const pullUp = computeIosRubberBand(Math.abs(dy), 76);
            stretchY = Math.max(0.84, 1 - pullUp * 0.0042);
            stretchX = Math.max(0.93, 1 - pullUp * 0.0018);
            shiftY = -pullUp * 0.18;

            const crossed = dy < -34;
            if (crossed !== islandDetentCrossed) {
              islandDetentCrossed = crossed;
              triggerHaptic(7);
              playTactileSound('scrub-tick', crossed ? -1 : 1);
            }
          } else {
            const pullDown = computeIosRubberBand(dy, 64);
            stretchY = 1 + pullDown * 0.0028;
            stretchX = Math.max(0.96, 1 - pullDown * 0.0012);
            shiftY = pullDown * 0.16;
            islandDetentCrossed = false;
          }
        }

        // باگ ۱۹: حفظ --island-shift-x در حالت دوتایی تا آیلند هنگام کشیدن روی کپسول ماهواره‌ای نپرد
        const baseShiftX = state.islandMode === 'expanded' ? '0px' : 'var(--island-shift-x, 0px)';
        pendingIslandTransform = `translate3d(calc(${baseShiftX} + ${shiftX.toFixed(2)}px), ${shiftY.toFixed(2)}px, 0) scale3d(${stretchX.toFixed(4)}, ${stretchY.toFixed(4)}, 1)`;
        if (!islandPullRafPending) {
          islandPullRafPending = true;
          requestAnimationFrame(applyIslandPullFrame);
        }
      },
      { passive: false }
    );

    const finishIslandPull = () => {
      if (!islandTouchStartY) {
        islandEl.classList.remove('is-island-pressing');
        return;
      }
      islandTouchStartY = 0;

      if (!islandPullActive) {
        if (islandPressReleaseTimer) clearTimeout(islandPressReleaseTimer);
        islandPressReleaseTimer = setTimeout(() => {
          islandEl.classList.remove('is-island-pressing');
          islandPressReleaseTimer = null;
        }, 65);
        return;
      }

      const completedAxis = islandGestureAxis;
      islandEl.classList.remove('is-island-pressing');
      islandPullActive = false;
      islandPullRafPending = false;
      islandGestureAxis = null;
      islandEl.classList.remove('is-island-pulling', 'is-island-rim-glow');
      islandEl.style.transform = '';
      if (lastAppliedSpecularPct !== 50) {
        lastAppliedSpecularPct = 50;
        islandEl.style.setProperty('--island-specular-x', '50%');
      }

      if (islandIdleLayerEl) {
        islandIdleLayerEl.style.transition = '';
        islandIdleLayerEl.style.transform = '';
      }

      if (completedAxis === 'horizontal' && state.islandMode === 'idle' && Math.abs(islandPullDx) > 36) {
        const stepDir = islandPullDx < 0 ? 1 : -1;
        const switchedTask = advanceSmartFocusTask(true, stepDir);
        if (switchedTask) {
          saveState();
          renderTasks();
          updateFocusUI();
          playTactileSound('nav-step', stepDir);
          triggerHaptic(10);
        }
      } else if (completedAxis === 'vertical') {
        if ((state.islandMode === 'idle' || state.islandMode === 'toast') && islandPullDy > 38) {
          setIslandMode('expanded', { skipMorph: true });
          playTactileSound('pop');
        } else if (state.islandMode === 'expanded' && islandPullDy < -34) {
          setIslandMode('idle', { skipMorph: true });
          playTactileSound('pop');
        }
      }

      setTimeout(() => {
        islandSuppressClick = false;
      }, 120);
    };

    islandEl.addEventListener('touchend', finishIslandPull);
    islandEl.addEventListener('touchcancel', finishIslandPull);
  }

  document.addEventListener('click', (e) => {
    if (state.islandMode === 'expanded' && !e.target.closest('#dynamic-island')) {
      setIslandMode('idle');
    }
  });

  document.getElementById('island-close-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setIslandMode('idle');
    playTactileSound('pop');
  });

  document.getElementById('island-next-task-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    advanceSmartFocusTask(true);
    triggerIslandContentBlurPulse(document.getElementById('island-expanded-layer'));
    triggerIslandMorphHaptic(6);
    saveState();
    renderTasks();
    updateFocusUI();
    playTactileSound('pop');
  });

  document.getElementById('island-toggle-timer-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.focusRunning ? pauseFocusTimer() : startFocusTimer();
  });

  document.getElementById('island-reset-timer-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    resetFocusTimer();
  });

  // باگ ۴: پشتیبانی از تیک زدن سریع تسک متمرکز حتی اگر متعلق به دیروز یا فردا باشد
  document.getElementById('island-quick-complete-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const focusedTask = getFocusedTaskForDisplay();
    if (!focusedTask || focusedTask.completed) return;
    const targetDayView = focusedTask.isHabit
      ? 'today'
      : getDayViewFromKey(focusedTask._viewDayKey || focusedTask.scheduledDate || getTodayKey());
    const nextSub = Array.isArray(focusedTask.subtasks)
      ? focusedTask.subtasks.find((s) => !s.completed)
      : null;
    if (nextSub) {
      toggleSubtask(focusedTask.id, nextSub.id, false, targetDayView);
    } else {
      toggleTask(focusedTask.id, false, targetDayView);
    }
  });

  document.getElementById('island-ambient-cycle-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const modes = ['off', 'rain', 'brown', 'nature'];
    const nextMode = modes[(modes.indexOf(state.ambientMode) + 1) % modes.length];
    setAmbientMode(nextMode);
    playTactileSound('pop');
  });

  document.getElementById('island-satellite')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setIslandMode('expanded');
    playTactileSound('pop');
  });

  document.getElementById('island-undo-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    executeIslandToastAction();
  });

  document.getElementById('island-expanded-undo-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    executeIslandToastAction();
  });

  document.querySelectorAll('.focus-min-chip').forEach((chip) => {
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      setFocusDuration(Number(chip.dataset.focusMin) || 25);
      playTactileSound('pop');
    });
  });

  document.querySelectorAll('.ambient-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      setAmbientMode(chip.dataset.ambient || 'off');
      playTactileSound('pop');
    });
  });

  document.getElementById('focus-page-toggle-btn')?.addEventListener('click', () => {
    state.focusRunning ? pauseFocusTimer() : startFocusTimer();
  });
  document.getElementById('focus-page-reset-btn')?.addEventListener('click', resetFocusTimer);

  document.getElementById('focus-zen-toggle-btn')?.addEventListener('click', () => {
    setZenMode(!state.zenMode);
  });

  document.getElementById('focus-next-task-btn')?.addEventListener('click', () => {
    const switched = advanceSmartFocusTask(true);
    if (!switched) return;
    saveState();
    renderTasks();
    updateFocusUI();
    playTactileSound('pop');
    triggerHaptic(7);
  });

  document.getElementById('focus-quick-complete-btn')?.addEventListener('click', () => {
    const focusedTask = getFocusedTaskForDisplay();
    if (!focusedTask || focusedTask.completed) return;
    const targetDayView = focusedTask.isHabit
      ? 'today'
      : getDayViewFromKey(focusedTask._viewDayKey || focusedTask.scheduledDate || getTodayKey());
    const nextSub = Array.isArray(focusedTask.subtasks)
      ? focusedTask.subtasks.find((s) => !s.completed)
      : null;
    if (nextSub) {
      toggleSubtask(focusedTask.id, nextSub.id, false, targetDayView);
    } else {
      toggleTask(focusedTask.id, false, targetDayView);
    }
  });

  const ambientVolSlider = document.getElementById('focus-ambient-volume-slider');
  ambientVolSlider?.addEventListener('input', (e) => {
    setAmbientVolume(Number(e.target.value), { persist: false });
  });
  ambientVolSlider?.addEventListener('change', (e) => {
    setAmbientVolume(Number(e.target.value), { persist: true });
  });

  document.getElementById('desktop-focus-toggle-btn')?.addEventListener('click', () => {
    state.focusRunning ? pauseFocusTimer() : startFocusTimer();
  });
  document.getElementById('desktop-focus-reset-btn')?.addEventListener('click', resetFocusTimer);

  const dropzone = document.getElementById('desktop-focus-dropzone');
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-drag-target');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('is-drag-target');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-drag-target');
      const taskId = draggedTaskId || e.dataTransfer?.getData('text/plain');
      if (taskId) setFocusedTask(taskId);
    });
  }

  document.querySelectorAll('.tg-nav-btn, .rail-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tab) switchTab(btn.dataset.tab);
    });
  });

  const fabBtn = document.getElementById('fab-quick-add-btn');
  if (fabBtn) {
    const clearFabPressAnticipation = () => {
      fabBtn.classList.remove('is-fab-pressing');
      if (composerShutterController) {
        composerShutterController.releasePrewarm();
      }
    };
    fabBtn.addEventListener(
      'pointerdown',
      (e) => {
        if (window.innerWidth < 640 && (e.pointerType !== 'mouse' || e.button === 0)) {
          fabBtn.classList.add('is-fab-pressing');
          const desiredSig = getComposerDefaultSignature(null);
          if (composerFormDirty || composerFormSyncSignature !== desiredSig) {
            resetComposerFormToDefaults(null);
          }
          if (composerShutterController) {
            composerShutterController.prewarm();
          }
          triggerHaptic(5);
        }
      },
      { passive: true }
    );
    fabBtn.addEventListener('pointerup', clearFabPressAnticipation, { passive: true });
    fabBtn.addEventListener('pointercancel', clearFabPressAnticipation, { passive: true });
    fabBtn.addEventListener('pointerleave', clearFabPressAnticipation, { passive: true });
    fabBtn.addEventListener('click', () => {
      fabBtn.classList.remove('is-fab-pressing');
      if (window.innerWidth >= 640) {
        triggerFabLiquidPop(fabBtn);
      }
      openTaskComposer(null, fabBtn);
    });
  }
  const railNewBtn = document.getElementById('rail-new-task-btn');
  railNewBtn?.addEventListener('click', () => openTaskComposer(null, railNewBtn));
  const railAvatarBtn = document.getElementById('rail-avatar-btn');
  railAvatarBtn?.addEventListener('click', () => openProfileModal(railAvatarBtn));
  const headerAvatarBtn = document.getElementById('header-avatar-btn');
  headerAvatarBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const anchor = document.getElementById('home-more-trigger-btn') || headerAvatarBtn;
    closeHomeMoreMenu(true);
    openProfileModal(anchor);
  });
  document.getElementById('rail-cmd-btn')?.addEventListener('click', (e) => openCommandPalette(e.currentTarget));
  document.getElementById('rail-theme-btn')?.addEventListener('click', () => {
    toggleColorMode();
  });

  /* تعاملات منوی شناور پروفایل در هدر یک‌خطی صفحه اصلی (سوییچ زنده روز|شب و کلیدهای توکار) */
  document.getElementById('home-more-trigger-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHomeMoreMenu();
  });

  document.querySelectorAll('[data-popover-theme]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetMode = btn.dataset.popoverTheme === 'light' ? 'light' : 'dark';
      setColorMode(targetMode);
    });
  });

  document.getElementById('home-menu-appearance-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeHomeMoreMenu(true);
    switchTab('settings');
    openAppearanceSettingsSubpage(document.getElementById('tg-row-appearance'));
  });

  document.getElementById('home-menu-notebook-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const anchor = document.getElementById('home-more-trigger-btn') || e.currentTarget;
    closeHomeMoreMenu(true);
    openNotebookModal(anchor);
  });

  document.getElementById('home-menu-cmd-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const anchor = document.getElementById('home-more-trigger-btn') || e.currentTarget;
    closeHomeMoreMenu(true);
    openCommandPalette(anchor);
  });

  document.addEventListener('click', (e) => {
    if (isHomeMoreMenuOpen() && !e.target.closest('#home-more-menu-wrap')) {
      closeHomeMoreMenu(true);
    }
  });

  document.getElementById('privacy-quick-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.privacyBlur = !state.privacyBlur;
    saveState();
    renderTasks();
    renderQuickNotes();
    renderNotebookModalList();
    updateHeaderAndProgress();
    setTgSwitchState(document.getElementById('privacy-menu-switch'), Boolean(state.privacyBlur), true);
    playTactileSound('pop');
    triggerHaptic(6);
  });

  document.getElementById('sound-toggle-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.soundEnabled = !state.soundEnabled;
    saveState();
    updateHeaderAndProgress();
    setTgSwitchState(document.getElementById('sound-menu-switch'), Boolean(state.soundEnabled), true);
    if (state.soundEnabled) {
      playTactileSound('pop');
      triggerHaptic(6);
    }
  });

  const searchInput = document.getElementById('search-tasks-input');
  const clearSearchBtn = document.getElementById('clear-search-btn');
  const searchToggleBtn = document.getElementById('tasks-search-toggle-btn');
  const filterToggleBtn = document.getElementById('tasks-filter-toggle-btn');

  filterToggleBtn?.addEventListener('click', () => {
    const drawer = document.getElementById('tasks-filter-drawer-wrap');
    const isCurrentlyOpen = Boolean(drawer && !drawer.classList.contains('hidden'));
    setTasksFilterDrawerOpen(!isCurrentlyOpen);
    playTactileSound('pop');
    triggerHaptic(6);
  });

  searchToggleBtn?.addEventListener('click', () => {
    const wrap = document.getElementById('tasks-search-bar-wrap');
    const isCurrentlyOpen = Boolean(wrap && !wrap.classList.contains('hidden'));
    setTasksSearchOpen(!isCurrentlyOpen, {
      focus: !isCurrentlyOpen,
      clearOnClose: isCurrentlyOpen && !state.searchQuery.trim(),
    });
    playTactileSound('pop');
  });

  let taskSearchDebounceTimer = null;
  searchInput?.addEventListener('input', () => {
    state.searchQuery = searchInput.value;
    const hasText = state.searchQuery.trim().length > 0;
    clearSearchBtn?.classList.toggle('hidden', !hasText);
    clearSearchBtn?.classList.toggle('flex', hasText);
    searchToggleBtn?.classList.toggle('is-active', true);
    if (taskSearchDebounceTimer) {
      clearTimeout(taskSearchDebounceTimer);
      taskSearchDebounceTimer = null;
    }
    if (!hasText) {
      renderTasks();
    } else {
      taskSearchDebounceTimer = setTimeout(() => {
        taskSearchDebounceTimer = null;
        renderTasks();
      }, 110);
    }
  });

  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (taskSearchDebounceTimer) {
        clearTimeout(taskSearchDebounceTimer);
        taskSearchDebounceTimer = null;
      }
      setTasksSearchOpen(false, { clearOnClose: true });
      searchInput.blur();
    }
  });

  clearSearchBtn?.addEventListener('click', () => {
    if (taskSearchDebounceTimer) {
      clearTimeout(taskSearchDebounceTimer);
      taskSearchDebounceTimer = null;
    }
    if (searchInput) searchInput.value = '';
    state.searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    clearSearchBtn.classList.remove('flex');
    renderTasks();
    searchInput?.focus();
  });

  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const nextFilter = chip.dataset.filter || 'all';
      const filterOrder = ['all', 'active', 'completed', 'urgent', 'habit'];
      const stepDir = filterOrder.indexOf(nextFilter) - filterOrder.indexOf(state.filter);
      setTaskFilter(nextFilter);
      playTactileSound('nav-step', stepDir);
    });
  });

  const handleClearCompleted = () => {
    const activeDayKey = getDayKeyForView(state.selectedDayView);
    const removedTasks = state.tasks.filter((t) => {
      if (t.isHabit) return false;
      const taskDay = t.scheduledDate || getTodayKey();
      return taskDay === activeDayKey && t.completed;
    });
    const before = state.tasks.length;
    state.tasks = state.tasks.filter((t) => {
      if (t.isHabit) return true;
      const taskDay = t.scheduledDate || getTodayKey();
      if (taskDay === activeDayKey && t.completed) return false;
      return true;
    });
    if (state.tasks.length === before) return;

    // باگ ۶: حفظ آمار ۷ روزه با ثبت تعداد کارهای تکمیل‌شده پاک‌سازی‌شده در آن روز
    if (!state.clearedCompletedHistory || typeof state.clearedCompletedHistory !== 'object') {
      state.clearedCompletedHistory = {};
    }
    state.clearedCompletedHistory[activeDayKey] =
      (Number(state.clearedCompletedHistory[activeDayKey]) || 0) + removedTasks.length;

    removedTasks.forEach((rt) => cancelTaskReminderNotification(rt.id));

    // باگ ۱۷: بستن Inspector دسکتاپ در صورت حذف شدن تسک در حال نمایش
    if (state.inspectedTaskId && !state.tasks.some((t) => t.id === state.inspectedTaskId)) {
      closeDesktopInspector();
    }

    const next = getFocusedTaskForDisplay();
    state.focusedTaskId = next ? next.id : null;
    if (state.focusRunning) scheduleFocusEndNotification();
    saveState();
    renderTasks({ flip: true });
    updateFocusUI();
    syncDailyStreakReminderNotification(true, false);
    if (state.activeTab === 'stats') renderSecondaryTabViews();
    playTactileSound('delete');
    triggerIslandToast('🧹', 'کارهای تکمیل‌شده حذف شدند');
  };

  document.getElementById('clear-completed-btn')?.addEventListener('click', handleClearCompleted);

  /* ==================== رویدادهای پنل جزئیات دسکتاپ ==================== */
  document.getElementById('close-desktop-inspector-btn')?.addEventListener('click', closeDesktopInspector);
  document.getElementById('inspector-focus-btn')?.addEventListener('click', () => {
    if (state.inspectedTaskId) setFocusedTask(state.inspectedTaskId);
  });
  document.getElementById('inspector-delete-btn')?.addEventListener('click', () => {
    if (state.inspectedTaskId) deleteTask(state.inspectedTaskId);
  });

  document.querySelectorAll('.inspector-day-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
      if (!task || task.isHabit) return;
      const targetDayView = btn.dataset.inspectorDay || 'today';
      task.scheduledDate = getDayKeyForView(targetDayView);
      scheduleTaskReminderNotification(task);
      saveState();
      renderDesktopInspector();
      renderTasks();
      setSelectedDayView(targetDayView);
      updateFocusUI();
      playTactileSound('pop');
    });
  });

  let inspectorTextCommitTimer = null;
  let pendingInspectorFocusSync = false;
  const flushInspectorTextCommit = () => {
    if (inspectorTextCommitTimer) {
      clearTimeout(inspectorTextCommitTimer);
      inspectorTextCommitTimer = null;
    }
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    if (!task) {
      pendingInspectorFocusSync = false;
      return;
    }
    scheduleTaskReminderNotification(task);
    if (pendingInspectorFocusSync && state.focusRunning && state.focusedTaskId === task.id) {
      scheduleFocusEndNotification();
    }
    saveState();
    renderTasks();
    if (pendingInspectorFocusSync) {
      updateFocusUI();
    } else {
      updateHeaderAndProgress();
    }
    pendingInspectorFocusSync = false;
  };
  const scheduleInspectorTextCommit = (syncFocus) => {
    if (syncFocus) pendingInspectorFocusSync = true;
    if (inspectorTextCommitTimer) clearTimeout(inspectorTextCommitTimer);
    inspectorTextCommitTimer = setTimeout(flushInspectorTextCommit, 180);
  };

  const inspectorTitleInputEl = document.getElementById('inspector-title-input');
  inspectorTitleInputEl?.addEventListener('input', (e) => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    const val = e.target.value.trim();
    if (task && val) {
      task.title = val;
      scheduleInspectorTextCommit(true);
    }
  });
  inspectorTitleInputEl?.addEventListener('blur', () => {
    if (inspectorTextCommitTimer) flushInspectorTextCommit();
  });

  const inspectorDescInputEl = document.getElementById('inspector-desc-input');
  inspectorDescInputEl?.addEventListener('input', (e) => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    if (task) {
      task.description = e.target.value.trim();
      scheduleInspectorTextCommit(false);
    }
  });
  inspectorDescInputEl?.addEventListener('blur', () => {
    if (inspectorTextCommitTimer) flushInspectorTextCommit();
  });

  document.getElementById('inspector-urgent-btn')?.addEventListener('click', () => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    if (!task) return;
    task.urgent = !task.urgent;
    saveState();
    renderDesktopInspector();
    renderTasks();
    updateHeaderAndProgress();
    playTactileSound('pop');
  });

  document.getElementById('inspector-habit-btn')?.addEventListener('click', () => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    if (!task) return;
    task.isHabit = !task.isHabit;
    if (task.isHabit) {
      task.scheduledDate = getTodayKey();
      syncHabitDaySnapshot(task, getTodayKey());
    }
    scheduleTaskReminderNotification(task);
    saveState();
    renderDesktopInspector();
    renderTasks();
    updateHeaderAndProgress();
    playTactileSound('pop');
  });

  const inspectorRemInput = document.getElementById('inspector-reminder-time-input');
  inspectorRemInput?.addEventListener('change', async () => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    if (!task) return;
    task.reminderTime = normalizeReminderTime(inspectorRemInput.value);
    if (task.reminderTime) {
      const perm = getNotificationPermissionStatus();
      if (perm !== 'granted' && perm !== 'needs_apk_update') {
        await requestAppNotificationPermission();
      }
      if (!task.isHabit && (task.scheduledDate || getTodayKey()) === getTodayKey() && hasTodayTimePassed(task.reminderTime)) {
        task.scheduledDate = getOffsetDayKey(1);
        triggerIslandToast('🌅', `ساعت یادآور امروز گذشته بود؛ به فردا منتقل شد`);
      }
    }
    scheduleTaskReminderNotification(task);
    saveState();
    renderDesktopInspector();
    renderTasks();
    updateHeaderAndProgress();
    playTactileSound('pop');
  });

  document.getElementById('inspector-clear-reminder-btn')?.addEventListener('click', () => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    if (!task) return;
    task.reminderTime = '';
    if (inspectorRemInput) inspectorRemInput.value = '';
    cancelTaskReminderNotification(task.id);
    saveState();
    renderDesktopInspector();
    renderTasks();
    playTactileSound('pop');
  });

  const addInspectorSubtask = () => {
    const task = state.tasks.find((t) => t.id === state.inspectedTaskId);
    const input = document.getElementById('inspector-subtask-input');
    if (!task || !input) return;
    const clean = input.value.trim();
    if (!clean) return;
    if (!Array.isArray(task.subtasks)) task.subtasks = [];
    task.subtasks.push({
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: clean,
      completed: false,
    });
    // باگ ۵: بازگرداندن وضعیت تکمیل کار به انجام‌نشده هنگام افزودن زیرکار جدید در حالت تکمیل خودکار
    if (task.autoCompleteSubtasks !== false && task.completed) {
      task.completed = false;
      if (task.isHabit) {
        syncHabitDaySnapshot(task, getTodayKey());
      }
      scheduleTaskReminderNotification(task);
    }
    input.value = '';
    saveState();
    renderDesktopInspector();
    renderTasks();
    updateFocusUI();
    playTactileSound('pop');
  };

  document.getElementById('inspector-add-subtask-btn')?.addEventListener('click', addInspectorSubtask);
  document.getElementById('inspector-subtask-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addInspectorSubtask();
    }
  });

  /* ==================== رویدادهای دفترچه یادداشت ==================== */
  document.getElementById('quick-note-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('quick-note-input');
    if (!inp) return;
    addQuickNote(inp.value);
    inp.value = '';
  });

  const nbHeaderBtn = document.getElementById('open-notebook-header-btn');
  nbHeaderBtn?.addEventListener('click', () => openNotebookModal(nbHeaderBtn));
  const nbOpenBtn = document.getElementById('open-notebook-btn');
  nbOpenBtn?.addEventListener('click', () => openNotebookModal(nbOpenBtn));
  const nbFooterBtn = document.getElementById('view-all-notes-footer-btn');
  nbFooterBtn?.addEventListener('click', () => openNotebookModal(nbFooterBtn));
  const nbNewEntryCardBtn = document.getElementById('new-notebook-entry-card-btn');
  nbNewEntryCardBtn?.addEventListener('click', () => {
    openNoteEditorModal(null, nbNewEntryCardBtn);
  });

  document.getElementById('close-notebook-modal')?.addEventListener('click', () => closeModal('notebook-modal'));
  const nbModalNewBtn = document.getElementById('notebook-new-note-btn');
  nbModalNewBtn?.addEventListener('click', () => {
    openNoteEditorModal(null, nbModalNewBtn);
  });

  let nbSearchDebounceTimer = null;
  const nbSearchInput = document.getElementById('notebook-search-input');
  const clearNbSearchBtn = document.getElementById('clear-notebook-search-btn');
  nbSearchInput?.addEventListener('input', () => {
    state.notebookSearchQuery = nbSearchInput.value;
    const hasText = state.notebookSearchQuery.trim().length > 0;
    clearNbSearchBtn?.classList.toggle('hidden', !hasText);
    clearNbSearchBtn?.classList.toggle('flex', hasText);
    if (nbSearchDebounceTimer) {
      clearTimeout(nbSearchDebounceTimer);
      nbSearchDebounceTimer = null;
    }
    if (!hasText) {
      renderNotebookModalList();
    } else {
      nbSearchDebounceTimer = setTimeout(() => {
        nbSearchDebounceTimer = null;
        renderNotebookModalList();
      }, 110);
    }
  });

  clearNbSearchBtn?.addEventListener('click', () => {
    if (nbSearchDebounceTimer) {
      clearTimeout(nbSearchDebounceTimer);
      nbSearchDebounceTimer = null;
    }
    if (nbSearchInput) nbSearchInput.value = '';
    state.notebookSearchQuery = '';
    clearNbSearchBtn.classList.add('hidden');
    clearNbSearchBtn.classList.remove('flex');
    renderNotebookModalList();
  });

  document.querySelectorAll('.notebook-filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const nextFilter = chip.dataset.noteFilter || 'all';
      const filterOrder = ['all', 'pinned', 'idea', 'quote', 'later', 'general'];
      const stepDir = filterOrder.indexOf(nextFilter) - filterOrder.indexOf(state.notebookFilter);
      setNotebookFilter(nextFilter);
      playTactileSound('nav-step', stepDir);
    });
  });

  document.getElementById('close-note-editor-modal')?.addEventListener('click', () => closeModal('note-editor-modal'));
  document.querySelectorAll('.note-tag-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.draftNoteTag = btn.dataset.editorTag || 'general';
      updateNoteEditorControlsUI();
      playTactileSound('pop');
    });
  });

  document.getElementById('note-editor-pin-btn')?.addEventListener('click', () => {
    state.draftNotePinned = !state.draftNotePinned;
    updateNoteEditorControlsUI();
    playTactileSound('pop');
  });

  document.getElementById('note-editor-title-input')?.addEventListener('input', updateNoteEditorControlsUI);
  document.getElementById('note-editor-body-input')?.addEventListener('input', updateNoteEditorControlsUI);

  // باگ ۱۳: کپی کردن متن زنده و فعلی داخل کادرهای ویرایشگر به‌جای نسخه قدیمی ذخیره‌شده
  document.getElementById('note-editor-copy-btn')?.addEventListener('click', () => {
    const titleVal = document.getElementById('note-editor-title-input')?.value.trim() || '';
    const bodyVal = document.getElementById('note-editor-body-input')?.value.trim() || '';
    const liveText = [titleVal, bodyVal].filter(Boolean).join('\n');
    if (liveText) {
      copyRawTextToClipboard(liveText);
    } else if (state.editingNoteId) {
      copyNotebookEntryText(state.editingNoteId);
    }
  });

  // باگ ۱۳: بستن پنجره ویرایشگر پس از تبدیل یادداشت به کار برای جلوگیری از ایجاد تسک‌های تکراری
  document.getElementById('note-editor-promote-btn')?.addEventListener('click', () => {
    const titleVal = document.getElementById('note-editor-title-input')?.value.trim() || '';
    const bodyVal = document.getElementById('note-editor-body-input')?.value.trim() || '';
    if (!titleVal && !bodyVal) return;
    const lines = bodyVal.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const taskTitle = titleVal || lines[0] || bodyVal;
    const taskDesc = titleVal ? bodyVal : lines.slice(1).join(' — ');
    closeModal('note-editor-modal');
    addTask(taskTitle.slice(0, 140), { description: taskDesc.slice(0, 180), dayView: 'today' });
  });

  document.getElementById('note-editor-delete-btn')?.addEventListener('click', () => {
    const idToDel = state.editingNoteId;
    closeModal('note-editor-modal');
    if (idToDel) deleteQuickNote(idToDel);
  });

  document.getElementById('note-editor-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const titleVal = document.getElementById('note-editor-title-input')?.value.trim() || '';
    const bodyVal = document.getElementById('note-editor-body-input')?.value.trim() || '';
    if (!titleVal && !bodyVal) {
      triggerIslandToast('⚠️', 'لطفاً عنوان یا متن یادداشت را بنویس');
      return;
    }

    const now = Date.now();
    if (state.editingNoteId) {
      const existing = state.quickNotes.find((n) => n.id === state.editingNoteId);
      if (existing) {
        existing.title = titleVal;
        existing.text = bodyVal;
        existing.tag = NOTE_TAGS[state.draftNoteTag] ? state.draftNoteTag : 'general';
        existing.pinned = Boolean(state.draftNotePinned);
        existing.updatedAt = now;
      }
      saveState();
      renderQuickNotes();
      renderNotebookModalList();
      closeModal('note-editor-modal');
      playTactileSound('complete');
      triggerIslandToast('✅', 'تغییرات یادداشت ذخیره شد');
    } else {
      state.quickNotes.unshift({
        id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: titleVal,
        text: bodyVal,
        tag: NOTE_TAGS[state.draftNoteTag] ? state.draftNoteTag : 'general',
        pinned: Boolean(state.draftNotePinned),
        createdAt: now,
        updatedAt: now,
      });
      saveState();
      renderQuickNotes();
      renderNotebookModalList();
      closeModal('note-editor-modal');
      playTactileSound('complete');
      triggerIslandToast('📓', 'یادداشت جدید در دفترچه ثبت شد');
    }
  });

  document.querySelectorAll('.radar-axis-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const axis = btn.dataset.radarAxis;
      state.selectedRadarAxis = state.selectedRadarAxis === axis ? 'all' : axis;
      renderSmartRadarChart();
      playTactileSound('pop');
    });
  });

  document.getElementById('radar-reset-axis-btn')?.addEventListener('click', () => {
    state.selectedRadarAxis = 'all';
    renderSmartRadarChart();
    playTactileSound('pop');
  });

  document.getElementById('stats-heatmap-grid')?.addEventListener('click', (e) => {
    const cell = e.target.closest('.heatmap-cell[data-heatmap-day]');
    if (!cell) return;
    const dayKey = cell.dataset.heatmapDay;
    if (!dayKey) return;
    state.selectedHeatmapDayKey = dayKey;
    const days = getRecent28DaysMeta();
    const matched = days.find((d) => d.key === dayKey);
    if (matched) {
      updateHeatmapDetailBar(matched, { animate: true });
    }
    document.querySelectorAll('#stats-heatmap-grid .heatmap-cell').forEach((el) => {
      const active = el.dataset.heatmapDay === dayKey;
      el.classList.toggle('is-selected', active);
      el.classList.remove('is-just-selected');
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    triggerTransientMotionClass(cell, 'is-just-selected', 240);
    playTactileSound('pop');
    triggerHaptic(6);
  });

  document.getElementById('category-breakdown-list')?.addEventListener('click', (e) => {
    const row = e.target.closest('.stats-folder-row[data-stats-folder]');
    if (!row) return;
    const folderName = row.dataset.statsFolder;
    if (!folderName) return;
    state.folderFilter = folderName;
    state.selectedDayView = 'today';
    renderFolderFilterChips();
    switchTab('tasks');
    setSelectedDayView('today', { fromPager: true });
    renderTasks({ cascade: true });
    playTactileSound('pop');
    triggerHaptic(7);
    triggerIslandToast('📁', `فیلتر پوشه: ${folderName}`);
  });

  /* ==================== رویدادهای تنظیمات و بخش اعلان‌ها ==================== */
  document.getElementById('tg-row-notif-permission')?.addEventListener('click', async () => {
    const status = getNotificationPermissionStatus();
    if (status === 'needs_apk_update') {
      triggerIslandToast('📲', 'برای اعلان بومی، آخرین نسخه APK را نصب کن');
      return;
    }
    if (status === 'granted') {
      if (window.AndroidNative && typeof window.AndroidNative.openNotificationSettings === 'function') {
        window.AndroidNative.openNotificationSettings();
      } else {
        triggerIslandToast('✅', 'مجوز اعلان‌ها فعال است');
      }
      return;
    }
    const promptStartedAt = Date.now();
    const granted = await requestAppNotificationPermission();
    const promptElapsedMs = Date.now() - promptStartedAt;
    if (granted) {
      triggerIslandToast('🔔', 'مجوز اعلان‌ها فعال شد');
      playTactileSound('complete');
    } else if (
      promptElapsedMs < 350 &&
      window.AndroidNative &&
      typeof window.AndroidNative.openNotificationSettings === 'function'
    ) {
      window.AndroidNative.openNotificationSettings();
    }
  });

  const dailyReminderTimeInp = document.getElementById('daily-reminder-time-input');
  document.getElementById('tg-row-daily-reminder')?.addEventListener('click', async (e) => {
    if (e.target === dailyReminderTimeInp) return;
    const nextEnabled = !state.dailyReminderEnabled;
    if (nextEnabled) {
      const perm = getNotificationPermissionStatus();
      if (perm !== 'granted' && perm !== 'needs_apk_update') {
        await requestAppNotificationPermission();
      }
    }
    state.dailyReminderEnabled = nextEnabled;
    setTgSwitchState(document.getElementById('tg-switch-daily-reminder'), state.dailyReminderEnabled, true);
    saveState();
    syncDailyStreakReminderNotification(false, false);
    if (!state.dailyReminderEnabled) {
      triggerIslandToast('🔕', 'یادآور روزانه خاموش شد');
    }
    playTactileSound('pop');
  });

  dailyReminderTimeInp?.addEventListener('change', async () => {
    state.dailyReminderTime = normalizeReminderTime(dailyReminderTimeInp.value) || '21:00';
    state.dailyReminderEnabled = true;
    const perm = getNotificationPermissionStatus();
    if (perm !== 'granted' && perm !== 'needs_apk_update') {
      await requestAppNotificationPermission();
    }
    setTgSwitchState(document.getElementById('tg-switch-daily-reminder'), true, true);
    saveState();
    syncDailyStreakReminderNotification(false, false);
    playTactileSound('pop');
  });

  document.getElementById('tg-row-exact-alarm')?.addEventListener('click', () => {
    if (window.AndroidNative && typeof window.AndroidNative.openExactAlarmSettings === 'function') {
      window.AndroidNative.openExactAlarmSettings();
    } else {
      triggerIslandToast('⏰', 'زمان‌بندی آلارم دقیق فعال است');
    }
  });

  document.getElementById('tg-row-test-notif')?.addEventListener('click', async () => {
    const perm = getNotificationPermissionStatus();
    if (perm === 'needs_apk_update') {
      triggerIslandToast('📲', 'ابتدا APK جدید را بساز و نصب کن');
      return;
    }
    if (perm !== 'granted') {
      await requestAppNotificationPermission();
    }
    const userName = (state.profile && state.profile.name) || 'دوست من';
    const sent = showInstantAppNotification({
      idKey: `test_notif_${Date.now()}`,
      title: '🔔 تست موفق نوتیفیکیشن Daily Flow',
      body: `${userName}، اعلان‌های بومی و یادآورهای دقیق روی دستگاه فعال هستند.`,
      channelId: NOTIFICATION_CHANNELS.tasks,
    });
    if (sent) {
      playTactileSound('complete');
      triggerHaptic(12);
      triggerIslandToast('🔔', 'نوتیفیکیشن آزمایشی ارسال شد');
    } else {
      triggerIslandToast('⚠️', 'مجوز اعلان را از تنظیمات گوشی فعال کن');
    }
  });

  document.getElementById('tg-top-sync-btn')?.addEventListener('click', (e) => openSyncModal(e.currentTarget));
  document.getElementById('tg-row-storage')?.addEventListener('click', (e) => openSyncModal(e.currentTarget));
  document.getElementById('tg-top-export-btn')?.addEventListener('click', exportBackupJsonFile);
  document.getElementById('download-json-modal-btn')?.addEventListener('click', exportBackupJsonFile);

  document.getElementById('tg-top-mode-btn')?.addEventListener('click', toggleColorMode);
  document.getElementById('tg-switch-day-night-btn')?.addEventListener('click', toggleColorMode);

  /* تنظیم رندر گرافیکی به‌صورت نامرئی و خودکار متناسب با سخت‌افزار گوشی و «حالت سبک» انجام می‌شود */

  document.getElementById('tg-top-cleanup-btn')?.addEventListener('click', (e) => openModal('cleanup-modal', e.currentTarget));
  document.getElementById('tg-row-cleanup')?.addEventListener('click', (e) => openModal('cleanup-modal', e.currentTarget));
  document.getElementById('tg-row-app-update')?.addEventListener('click', checkForAppUpdateManually);

  const tgAvatarBtn = document.getElementById('tg-profile-avatar-btn');
  tgAvatarBtn?.addEventListener('click', () => openProfileModal(tgAvatarBtn));
  const tgRowProfileBtn = document.getElementById('tg-row-profile');
  tgRowProfileBtn?.addEventListener('click', () => openProfileModal(tgRowProfileBtn));

  document.getElementById('tg-row-appearance')?.addEventListener('click', (e) => openAppearanceSettingsSubpage(e.currentTarget));
  document.getElementById('tg-appearance-back-btn')?.addEventListener('click', () => {
    closeAppearanceSettingsSubpage();
  });

  /* پروفایل حرکتی به‌صورت یکپارچه با کلید «حالت سبک و ذخیره باتری» هماهنگ است */

  /* ==================== رویدادهای زیرصفحه شخصی‌سازی و تست زنده داینامیک آیلند ==================== */
  document.getElementById('tg-row-island')?.addEventListener('click', (e) => openIslandSettingsSubpage(e.currentTarget));
  document.getElementById('tg-island-back-btn')?.addEventListener('click', () => {
    closeIslandSettingsSubpage();
  });

  document.getElementById('tg-island-demo-btn')?.addEventListener('click', () => {
    playTactileSound('pop');
    runDynamicIslandLiveDemo();
  });

  document.querySelectorAll('.island-sep-card-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.islandSep;
      if (!['teardrop', 'pop', 'slide'].includes(mode)) return;
      setIslandSeparationMode(mode);
      playTactileSound('pop');
      runDynamicIslandLiveDemo();
    });
  });

  document.getElementById('tg-row-island-ring')?.addEventListener('click', () => {
    setIslandProgressRingEnabled(state.islandProgressRing === false);
    playTactileSound('pop');
  });

  document.getElementById('tg-row-island-blur')?.addEventListener('click', () => {
    const nextEnabled = state.islandContentBlur === false;
    setIslandContentBlurEnabled(nextEnabled);
    if (nextEnabled) {
      triggerIslandContentBlurPulse(document.getElementById('island-idle-layer'));
    }
    playTactileSound('pop');
  });

  document.getElementById('tg-row-island-haptics')?.addEventListener('click', () => {
    const nextEnabled = state.islandMorphHaptics === false;
    setIslandMorphHapticsEnabled(nextEnabled);
    if (nextEnabled) {
      triggerIslandMorphHaptic([6, 24, 9]);
    }
    playTactileSound('pop');
  });

  document.querySelectorAll('[data-alive-world-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const worldId = btn.dataset.aliveWorldBtn;
      if (!ALIVE_WORLDS[worldId]) return;
      setAliveWorld(worldId, { syncAccent: false, notify: false });
      if (hasFlowMotion()) {
        window.FlowMotion.metricPop(btn);
      }
      try {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      } catch (e) {}
      playTactileSound('pop');
      triggerHaptic(7);
    });
  });

  document.querySelectorAll('.accent-card-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (ACCENT_PALETTES[btn.dataset.accent]) {
        state.accentTheme = btn.dataset.accent;
        applyThemePreferences();
        saveState();
        if (hasFlowMotion()) {
          window.FlowMotion.metricPop(btn);
        }
        playTactileSound('pop');
        triggerHaptic(6);
      }
    });
  });

  document.querySelectorAll('[data-glass-style-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetStyle = btn.dataset.glassStyleBtn;
      if (targetStyle === 'clear' || targetStyle === 'tinted') {
        setGlassStyle(targetStyle, { fromScrub: false });
      }
    });
  });

  document.getElementById('tg-row-wallpaper-enabled')?.addEventListener('click', () => {
    setWallpaperEnabled(!state.wallpaperEnabled, { animate: true });
  });

  document.querySelectorAll('[data-wallpaper-depth-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetDepth = btn.dataset.wallpaperDepthBtn;
      if (['sharp', 'soft', 'mist'].includes(targetDepth)) {
        setWallpaperDepth(targetDepth, { fromScrub: false });
      }
    });
  });

  document.getElementById('wallpaper-custom-file-input')?.addEventListener('change', async (e) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    await WallpaperEngine.applyCustomFile(file);
    inputEl.value = '';
  });

  document.getElementById('wallpaper-reset-custom-btn')?.addEventListener('click', () => {
    WallpaperEngine.resetCustomToTheme();
  });

  document.getElementById('tg-row-reduce-transparency')?.addEventListener('click', () => {
    setReduceTransparency(!state.reduceTransparency, { animate: true });
  });

  const cardRadiusSliderEl = document.getElementById('card-radius-slider');
  cardRadiusSliderEl?.addEventListener('input', (e) => {
    const nextRadius = Math.max(12, Math.min(24, Number(e.target.value) || 16));
    state.cardRadius = nextRadius;
    document.documentElement.style.setProperty('--card-radius', `${nextRadius}px`);
    const radiusVal = document.getElementById('card-radius-val');
    if (radiusVal) radiusVal.textContent = `${toPersianDigits(nextRadius)} پیکسل`;
  });
  cardRadiusSliderEl?.addEventListener('change', () => {
    saveState();
  });

  document.getElementById('tg-row-daily-goal')?.addEventListener('click', () => {
    const goals = [3, 5, 8, 10, 12];
    state.dailyGoal = goals[(goals.indexOf(state.dailyGoal) + 1) % goals.length];
    saveState();
    updateHeaderAndProgress();
    renderSecondaryTabViews();
    animateMetricPop(document.getElementById('tg-val-daily-goal'));
    playTactileSound('pop');
    triggerHaptic(6);
  });

  document.getElementById('tg-row-focus-duration')?.addEventListener('click', () => {
    const durations = [15, 25, 45, 60];
    const nextDur = durations[(durations.indexOf(state.focusDurationMinutes) + 1) % durations.length];
    setFocusDuration(nextDur);
    animateMetricPop(document.getElementById('tg-val-focus-duration'));
    playTactileSound('pop');
    triggerHaptic(6);
  });

  document.getElementById('tg-row-default-category')?.addEventListener('click', () => {
    const folders = getAllFolders();
    const curIdx = folders.findIndex((f) => f.name === state.selectedCategory);
    state.selectedCategory = folders[(curIdx + 1) % folders.length]?.name || 'شخصی';
    saveState();
    renderSecondaryTabViews();
    animateMetricPop(document.getElementById('tg-val-default-category'));
    playTactileSound('pop');
    triggerHaptic(6);
  });

  document.getElementById('tg-row-manage-folders')?.addEventListener('click', (e) => openFoldersModal(e.currentTarget));

  document.getElementById('tg-row-autosort')?.addEventListener('click', () => {
    state.autoSortCompleted = !state.autoSortCompleted;
    setTgSwitchState(document.getElementById('tg-switch-autosort'), state.autoSortCompleted, true);
    saveState();
    renderTasks({ flip: true });
    renderSecondaryTabViews();
    playTactileSound('pop');
  });

  document.getElementById('tg-row-privacy')?.addEventListener('click', () => {
    state.privacyBlur = !state.privacyBlur;
    setTgSwitchState(document.getElementById('tg-switch-privacy'), state.privacyBlur, true);
    saveState();
    renderTasks();
    renderQuickNotes();
    renderNotebookModalList();
    updateHeaderAndProgress();
    renderSecondaryTabViews();
    playTactileSound('pop');
  });

  document.getElementById('tg-row-sound')?.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    setTgSwitchState(document.getElementById('tg-switch-sound'), state.soundEnabled, true);
    saveState();
    updateHeaderAndProgress();
    renderSecondaryTabViews();
    if (state.soundEnabled) playTactileSound('pop');
  });

  /* ==================== رویدادهای پروفایل، پشتیبان‌گیری و پاک‌سازی ==================== */
  document.getElementById('close-profile-modal')?.addEventListener('click', () => closeModal('profile-modal'));
  document.querySelectorAll('.avatar-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.draftAvatar = btn.dataset.avatar || '🧑‍💻';
      state.draftPhotoDataUrl = '';
      updateProfileModalPreview();
      playTactileSound('pop');
    });
  });

  // باگ ۹: بررسی نوع فایل تصویری، مدیریت خطای بارگذاری و ریست مقدار input برای امکان انتخاب مجدد همان فایل
  document.getElementById('avatar-photo-input')?.addEventListener('change', (e) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      inputEl.value = '';
      triggerIslandToast('⚠️', 'لطفاً یک فایل تصویری معتبر انتخاب کن');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const size = 180;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          state.draftPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          updateProfileModalPreview();
        } catch (err) {
          triggerIslandToast('⚠️', 'پردازش تصویر ناموفق بود');
        } finally {
          inputEl.value = '';
        }
      };
      img.onerror = () => {
        inputEl.value = '';
        triggerIslandToast('⚠️', 'فایل تصویر قابل خواندن نیست');
      };
      img.src = reader.result;
    };
    reader.onerror = () => {
      inputEl.value = '';
      triggerIslandToast('⚠️', 'خطا در خواندن فایل تصویر');
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('remove-avatar-photo-btn')?.addEventListener('click', () => {
    state.draftPhotoDataUrl = '';
    const photoInp = document.getElementById('avatar-photo-input');
    if (photoInp) photoInp.value = '';
    updateProfileModalPreview();
  });

  document.getElementById('profile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameVal = document.getElementById('profile-name-input')?.value.trim();
    const bioVal = document.getElementById('profile-bio-input')?.value.trim();
    state.profile.name = nameVal || 'دوست من';
    state.profile.bio = bioVal || 'تمرکز عمیق و پیشرفت روزانه';
    state.profile.avatar = state.draftAvatar || '🧑‍💻';
    state.profile.photoDataUrl = state.draftPhotoDataUrl || '';
    saveState();
    updateHeaderAndProgress();
    if (state.dailyReminderEnabled) {
      syncDailyStreakReminderNotification(true, false);
    }
    if (state.activeTab === 'settings') renderSecondaryTabViews();
    closeModal('profile-modal');
    playTactileSound('complete');
    triggerIslandToast('✨', 'پروفایل شما به‌روزرسانی شد');
  });

  document.getElementById('close-sync-modal')?.addEventListener('click', () => closeModal('sync-modal'));
  document.getElementById('copy-sync-code-btn')?.addEventListener('click', () => {
    const box = document.getElementById('sync-code-box');
    if (!box) return;
    const onCopied = () => {
      triggerIslandToast('📋', 'کد انتقال در حافظه کپی شد');
      playTactileSound('complete');
    };
    const legacyCopy = () => {
      box.focus();
      box.select();
      box.setSelectionRange(0, box.value.length);
      try {
        if (document.execCommand('copy')) {
          onCopied();
        } else {
          triggerIslandToast('⚠️', 'کد را به‌صورت دستی انتخاب و کپی کن');
        }
      } catch (e) {
        triggerIslandToast('⚠️', 'کد را به‌صورت دستی انتخاب و کپی کن');
      }
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(box.value).then(onCopied).catch(legacyCopy);
    } else {
      legacyCopy();
    }
  });

  // باگ ۸: پاک‌سازی آلارم‌های قبلی، بستن Inspector، اعتبارسنجی ورودی‌ها، کنترل تغییر روز و همگام‌سازی کامل پس از بازیابی
  const applyImportedBackupPayload = (imported) => {
    if (!imported || typeof imported !== 'object') {
      throw new Error('INVALID_BACKUP_OBJECT');
    }
    const hasKnownField =
      Array.isArray(imported.tasks) ||
      Array.isArray(imported.customFolders) ||
      Array.isArray(imported.quickNotes) ||
      (imported.profile && typeof imported.profile === 'object');
    if (!hasKnownField) {
      throw new Error('UNRECOGNIZED_BACKUP_SCHEMA');
    }

    // لغو تمام آلارم‌های تسک‌های قبلی پیش از جایگزینی
    if (Array.isArray(state.tasks)) {
      state.tasks.forEach((oldTask) => cancelTaskReminderNotification(oldTask.id));
    }
    if (state.inspectedTaskId) {
      closeDesktopInspector();
    }

    const today = getTodayKey();
    if (Array.isArray(imported.tasks)) {
      state.tasks = imported.tasks
        .filter((t) => t && typeof t === 'object' && String(t.title || '').trim())
        .map((t, idx) => {
          const isHabit = Boolean(t.isHabit);
          const rawSubs = Array.isArray(t.subtasks) ? t.subtasks : [];
          return {
            ...t,
            id: String(t.id || `task_imp_${Date.now()}_${idx}`),
            title: String(t.title).trim(),
            description: String(t.description || '').trim(),
            category: String(t.category || 'شخصی'),
            urgent: Boolean(t.urgent),
            isHabit,
            completed: Boolean(t.completed),
            autoCompleteSubtasks: t.autoCompleteSubtasks !== false,
            scheduledDate: t.scheduledDate || today,
            reminderTime: normalizeReminderTime(t.reminderTime),
            habitHistory: isHabit && t.habitHistory && typeof t.habitHistory === 'object' ? t.habitHistory : isHabit ? {} : undefined,
            subtasks: rawSubs
              .filter((s) => s && typeof s === 'object' && String(s.title || '').trim())
              .map((s, sIdx) => ({
                id: String(s.id || `sub_imp_${Date.now()}_${idx}_${sIdx}`),
                title: String(s.title).trim(),
                completed: Boolean(s.completed),
              })),
            createdAt: Number(t.createdAt) || Date.now(),
          };
        });
    }
    if (Array.isArray(imported.customFolders)) {
      state.customFolders = imported.customFolders
        .filter((f) => f && typeof f === 'object' && String(f.name || '').trim())
        .map((f) => ({
          name: String(f.name).trim().slice(0, 24),
          emoji: String(f.emoji || '📁'),
          builtIn: false,
        }));
    }
    if (Array.isArray(imported.quickNotes)) {
      state.quickNotes = imported.quickNotes
        .map((n, idx) => normalizeNoteEntry(n, idx))
        .filter(Boolean);
    }
    if (imported.focusHistory && typeof imported.focusHistory === 'object') {
      state.focusHistory = imported.focusHistory;
    }
    if (typeof imported.focusDurationMinutes === 'number' && [15, 25, 45, 60].includes(imported.focusDurationMinutes)) {
      if (!state.focusRunning) {
        state.focusDurationMinutes = imported.focusDurationMinutes;
        state.focusSeconds = imported.focusDurationMinutes * 60;
        state.focusRemainingMs = imported.focusDurationMinutes * 60 * 1000;
        state.focusLastRenderedSecond = state.focusSeconds;
      }
    }
    if (imported.taskViewMode === 'list' || imported.taskViewMode === 'timeline') {
      state.taskViewMode = imported.taskViewMode;
    }
    if (imported.weeklyChartMode === 'tasks' || imported.weeklyChartMode === 'focus') {
      state.weeklyChartMode = imported.weeklyChartMode;
    }
    if (typeof imported.ambientVolume === 'number' && Number.isFinite(imported.ambientVolume)) {
      state.ambientVolume = Math.max(10, Math.min(100, Math.round(imported.ambientVolume)));
    }
    if (typeof imported.selectedCategory === 'string') state.selectedCategory = imported.selectedCategory;
    if (typeof imported.dailyGoal === 'number' && Number.isFinite(imported.dailyGoal)) {
      state.dailyGoal = Math.max(1, Math.min(50, Math.round(imported.dailyGoal)));
    }
    if (typeof imported.dailyReminderEnabled === 'boolean') {
      state.dailyReminderEnabled = imported.dailyReminderEnabled;
    }
    if (typeof imported.dailyReminderTime === 'string') {
      state.dailyReminderTime = normalizeReminderTime(imported.dailyReminderTime) || '21:00';
    }
    if (ACCENT_PALETTES[imported.accentTheme]) state.accentTheme = imported.accentTheme;
    if (imported.colorMode === 'light' || imported.colorMode === 'dark') state.colorMode = imported.colorMode;
    const impLastDark = normalizeAliveWorldId(imported.lastDarkWorld);
    if (impLastDark && !ALIVE_WORLDS[impLastDark].isLight) {
      state.lastDarkWorld = impLastDark;
    }
    const impWorld = normalizeAliveWorldId(imported.aliveWorld);
    if (impWorld) {
      state.aliveWorld = impWorld;
      state.colorMode = ALIVE_WORLDS[impWorld].isLight ? 'light' : 'dark';
      if (!ALIVE_WORLDS[impWorld].isLight) {
        state.lastDarkWorld = impWorld;
      }
    } else if (imported.colorMode === 'light' || imported.colorMode === 'dark') {
      state.aliveWorld = imported.colorMode === 'light' ? 'porcelain' : (state.lastDarkWorld || 'misty');
    }
    if (imported.glassStyle === 'clear' || imported.glassStyle === 'tinted') {
      state.glassStyle = imported.glassStyle;
    }
    if (typeof imported.reduceTransparency === 'boolean') {
      state.reduceTransparency = imported.reduceTransparency;
    }
    if (typeof imported.wallpaperEnabled === 'boolean') {
      state.wallpaperEnabled = imported.wallpaperEnabled;
    }
    if (['sharp', 'soft', 'mist'].includes(imported.wallpaperDepth)) {
      state.wallpaperDepth = imported.wallpaperDepth;
    }
    if (typeof imported.cardRadius === 'number' && Number.isFinite(imported.cardRadius)) {
      state.cardRadius = Math.max(12, Math.min(24, Math.round(imported.cardRadius)));
    }
    if (['hyper', 'balanced', 'calm'].includes(imported.motionProfile)) {
      state.motionProfile = imported.motionProfile;
    }
    if (['teardrop', 'pop', 'slide'].includes(imported.islandSeparation)) {
      state.islandSeparation = imported.islandSeparation;
    }
    if (typeof imported.islandProgressRing === 'boolean') state.islandProgressRing = imported.islandProgressRing;
    if (typeof imported.islandContentBlur === 'boolean') state.islandContentBlur = imported.islandContentBlur;
    if (typeof imported.islandMorphHaptics === 'boolean') state.islandMorphHaptics = imported.islandMorphHaptics;
    if (typeof imported.autoSortCompleted === 'boolean') state.autoSortCompleted = imported.autoSortCompleted;
    if (typeof imported.privacyBlur === 'boolean') state.privacyBlur = imported.privacyBlur;
    if (typeof imported.soundEnabled === 'boolean') state.soundEnabled = imported.soundEnabled;
    if (imported.dailyHistory && typeof imported.dailyHistory === 'object') state.dailyHistory = imported.dailyHistory;
    if (imported.clearedCompletedHistory && typeof imported.clearedCompletedHistory === 'object') {
      state.clearedCompletedHistory = imported.clearedCompletedHistory;
    } else {
      state.clearedCompletedHistory = {};
    }
    if (typeof imported.lastHabitResetDay === 'string') state.lastHabitResetDay = imported.lastHabitResetDay;
    if (imported.profile && typeof imported.profile === 'object') {
      state.profile = { ...state.profile, ...imported.profile };
    }
    if (imported.streak && typeof imported.streak === 'object') {
      state.streak = { ...state.streak, ...imported.streak };
    }

    const availableFolders = getAllFolders().map((f) => f.name);
    if (state.folderFilter !== 'all' && !availableFolders.includes(state.folderFilter)) {
      state.folderFilter = 'all';
    }
    if (!availableFolders.includes(state.selectedCategory)) {
      state.selectedCategory = 'شخصی';
    }

    const rolledOver = checkAndHandleMidnightRollover();
    if (!rolledOver) {
      const next = getSmartFocusCandidate();
      state.focusedTaskId = next ? next.id : null;
      if (state.focusRunning) scheduleFocusEndNotification();
      saveState();
      syncAllTaskReminderNotifications();
      syncDailyStreakReminderNotification(true, false);
    }

    applyThemePreferences();
    applyMotionProfilePreferences();
    syncTaskViewModeUI({ fromScrub: true });
    syncFocusAmbientPanelUI();
    applyDynamicIslandPreferences();
    renderFolderFilterChips();
    renderTasks({ cascade: true });
    renderQuickNotes();
    renderNotebookModalList();
    updateFocusUI();
    if (state.activeTab === 'stats' || state.activeTab === 'settings') renderSecondaryTabViews();
    closeModal('sync-modal');
    playTactileSound('complete');
    triggerIslandToast('✅', 'داده‌ها با موفقیت بازیابی شدند');
  };

  document.getElementById('import-json-file-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = decodeSyncCode(reader.result);
        applyImportedBackupPayload(parsed);
      } catch (err) {
        triggerIslandToast('⚠️', 'فایل پشتیبان JSON نامعتبر است');
      } finally {
        e.target.value = '';
      }
    };
    reader.onerror = () => {
      e.target.value = '';
      triggerIslandToast('⚠️', 'خطا در خواندن فایل پشتیبان');
    };
    reader.readAsText(file, 'UTF-8');
  });

  document.getElementById('paste-import-code-btn')?.addEventListener('click', async () => {
    const input = document.getElementById('import-code-input');
    if (!input) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const clipText = await navigator.clipboard.readText();
        if (clipText && clipText.trim()) {
          input.value = clipText.trim();
          playTactileSound('pop');
          return;
        }
      }
    } catch (e) {}
    input.focus();
    triggerIslandToast('📋', 'متن را در کادر بالا Paste کن');
  });

  document.getElementById('apply-import-code-btn')?.addEventListener('click', () => {
    const input = document.getElementById('import-code-input');
    if (!input || !input.value.trim()) return;
    try {
      const imported = decodeSyncCode(input.value);
      applyImportedBackupPayload(imported);
    } catch (e) {
      triggerIslandToast('⚠️', 'کد انتقال یا متن JSON نامعتبر است');
    }
  });

  document.getElementById('close-cleanup-modal')?.addEventListener('click', () => closeModal('cleanup-modal'));
  document.getElementById('cleanup-completed-action')?.addEventListener('click', () => {
    handleClearCompleted();
    closeModal('cleanup-modal');
  });
  document.getElementById('cleanup-reset-sample-action')?.addEventListener('click', () => {
    state.tasks.forEach((t) => cancelTaskReminderNotification(t.id));
    if (state.inspectedTaskId) {
      closeDesktopInspector();
    }
    state.tasks = getDefaultSampleTasks();
    state.focusedTaskId = state.tasks[0]?.id || null;
    if (state.focusRunning) scheduleFocusEndNotification();
    saveState();
    renderTasks({ cascade: true });
    setSelectedDayView('today');
    updateFocusUI();
    syncDailyStreakReminderNotification(true, false);
    if (state.activeTab === 'stats' || state.activeTab === 'settings') renderSecondaryTabViews();
    closeModal('cleanup-modal');
    playTactileSound('pop');
    triggerIslandToast('🔄', 'تسک‌های نمونه بازیابی شدند');
  });

  /* ==================== رویدادهای ویرایش کار و ساعت یادآور ==================== */
  document.getElementById('close-task-edit-modal')?.addEventListener('click', () => closeModal('task-edit-modal'));
  document.querySelectorAll('.edit-day-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.draftEditDay = btn.dataset.editDay || 'today';
      renderTaskEditModalControls();
      playTactileSound('pop');
    });
  });
  document.getElementById('edit-task-urgent-btn')?.addEventListener('click', () => {
    state.draftEditUrgent = !state.draftEditUrgent;
    renderTaskEditModalControls();
    playTactileSound('pop');
  });
  document.getElementById('edit-task-habit-btn')?.addEventListener('click', () => {
    state.draftEditHabit = !state.draftEditHabit;
    renderTaskEditModalControls();
    playTactileSound('pop');
  });

  const editReminderInput = document.getElementById('edit-task-reminder-time-input');
  editReminderInput?.addEventListener('change', async () => {
    state.draftEditReminderTime = normalizeReminderTime(editReminderInput.value);
    if (state.draftEditReminderTime) {
      const perm = getNotificationPermissionStatus();
      if (perm !== 'granted' && perm !== 'needs_apk_update') {
        await requestAppNotificationPermission();
      }
    }
    renderTaskEditModalControls();
    playTactileSound('pop');
  });
  editReminderInput?.addEventListener('input', () => {
    state.draftEditReminderTime = normalizeReminderTime(editReminderInput.value);
    renderTaskEditModalControls();
  });
  document.getElementById('edit-task-clear-reminder-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.draftEditReminderTime = '';
    if (editReminderInput) editReminderInput.value = '';
    renderTaskEditModalControls();
    playTactileSound('pop');
  });

  document.getElementById('add-subtask-btn')?.addEventListener('click', addSubtaskFromEditModal);
  document.getElementById('new-subtask-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSubtaskFromEditModal();
    }
  });
  document.getElementById('delete-editing-task-btn')?.addEventListener('click', () => {
    const idToDel = state.editingTaskId;
    closeModal('task-edit-modal');
    if (idToDel) deleteTask(idToDel);
  });
  document.getElementById('task-edit-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const task = state.tasks.find((t) => t.id === state.editingTaskId);
    if (!task) return;
    const wasHabit = Boolean(task.isHabit);
    const origReminderTime = normalizeReminderTime(task.reminderTime);
    const origDayView = getDayViewFromKey(task.scheduledDate || getTodayKey());

    const newTitle = document.getElementById('edit-task-title-input')?.value.trim();
    const newDesc = document.getElementById('edit-task-desc-input')?.value.trim();
    const remFromDom = normalizeReminderTime(document.getElementById('edit-task-reminder-time-input')?.value);
    if (newTitle) task.title = newTitle;
    task.description = newDesc || '';
    task.category = state.draftEditCategory || 'شخصی';
    task.urgent = state.draftEditUrgent;
    task.isHabit = state.draftEditHabit;

    let finalRem = remFromDom || state.draftEditReminderTime || '';
    let nextView = state.draftEditDay || 'today';
    let shiftedToTomorrow = false;

    if (task.isHabit) {
      task.scheduledDate = getTodayKey();
      nextView = state.selectedDayView;
      syncHabitDaySnapshot(task, getTodayKey());
    } else {
      const keepingExistingTodayReminder =
        !wasHabit && origDayView === 'today' && nextView === 'today' && finalRem === origReminderTime;
      if (finalRem && nextView === 'yesterday') {
        finalRem = '';
      } else if (finalRem && nextView === 'today' && hasTodayTimePassed(finalRem) && !keepingExistingTodayReminder) {
        nextView = 'tomorrow';
        shiftedToTomorrow = true;
      }
      task.scheduledDate = getDayKeyForView(nextView);
    }

    task.reminderTime = finalRem;
    scheduleTaskReminderNotification(task);
    if (state.focusRunning && state.focusedTaskId === task.id) {
      scheduleFocusEndNotification();
    }
    saveState();
    renderTasks({ flip: true });
    if (state.selectedDayView !== nextView) {
      setSelectedDayView(nextView);
    } else {
      updateHeaderAndProgress();
    }
    updateFocusUI();
    if (state.activeTab === 'stats') renderSecondaryTabViews();
    closeModal('task-edit-modal');
    playTactileSound('complete');
    if (shiftedToTomorrow) {
      triggerIslandToast('🌅', `یادآور برای فردا ساعت ${toPersianDigits(finalRem)} تنظیم شد`);
    } else {
      triggerIslandToast('✅', 'تغییرات کار ذخیره شد');
    }
  });

  document.getElementById('close-folders-modal')?.addEventListener('click', () => closeModal('folders-modal'));
  document.querySelectorAll('.folder-emoji-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.draftFolderEmoji = chip.dataset.folderEmoji || '🎓';
      renderCustomFoldersManageList();
      playTactileSound('pop');
    });
  });
  document.getElementById('custom-folder-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('custom-folder-name-input');
    const name = inp?.value.trim();
    if (!name) return;
    const exists = getAllFolders().some((f) => f.name === name);
    if (exists) {
      triggerIslandToast('⚠️', 'پوشه‌ای با این نام وجود دارد');
      return;
    }
    state.customFolders.push({ name, emoji: state.draftFolderEmoji || '📁', builtIn: false });
    if (inp) inp.value = '';
    saveState();
    renderFolderFilterChips();
    renderCustomFoldersManageList();
    if (state.activeTab === 'settings') renderSecondaryTabViews();
    playTactileSound('complete');
    triggerIslandToast('📁', `پوشه «${name}» ساخته شد`);
  });

  /* ==================== رویدادهای شیت ایجاد کار جدید و یادآور ساعت‌دار ==================== */
  document.getElementById('composer-title-input')?.addEventListener('input', updateComposerSmartBadges);
  document.getElementById('composer-desc-input')?.addEventListener('input', updateComposerSmartBadges);

  document.querySelectorAll('.composer-day-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const nextDay = chip.dataset.composerDay || 'today';
      const oldIdx = dayOrderList.indexOf(state.composerDay);
      const newIdx = dayOrderList.indexOf(nextDay);
      state.composerDay = nextDay;
      updateComposerTogglesUI({ animateSwitches: false });
      if (oldIdx !== newIdx) {
        triggerBlobStretch(document.getElementById('composer-day-indicator-blob'), Math.abs(newIdx - oldIdx));
        playTactileSound('nav-step', newIdx - oldIdx);
      } else {
        playTactileSound('pop');
      }
    });
  });

  document.getElementById('composer-add-option-btn')?.addEventListener('click', () => {
    if (state.composerSubtasks.length >= 12) return;
    state.composerSubtasks.push('');
    renderComposerSubtasks();
    playTactileSound('pop');
    setTimeout(() => {
      const inputs = document.querySelectorAll('[data-composer-sub-idx]');
      inputs[inputs.length - 1]?.focus();
    }, 40);
  });

  document.getElementById('composer-row-category')?.addEventListener('click', () => {
    const folders = getAllFolders();
    const idx = folders.findIndex((f) => f.name === state.composerCategory);
    state.composerCategory = folders[(idx + 1) % folders.length]?.name || 'شخصی';
    updateComposerTogglesUI({ animateSwitches: false });
    updateComposerSmartBadges();
    playTactileSound('pop');
  });

  document.getElementById('composer-row-autocomplete')?.addEventListener('click', () => {
    state.composerAutoComplete = !state.composerAutoComplete;
    updateComposerTogglesUI({ animateSwitches: true });
    playTactileSound('pop');
  });

  document.getElementById('composer-row-urgent')?.addEventListener('click', () => {
    state.composerUrgent = !state.composerUrgent;
    updateComposerTogglesUI({ animateSwitches: true });
    updateComposerSmartBadges();
    playTactileSound('pop');
  });

  document.getElementById('composer-row-habit')?.addEventListener('click', () => {
    state.composerHabit = !state.composerHabit;
    updateComposerTogglesUI({ animateSwitches: true });
    updateComposerSmartBadges();
    playTactileSound('pop');
  });

  const composerReminderInp = document.getElementById('composer-reminder-time-input');
  document.getElementById('composer-row-reminder')?.addEventListener('click', (e) => {
    if (e.target === composerReminderInp || e.target.closest('#composer-clear-reminder-btn')) return;
    if (composerReminderInp) {
      try {
        if (typeof composerReminderInp.showPicker === 'function') {
          composerReminderInp.showPicker();
        } else {
          composerReminderInp.focus();
          composerReminderInp.click();
        }
      } catch (err) {
        composerReminderInp.focus();
      }
    }
  });

  composerReminderInp?.addEventListener('change', async () => {
    state.composerReminderTime = normalizeReminderTime(composerReminderInp.value);
    if (state.composerReminderTime) {
      const perm = getNotificationPermissionStatus();
      if (perm !== 'granted' && perm !== 'needs_apk_update') {
        await requestAppNotificationPermission();
      }
    }
    updateComposerTogglesUI({ animateSwitches: false });
    playTactileSound('pop');
  });

  composerReminderInp?.addEventListener('input', () => {
    state.composerReminderTime = normalizeReminderTime(composerReminderInp.value);
    updateComposerTogglesUI({ animateSwitches: false });
  });

  document.getElementById('composer-clear-reminder-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.composerReminderTime = '';
    if (composerReminderInp) composerReminderInp.value = '';
    updateComposerTogglesUI({ animateSwitches: false });
    playTactileSound('pop');
  });

  // باگ ۱۶: جلوگیری از ثبت تکراری کار هنگام کلیک‌های سریع حین بسته شدن شیت
  const submitComposerForm = () => {
    if (isSubmittingComposer) return;
    const modalEl = document.getElementById('task-composer-modal');
    if (modalEl && (modalEl.classList.contains('hidden') || modalEl.classList.contains('is-closing'))) {
      return;
    }
    const title = document.getElementById('composer-title-input')?.value.trim();
    if (!title) return;
    isSubmittingComposer = true;
    const description = document.getElementById('composer-desc-input')?.value.trim() || '';
    const cleanSubs = state.composerSubtasks.map((s) => s.trim()).filter(Boolean);
    const reminderTime =
      normalizeReminderTime(document.getElementById('composer-reminder-time-input')?.value) ||
      state.composerReminderTime;
    const taskOptions = {
      description,
      dayView: state.composerDay,
      category: state.composerCategory,
      urgent: state.composerUrgent,
      isHabit: state.composerHabit,
      reminderTime,
      autoCompleteSubtasks: state.composerAutoComplete,
      subtasks: cleanSubs,
    };

    closeModal('task-composer-modal');
    requestAnimationFrame(() => {
      addTask(title, taskOptions);
    });
  };

  document.getElementById('task-composer-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitComposerForm();
  });

  const cmdInput = document.getElementById('command-palette-input');
  cmdInput?.addEventListener('input', () => {
    cmdSelectedIndex = 0;
    renderCommandPaletteList(cmdInput.value);
  });

  cmdInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentCmdItems.length > 0) {
        cmdSelectedIndex = (cmdSelectedIndex + 1) % currentCmdItems.length;
        renderCommandPaletteList(cmdInput.value);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentCmdItems.length > 0) {
        cmdSelectedIndex = (cmdSelectedIndex - 1 + currentCmdItems.length) % currentCmdItems.length;
        renderCommandPaletteList(cmdInput.value);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = currentCmdItems[cmdSelectedIndex];
      if (item) item.action();
    }
  });

  ALL_MODAL_IDS.forEach((modalId) => {
    const el = document.getElementById(modalId);
    el?.addEventListener('click', (e) => {
      if (e.target === el) closeModal(modalId);
    });
  });

  setupSheetSwipeToClose('task-edit-modal');
  setupSheetSwipeToClose('notebook-modal');
  setupSheetSwipeToClose('note-editor-modal');

  document.addEventListener('keydown', (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
      return;
    }

    if (e.key === 'Escape') {
      if (state.isApplyingUpdate) return;
      if (isHomeMoreMenuOpen()) {
        closeHomeMoreMenu(false);
        return;
      }
      if (state.islandMode === 'expanded') {
        setIslandMode('idle');
      }
      if (!document.getElementById('note-editor-modal')?.classList.contains('hidden')) {
        closeModal('note-editor-modal');
        return;
      }
      if (isAnyModalOpen()) {
        ALL_MODAL_IDS.forEach((id) => {
          if (id !== 'note-editor-modal') closeModal(id);
        });
        return;
      }
      if (state.zenMode) {
        setZenMode(false);
      }
      return;
    }

    // باگ ۱۴: جلوگیری از تداخل میانبر N / د با کلیدهای ترکیبی (Ctrl/Meta/Alt) یا هنگام باز بودن مودال‌های دیگر
    if (
      !isTyping &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !isAnyModalOpen() &&
      !state.isApplyingUpdate &&
      (e.key.toLowerCase() === 'n' || e.key === 'د')
    ) {
      e.preventDefault();
      openTaskComposer();
    }
  });

  hasInitializedApp = true;

  /* پیش‌گرم‌سازی آرام تب‌های آمار و تنظیمات در زمان بیکاری (تحت content-visibility: hidden) تا حتی اولین تپ هم زیر ۳ms باز شود */
  const prewarmSecondaryTabs = () => {
    if (dirtyTabViews.has('settings')) renderSettingsTabView();
    if (dirtyTabViews.has('stats')) renderStatsTabView();
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(prewarmSecondaryTabs, { timeout: 900 });
  } else {
    setTimeout(prewarmSecondaryTabs, 450);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
