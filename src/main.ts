
import "./styles.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";

declare global {
  interface Window {
    __PET_INITIAL_INDEX__?: number;
    __PET_HAS_CUSTOM_IMAGE__?: boolean;
  }
}

const appWindow = getCurrentWindow();
const isMacOS = /Mac/i.test(navigator.platform || navigator.userAgent);
const isWindows = /Win/i.test(navigator.platform || navigator.userAgent);
const pet = document.querySelector<HTMLDivElement>("#pet");
const petImage = document.querySelector<HTMLImageElement>(".pet-image");
const addPanel = document.querySelector<HTMLElement>("#add-panel");
const petThumbnails = document.querySelector<HTMLDivElement>("#pet-thumbnails");
const petCategoryTabs = document.querySelector<HTMLDivElement>("#pet-categories");
const petSubcategoryTabs = document.querySelector<HTMLDivElement>("#pet-subcategories");
const petCountLabel = document.querySelector<HTMLSpanElement>("#pet-count-label");
const petCountInput = document.querySelector<HTMLInputElement>("#pet-count");
const addPetsButton = document.querySelector<HTMLButtonElement>("#add-pets");
const closeAddPanelButton = document.querySelector<HTMLButtonElement>("#close-add-panel");
const closeMenuButton = document.querySelector<HTMLButtonElement>("#close-menu");
const quitAppButton = document.querySelector<HTMLButtonElement>("#quit-app");
const scalePetButton = document.querySelector<HTMLButtonElement>("#scale-pet");
const scaleController = document.querySelector<HTMLElement>("#scale-controller");
const scaleMinusButton = document.querySelector<HTMLButtonElement>("#scale-minus");
const scalePlusButton = document.querySelector<HTMLButtonElement>("#scale-plus");
const scalePercentLabel = document.querySelector<HTMLSpanElement>("#scale-percent");
const scaleSlider = document.querySelector<HTMLInputElement>("#scale-slider");
const scaleResetButton = document.querySelector<HTMLButtonElement>("#scale-reset");
const closePetButton = document.querySelector<HTMLButtonElement>("#close-pet");
const sleepPetButton = document.querySelector<HTMLButtonElement>("#sleep-pet");
const growthProfileButton = document.querySelector<HTMLButtonElement>("#growth-profile-button");
const emojiSettingsButton = document.querySelector<HTMLButtonElement>("#emoji-settings-button");
const deletePetButton = document.querySelector<HTMLButtonElement>("#delete-pet-button");
const petList = document.querySelector<HTMLDivElement>("#pet-list");
const petListCount = document.querySelector<HTMLSpanElement>("#pet-list-count");
const petListFilterButtons = document.querySelectorAll<HTMLButtonElement>(".pet-list-filter");
const petContextMenu = document.querySelector<HTMLElement>("#pet-context-menu");
const growthPanel = document.querySelector<HTMLElement>("#growth-panel");
const closeGrowthPanelButton = document.querySelector<HTMLButtonElement>("#close-growth-panel");
const growthAgeLabel = document.querySelector<HTMLSpanElement>("#growth-age");
const growthStageLabel = document.querySelector<HTMLSpanElement>("#growth-stage");
const growthLevelLabel = document.querySelector<HTMLSpanElement>("#growth-level");
const growthProgressFill = document.querySelector<HTMLDivElement>("#growth-progress-fill");
const growthCompanionshipLabel = document.querySelector<HTMLSpanElement>("#growth-companionship");
const growthRecordsList = document.querySelector<HTMLUListElement>("#growth-records");
const growthNameInput = document.querySelector<HTMLInputElement>("#growth-name");
const growthCompanionTimeLabel = document.querySelector<HTMLSpanElement>("#growth-companion-time");
const growthDailyStateLabel = document.querySelector<HTMLSpanElement>("#growth-daily-state");
const growthMilestonesContainer = document.querySelector<HTMLDivElement>("#growth-milestones");
const toast = document.querySelector<HTMLDivElement>("#toast");
const petEffects = document.querySelector<HTMLDivElement>("#pet-effects");
const updateModal = document.querySelector<HTMLElement>("#update-modal");
const updateCard = document.querySelector<HTMLElement>("#update-card");
const updateVersionLabel = document.querySelector<HTMLParagraphElement>("#update-version");
const updateNotesLabel = document.querySelector<HTMLParagraphElement>("#update-notes");
const updateProgress = document.querySelector<HTMLDivElement>("#update-progress");
const updateProgressFill = document.querySelector<HTMLDivElement>("#update-progress-fill");
const updateStatusLabel = document.querySelector<HTMLParagraphElement>("#update-status");
const updateLaterButton = document.querySelector<HTMLButtonElement>("#update-later");
const updateNowButton = document.querySelector<HTMLButtonElement>("#update-now");
const deleteModal = document.querySelector<HTMLElement>("#delete-modal");
const deleteCard = document.querySelector<HTMLElement>("#delete-card");
const deleteCancelButton = document.querySelector<HTMLButtonElement>("#delete-cancel");
const deleteConfirmButton = document.querySelector<HTMLButtonElement>("#delete-confirm");

const petEffectGlyphs = [
  { glyph: "❤", color: "#ff2f6d" },
  { glyph: "★", color: "#ffb000" },
  { glyph: "✿", color: "#ff4f9a" },
  { glyph: "♪", color: "#7c4dff" },
  { glyph: "✦", color: "#ffd000" },
  { glyph: "🌸", color: "#ff6fa5" },
  { glyph: "○", color: "#78c7f0" },
];

const defaultPetEmojis = ["🥺", "🤔", "😳", "😴", "😂", "🥰"];
const emojiSettingsStorageKey = "tinytama.emojiSettings";
const petRegistryStorageKey = "tinytama.pets.v1";
const petBackupTimestampKey = "tinytama.lastBackupAt";
const petBackupIntervalMs = 5 * 60 * 1000;
const confettiColors = [
  "#ff6f91",
  "#ffb703",
  "#8ac926",
  "#6a7cff",
  "#c77dff",
  "#ff8e5b",
];
const growthClickCooldownMs = 1500;
const growthLevelTitles = [
  "初次相遇",
  "慢慢熟悉",
  "成为朋友",
  "亲密伙伴",
  "最好的朋友",
];
const growthLevelThresholds = [0, 5, 20, 45, 80];
const growthMilestones = [
  { key: "time-10m", label: "陪伴 10 分钟", achieved: (data: GrowthData) => data.companionSeconds >= 600 },
  { key: "time-1h", label: "陪伴 1 小时", achieved: (data: GrowthData) => data.companionSeconds >= 3600 },
  { key: "time-1d", label: "陪伴 1 天", achieved: (data: GrowthData) => data.companionSeconds >= 86400 },
  { key: "clicks-10", label: "互动 10 次", achieved: (data: GrowthData) => data.companionship >= 10 },
  { key: "clicks-50", label: "互动 50 次", achieved: (data: GrowthData) => data.companionship >= 50 },
];

function defaultEmojiItems(): EmojiSettingsItem[] {
  return defaultPetEmojis.map((emoji) => ({ emoji, enabled: true }));
}

function loadEmojiSettings(): EmojiSettings {
  try {
    const raw = window.localStorage.getItem(emojiSettingsStorageKey);
    if (!raw) {
      return { effectsEnabled: true, items: defaultEmojiItems() };
    }

    const parsed = JSON.parse(raw) as Partial<EmojiSettings>;
    const items = Array.isArray(parsed.items)
        ? parsed.items
            .filter(
                (item) =>
                    typeof item?.emoji === "string" && item.emoji.trim().length > 0
            )
            .map((item) => ({
              emoji: item.emoji,
              enabled: item.enabled !== false,
            }))
        : defaultEmojiItems();

    return {
      effectsEnabled: parsed.effectsEnabled !== false,
      items,
    };
  } catch {
    return { effectsEnabled: true, items: defaultEmojiItems() };
  }
}
const clickEffectChance = 0.4;
const idleIntervalPadding = 2000;

interface ClickEffectTheme {
  id: string;
  glyphs?: string[];
  color: string;
  countMin: number;
  countMax: number;
  sizeMin: number;
  sizeMax: number;
  drift: "up" | "down" | "radial";
  particles?: "ribbon";
  confetti?: boolean;
}

const clickEffectThemes: ClickEffectTheme[] = [
  {
    id: "hearts",
    glyphs: ["❤", "💖", "💗"],
    color: "#ff2f6d",
    countMin: 2,
    countMax: 3,
    sizeMin: 22,
    sizeMax: 30,
    drift: "radial",
  },
  {
    id: "stars",
    glyphs: ["★", "✦"],
    color: "#ffb000",
    countMin: 2,
    countMax: 3,
    sizeMin: 20,
    sizeMax: 28,
    drift: "radial",
  },
  {
    id: "notes",
    glyphs: ["♪", "♫", "🎵"],
    color: "#7c4dff",
    countMin: 2,
    countMax: 3,
    sizeMin: 20,
    sizeMax: 28,
    drift: "up",
  },
  {
    id: "petals",
    glyphs: ["🌸", "🌺", "✿"],
    color: "#ff6fa5",
    countMin: 2,
    countMax: 4,
    sizeMin: 20,
    sizeMax: 28,
    drift: "down",
  },
  {
    id: "butterflies",
    glyphs: ["🦋"],
    color: "#9a7bff",
    countMin: 1,
    countMax: 2,
    sizeMin: 28,
    sizeMax: 36,
    drift: "up",
  },
  {
    id: "bubbles",
    glyphs: ["🫧", "○"],
    color: "#78c7f0",
    countMin: 2,
    countMax: 3,
    sizeMin: 20,
    sizeMax: 28,
    drift: "up",
  },
  {
    id: "clouds",
    glyphs: ["☁️"],
    color: "#b7d3ee",
    countMin: 1,
    countMax: 2,
    sizeMin: 28,
    sizeMax: 36,
    drift: "up",
  },
  {
    id: "rainbow",
    glyphs: ["🌈"],
    color: "#ffb703",
    countMin: 1,
    countMax: 1,
    sizeMin: 34,
    sizeMax: 42,
    drift: "up",
  },
  {
    id: "moon",
    glyphs: ["🌙"],
    color: "#ffd166",
    countMin: 1,
    countMax: 2,
    sizeMin: 28,
    sizeMax: 34,
    drift: "up",
  },
  {
    id: "sun",
    glyphs: ["☀️"],
    color: "#ffb703",
    countMin: 1,
    countMax: 2,
    sizeMin: 30,
    sizeMax: 38,
    drift: "up",
  },
  {
    id: "snowflakes",
    glyphs: ["❄️"],
    color: "#8ad7ff",
    countMin: 2,
    countMax: 4,
    sizeMin: 20,
    sizeMax: 28,
    drift: "down",
  },
  {
    id: "sparkles",
    glyphs: ["✨", "💫"],
    color: "#ffd000",
    countMin: 2,
    countMax: 4,
    sizeMin: 18,
    sizeMax: 26,
    drift: "radial",
  },
  {
    id: "confetti",
    glyphs: ["🎊"],
    color: "#ff6f91",
    countMin: 1,
    countMax: 2,
    sizeMin: 28,
    sizeMax: 36,
    drift: "down",
    confetti: true,
  },
  {
    id: "flowers",
    glyphs: ["🌼", "🌻", "🌺"],
    color: "#ffb703",
    countMin: 2,
    countMax: 3,
    sizeMin: 22,
    sizeMax: 30,
    drift: "up",
  },
  {
    id: "ribbons",
    color: "#ff6f91",
    countMin: 4,
    countMax: 6,
    sizeMin: 0,
    sizeMax: 0,
    drift: "down",
    particles: "ribbon",
  },
];

interface GrowthRecord {
  at: number;
  text: string;
}

interface GrowthData {
  createdAt: number;
  name: string;
  intimacy: number;
  companionship: number;
  companionSeconds: number;
  todaySeconds: number;
  todayClicks: number;
  dailyDate: string;
  milestones: string[];
  records: GrowthRecord[];
  lastClickAt: number;
}

interface EmojiSettingsItem {
  emoji: string;
  enabled: boolean;
}

interface EmojiSettings {
  effectsEnabled: boolean;
  items: EmojiSettingsItem[];
}

interface PetRegistryEntry {
  id: string;
  label: string;
  name?: string;
  imageIndex: number;
  hidden: boolean;
  createdAt: number;
}

type PetListFilter = "all" | "visible" | "hidden";

interface PetBackupSnapshot {
  version: number;
  createdAt: string;
  registry: PetRegistryEntry[];
  storage: Record<string, string>;
}

const randomIdleActionNames = [
  "twist",
  "look",
  "look",
  "hop",
  "gentle-sway",
  "gentle-sway",
];

const PET_BASE_SIZE = 140;
const PET_MIN_SCALE = 60;
const PET_MAX_SCALE = 170;
const PET_SCALE_STEP = 10;
const PET_WINDOW_MARGIN = 100;
const PET_MIN_SIZE = Math.round((PET_BASE_SIZE * PET_MIN_SCALE) / 100);
const PET_MAX_SIZE = Math.round((PET_BASE_SIZE * PET_MAX_SCALE) / 100);

interface PetImageAsset {
  src: string;
  category: string;
  group?: string;
}

const builtInPetImages: PetImageAsset[] = [
  ...Array.from({ length: 16 }, (_, index) => ({
    src: `/pet/pet${index + 1}.png`,
    category: "enhypen",
  })),
  ...Array.from({ length: 6 }, (_, index) => ({
    src: `/pet/chair${index + 1}.png`,
    category: "RIIZE",
  })),
  ...Array.from({ length: 10 }, (_, index) => ({
    src: `/pet/chair${index + 7}.png`,
    category: "RIIZE",
  })),
  ...Array.from({ length: 6 }, (_, index) => ({
    src: `/pet/wish${index + 1}.png`,
    category: "wish",
  })),
  ...Array.from({ length: 18 }, (_, index) => ({
    src: `/pet/wish${index + 7}.png`,
    category: "wish",
  })),
  ...Array.from({ length: 11 }, (_, index) => ({
    src: `/pet/tws${index + 1}.png`,
    category: "tws",
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    src: `/pet/txt${index + 1}.png`,
    category: "txt",
  })),
  ...Array.from({ length: 21 }, (_, index) => ({
    src: `/pet/sumikko${index + 1}.png`,
    category: "角落生物",
    group: "san-x",
  })),
  ...Array.from({ length: 11 }, (_, index) => ({
    src: `/pet/other${index + 1}.png`,
    category: "其他",
    group: "san-x",
  })),
  ...Array.from({ length: 2 }, (_, index) => ({
    src: `/pet/rilakkuma${index + 1}.png`,
    category: "Rilakkuma",
    group: "san-x",
  })),
];

const petExpressions = builtInPetImages.map((image) => image.src);
const petGroups = builtInPetImages.map((image) => image.group ?? image.category);
const petCategories = builtInPetImages.map((image) => image.category);
const gallerySubcategories: Record<string, string[]> = {
  "san-x": ["角落生物", "其他", "Rilakkuma"],
};

// 只有这些睁眼素材存在对应的闭眼素材；自定义导入图片不会被匹配。
const petBlinkExpressions: Record<string, string> = {
  "/pet/pet1.png": "/pet/blink/pet1.png",
  "/pet/pet11.png": "/pet/blink/pet11.png",
  "/pet/pet12.png": "/pet/blink/pet12.png",
};

const hasInitialCustomImage = window.__PET_HAS_CUSTOM_IMAGE__ === true;
const initialExpression = Number(window.__PET_INITIAL_INDEX__ ?? 0);
let currentExpression =
    Number.isInteger(initialExpression) &&
    initialExpression >= 0 &&
    initialExpression < petExpressions.length
        ? initialExpression
        : 0;
let selectedImageIndex = (currentExpression + 1) % petExpressions.length;
let selectedPetGroup = "全部";
let selectedPetCategory = "全部";
let petSize = 140;
let toastTimer: number | undefined;
let lastPointerX = window.innerWidth / 2;
let lastPointerY = window.innerHeight / 2;
let happyTimer: number | undefined;
let swayTimer: number | undefined;
let jumpTimer: number | undefined;
let tiltTimer: number | undefined;
let clickAnimationTimer: number | undefined;
let dragEndTimer: number | undefined;
let dropTimer: number | undefined;
let suppressClickTimer: number | undefined;
let pointerStart: { pointerId: number; x: number; y: number } | null = null;
let suppressClick = false;
let addInProgress = false;
let appExiting = false;
let pendingUpdate: Update | null = null;
let updateInProgress = false;
let randomBehaviorTimer: number | undefined;
let blinkTimer: number | undefined;
let scaleHideTimer: number | undefined;
let isBlinking = false;
let isDragging = false;
let isClickAnimating = false;
let recentClickEffectThemes: string[] = [];
let currentPetCount = 1;
let isSleeping = loadSleepingState();
let sleepTransitionTimer: number | undefined;
let growthData: GrowthData = loadGrowthData();
let lastCompanionTick = 0;
let companionTickRemainderMs = 0;
let petRegistry: PetRegistryEntry[] = [];
let petListFilter: PetListFilter = "all";
let deleteTargetLabel: string | null = null;
let deleteInProgress = false;
let petRegistryInitialized = false;
let isDeletedMainBootstrap =
    appWindow.label === "main" &&
    (() => {
      const read = readPetRegistry();
      return (
        read.exists &&
        read.valid &&
        read.entries.length > 0 &&
        !read.entries.some((entry) => entry.label === "main")
      );
    })();
let dragMoveUnlisten: (() => void) | null = null;
let petCountUnlisten: (() => void) | null = null;
let idleSwayTimer: number | undefined;
let idleJumpTimer: number | undefined;
let idleHeartTimer: number | undefined;
let idleTiltTimer: number | undefined;
let idleRandomTimer: number | undefined;
let idleThoughtTimer: number | undefined;
let idleEmojiTimer: number | undefined;
let idleDecorationTimer: number | undefined;
let idleBodyActionTimer: number | undefined;
let idleBodyAction: string | null = null;
let lastRandomIdleAction: string | null = null;
const reduceMotionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function diagnosticLog(event: string, details: Record<string, unknown> = {}) {
  const time = new Date().toISOString();
  console.log(`[TinyTama][${appWindow.label}] ${event}`, {
    time,
    ...details,
  });

  void invoke("write_diagnostic_log", {
    message: `${event} ${JSON.stringify({ time, ...details })}`,
  }).catch(() => {
    // 日志写入失败不能影响宠物功能。
  });
}

function syncWindowHitRegions() {
  if (appExiting) return;

  const boxes: Array<[number, number, number, number]> = [];
  const overlays = [
    addPanel,
    petContextMenu,
    growthPanel,
    scaleController,
    updateCard,
    deleteCard,
  ];

  for (const element of overlays) {
    if (!element?.classList.contains("open")) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width > 1 && rect.height > 1) {
      boxes.push([rect.left, rect.top, rect.width, rect.height]);
    }
  }

  void invoke("set_window_hit_state", {
    boxes,
    keepInteractive: isDragging,
  }).catch((error) => {
    diagnosticLog("window hit state sync failed", {
      error: formatError(error),
    });
  });
}

function setUpdateButtonsDisabled(disabled: boolean) {
  if (updateLaterButton) updateLaterButton.disabled = disabled;
  if (updateNowButton) updateNowButton.disabled = disabled;
}

function showUpdateModal(update: Update) {
  if (!updateModal || !updateCard) return;

  if (updateVersionLabel) {
    updateVersionLabel.textContent =
        `当前 ${update.currentVersion} → ${update.version}`;
  }
  if (updateNotesLabel) {
    updateNotesLabel.textContent = update.body?.trim() || "包含常规修复与优化。";
  }
  if (updateProgress) updateProgress.hidden = true;
  if (updateProgressFill) updateProgressFill.style.width = "0%";
  if (updateStatusLabel) updateStatusLabel.textContent = "";

  setUpdateButtonsDisabled(false);
  updateCard.classList.add("open");
  updateModal.classList.add("open");
  updateModal.setAttribute("aria-hidden", "false");
  syncWindowHitRegions();
}

function hideUpdateModal() {
  updateCard?.classList.remove("open");
  updateModal?.classList.remove("open");
  updateModal?.setAttribute("aria-hidden", "true");
  syncWindowHitRegions();
}

function discardPendingUpdate() {
  if (pendingUpdate) {
    void pendingUpdate.close().catch(() => {
      // 释放更新资源失败不影响当前应用。
    });
    pendingUpdate = null;
  }
}

async function installPendingUpdate() {
  if (!pendingUpdate || updateInProgress) return;

  updateInProgress = true;
  setUpdateButtonsDisabled(true);
  if (updateProgress) updateProgress.hidden = false;
  if (updateProgressFill) updateProgressFill.style.width = "0%";
  if (updateStatusLabel) updateStatusLabel.textContent = "正在准备更新…";

  let downloadedBytes = 0;
  let contentLength = 0;

  try {
    await pendingUpdate.downloadAndInstall(
        (event) => {
          if (event.event === "Started") {
            contentLength = event.data.contentLength ?? 0;
            if (updateStatusLabel) {
              updateStatusLabel.textContent = "正在下载更新…";
            }
          } else if (event.event === "Progress") {
            downloadedBytes += event.data.chunkLength;
            const percent =
                contentLength > 0
                    ? Math.min(100, Math.round((downloadedBytes / contentLength) * 100))
                    : null;
            if (updateProgressFill) {
              updateProgressFill.style.width = `${percent ?? 0}%`;
            }
            if (updateStatusLabel) {
              updateStatusLabel.textContent =
                  percent !== null
                      ? `正在下载更新… ${percent}%`
                      : `正在下载更新… ${(downloadedBytes / 1048576).toFixed(1)} MB`;
            }
          } else if (event.event === "Finished") {
            if (updateProgressFill) updateProgressFill.style.width = "100%";
            if (updateStatusLabel) {
              updateStatusLabel.textContent = "下载完成，正在安装…";
            }
          }
        },
        { restartAfterInstall: true }
    );

    if (isMacOS) {
      await relaunch();
    } else if (updateStatusLabel) {
      updateStatusLabel.textContent = "更新程序已启动，请按提示完成安装。";
    }
  } catch (error) {
    updateInProgress = false;
    setUpdateButtonsDisabled(false);
    if (updateStatusLabel) {
      updateStatusLabel.textContent = `更新失败：${formatError(error)}`;
    }
    diagnosticLog("update install failed", {
      error: formatError(error),
    });
  }
}

async function checkForUpdates() {
  if (
    !import.meta.env.PROD ||
    appWindow.label !== "main" ||
    appExiting ||
    pendingUpdate ||
    updateInProgress
  ) {
    return;
  }

  try {
    const update = await check();
    if (!update || appExiting) {
      if (update) void update.close().catch(() => {});
      return;
    }

    pendingUpdate = update;
    showUpdateModal(update);
    diagnosticLog("update available", {
      currentVersion: update.currentVersion,
      version: update.version,
    });
  } catch (error) {
    diagnosticLog("update check failed", {
      error: formatError(error),
    });
  }
}

function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    message: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);

    promise.then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          window.clearTimeout(timer);
          reject(error);
        }
    );
  });
}

function petSizeFromPercent(percent: number): number {
  return Math.round((PET_BASE_SIZE * percent) / 100);
}

function percentFromPetSize(size: number): number {
  return Math.round((size / PET_BASE_SIZE) * 100);
}

function clampScalePercent(percent: number): number {
  return Math.max(PET_MIN_SCALE, Math.min(PET_MAX_SCALE, Math.round(percent)));
}

function scaleStorageKey(): string {
  return `tinytama.petScale.${appWindow.label}`;
}

function loadSavedPetScale(): number {
  try {
    const raw = window.localStorage.getItem(scaleStorageKey());
    if (raw !== null) {
      const percent = Number(raw);
      if (Number.isFinite(percent)) {
        return clampScalePercent(percent);
      }
    }
  } catch {
    // 本地存储不可用时使用默认大小。
  }
  return 100;
}

function savePetScale(percent: number) {
  try {
    window.localStorage.setItem(
        scaleStorageKey(),
        String(clampScalePercent(percent))
    );
  } catch {
    // 本地存储不可用时忽略保存失败。
  }
}

function sleepStorageKey(): string {
  return `tinytama.petSleeping.${appWindow.label}`;
}

function loadSleepingState(): boolean {
  try {
    return window.localStorage.getItem(sleepStorageKey()) === "1";
  } catch {
    return false;
  }
}

function saveSleepingState() {
  try {
    window.localStorage.setItem(sleepStorageKey(), isSleeping ? "1" : "0");
  } catch {
    // 本地存储不可用时忽略睡眠状态保存失败。
  }
}

function growthStorageKey(): string {
  return `tinytama.petGrowth.${appWindow.label}`;
}

function createPetId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isPetLabel(label: string): boolean {
  return label === "main" || label.startsWith("pet-");
}

function scanPetDataLabels(): string[] {
  const labels = new Set<string>();
  const prefixes = [
    "tinytama.petGrowth.",
    "tinytama.petScale.",
    "tinytama.petSleeping.",
  ];

  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key) continue;
    const prefix = prefixes.find((candidate) => key.startsWith(candidate));
    if (!prefix) continue;
    const label = key.slice(prefix.length);
    if (isPetLabel(label)) labels.add(label);
  }
  return [...labels];
}

function readPetRegistry(): {
  entries: PetRegistryEntry[];
  exists: boolean;
  valid: boolean;
} {
  try {
    const raw = window.localStorage.getItem(petRegistryStorageKey);
    if (raw === null) {
      return { entries: [], exists: false, valid: true };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { entries: [], exists: true, valid: false };
    }

    const entries: PetRegistryEntry[] = [];
    const seenLabels = new Set<string>();
    const seenIds = new Set<string>();
    for (const item of parsed) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof (item as PetRegistryEntry).id !== "string" ||
        typeof (item as PetRegistryEntry).label !== "string"
      ) {
        continue;
      }
      const entry = item as PetRegistryEntry;
      if (!isPetLabel(entry.label) || seenLabels.has(entry.label)) continue;
      const id = entry.id.trim() || createPetId();
      if (seenIds.has(id)) continue;

      seenLabels.add(entry.label);
      seenIds.add(id);
      entries.push({
        id,
        label: entry.label,
        name:
            typeof entry.name === "string" && entry.name.trim().length > 0
                ? entry.name.trim().slice(0, 20)
                : undefined,
        imageIndex:
            typeof entry.imageIndex === "number" &&
            Number.isFinite(entry.imageIndex) &&
            entry.imageIndex >= 0
                ? Math.floor(entry.imageIndex)
                : 0,
        hidden: entry.hidden === true,
        createdAt:
            typeof entry.createdAt === "number" ? entry.createdAt : Date.now(),
      });
    }

    return { entries, exists: true, valid: true };
  } catch {
    return { entries: [], exists: true, valid: false };
  }
}

function loadPetRegistry(): PetRegistryEntry[] {
  return readPetRegistry().entries;
}

function refreshPetRegistry(): void {
  petRegistry = loadPetRegistry();
}

function savePetRegistry(): void {
  try {
    window.localStorage.setItem(
        petRegistryStorageKey,
        JSON.stringify(petRegistry)
    );
  } catch {
    // 本地存储不可用时保留当前运行中的数据。
  }
}

function getRegistryPetName(label: string): string | null {
  const entry = readPetRegistry().entries.find((item) => item.label === label);
  return entry?.name ?? null;
}

function getGrowthPetNameForLabel(label: string): string {
  try {
    const raw = window.localStorage.getItem(`tinytama.petGrowth.${label}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GrowthData>;
      if (typeof parsed.name === "string" && parsed.name.trim().length > 0) {
        return parsed.name.trim().slice(0, 20);
      }
    }
  } catch {
    // 读取失败时使用默认名称。
  }
  return defaultPetNameForLabel(label);
}

function getPetNameForLabel(label: string): string {
  return getRegistryPetName(label) ?? getGrowthPetNameForLabel(label);
}

function syncGrowthNameFromRegistry(): void {
  const registryName = getRegistryPetName(appWindow.label);
  if (!registryName || registryName === growthData.name) return;
  growthData.name = registryName;
  saveGrowthData();
}

function savePetNameForLabel(label: string, name: string): void {
  refreshPetRegistry();
  const entry = petRegistry.find((item) => item.label === label);
  if (!entry || entry.name === name) return;
  entry.name = name;
  savePetRegistry();
}

function commitGrowthName(): boolean {
  const inputName = growthNameInput?.value.trim().slice(0, 20) ?? "";
  const nextName = inputName || growthData.name;
  if (!nextName) return false;

  const changed = nextName !== growthData.name;
  if (changed) {
    growthData.name = nextName;
    addGrowthRecord(`改名为「${nextName}」`);
  }
  saveGrowthData();
  savePetNameForLabel(appWindow.label, nextName);
  if (growthNameInput) growthNameInput.value = nextName;
  if (changed) renderPetList();
  return changed;
}

function collectPetBackupSnapshot(): PetBackupSnapshot {
  const storage: Record<string, string> = {};
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key || !key.startsWith("tinytama.")) continue;
    const value = window.localStorage.getItem(key);
    if (value !== null) storage[key] = value;
  }

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    registry: readPetRegistry().entries,
    storage,
  };
}

function hasPetBackupData(snapshot: PetBackupSnapshot): boolean {
  if (snapshot.registry.length > 0) return true;
  return Object.keys(snapshot.storage).some(
      (key) =>
          key.startsWith("tinytama.petGrowth.") ||
          key.startsWith("tinytama.petScale.") ||
          key.startsWith("tinytama.petSleeping.")
  );
}

async function backupPetData(
    options: { force?: boolean } = {}
): Promise<void> {
  const { force = false } = options;
  saveGrowthData();
  if (!force) {
    const lastBackupAt = Number(
        window.localStorage.getItem(petBackupTimestampKey) ?? "0"
    );
    if (Date.now() - lastBackupAt < petBackupIntervalMs) return;
  }

  const snapshot = collectPetBackupSnapshot();
  if (!hasPetBackupData(snapshot)) return;

  try {
    window.localStorage.setItem(petBackupTimestampKey, String(Date.now()));
  } catch {
    // 时间戳写入失败不影响备份尝试。
  }

  try {
    await invoke("write_pet_backup", {
      snapshot: JSON.stringify(snapshot),
    });
  } catch (error) {
    diagnosticLog("pet backup failed", {
      error: formatError(error),
    });
  }
}

function startPetBackupTimer() {
  window.setInterval(() => {
    void backupPetData();
  }, 60000);
}

function registerPetLabels(labels: string[], imageIndex: number) {
  refreshPetRegistry();
  for (const label of labels) {
    if (petRegistry.some((entry) => entry.label === label)) continue;
    petRegistry.push({
      id: createPetId(),
      label,
      name: getGrowthPetNameForLabel(label),
      imageIndex,
      hidden: false,
      createdAt: Date.now(),
    });
  }
  savePetRegistry();
  renderPetList();
}

function persistCurrentPetImage() {
  if (appWindow.label === "main" && !petRegistryInitialized) return;

  refreshPetRegistry();
  const entry = petRegistry.find((item) => item.label === appWindow.label);
  if (!entry) return;
  if (entry.imageIndex === currentExpression) return;

  entry.imageIndex = currentExpression;
  savePetRegistry();
}

async function initializePetRegistry() {
  if (petRegistryInitialized || appWindow.label !== "main") return;
  petRegistryInitialized = true;

  const read = readPetRegistry();
  const labelsFromWindows = await invoke<string[]>("list_pet_labels").catch(
      () => [appWindow.label]
  );
  const labels = new Set<string>([
    ...labelsFromWindows,
    ...scanPetDataLabels(),
    appWindow.label,
  ]);

  const mainWasDeleted =
      read.exists &&
      read.valid &&
      read.entries.length > 0 &&
      !read.entries.some((entry) => entry.label === "main");
  const missingLabels = [...labels].filter(
      (label) =>
          !(mainWasDeleted && label === "main") &&
          !read.entries.some((entry) => entry.label === label)
  );
  if (!read.exists || !read.valid || missingLabels.length > 0) {
    await backupPetData({ force: true });
  }

  petRegistry = read.valid ? read.entries : [];
  for (const label of labels) {
    if (mainWasDeleted && label === "main") continue;
    if (petRegistry.some((entry) => entry.label === label)) continue;
    petRegistry.push({
      id: createPetId(),
      label,
      name: getGrowthPetNameForLabel(label),
      imageIndex: label === appWindow.label ? currentExpression : 0,
      hidden: false,
      createdAt: Date.now(),
    });
  }

  if (!mainWasDeleted && !petRegistry.some((entry) => entry.label === "main")) {
    petRegistry.unshift({
      id: createPetId(),
      label: "main",
      name: getGrowthPetNameForLabel("main"),
      imageIndex: currentExpression,
      hidden: false,
      createdAt: Date.now(),
    });
  }

  for (const entry of petRegistry) {
    if (!entry.name) entry.name = getGrowthPetNameForLabel(entry.label);
  }

  const mainEntry = petRegistry.find((entry) => entry.label === "main");
  const visibleOtherCount = petRegistry.filter(
      (entry) => entry.label !== "main" && !entry.hidden
  ).length;
  if (mainEntry?.hidden && visibleOtherCount === 0) {
    mainEntry.hidden = false;
  }

  savePetRegistry();
  renderPetList();

  if (mainEntry && mainEntry.imageIndex !== currentExpression) {
    setExpression(mainEntry.imageIndex, false);
  }

  if (!isWindows && visibleOtherCount > 0) {
    const restoreEntries = petRegistry.filter(
        (entry) => entry.label !== "main" && !entry.hidden
    );
    try {
      await invoke("restore_pet_windows", {
        labels: restoreEntries.map((entry) => entry.label),
        imageIndices: restoreEntries.map((entry) => entry.imageIndex),
      });
    } catch (error) {
      diagnosticLog("restore pet windows failed", {
        error: formatError(error),
      });
    }
  }

  if (mainEntry?.hidden || mainWasDeleted) {
    const currentLabels = await invoke<string[]>("list_pet_labels").catch(
        () => labelsFromWindows
    );
    const hasVisibleOther = currentLabels.some(
        (label) =>
            label !== "main" &&
            petRegistry.some((entry) => entry.label === label && !entry.hidden)
    );
    if (hasVisibleOther) {
      await backupPetData({ force: true });
      await invoke("close_pet").catch((error) => {
        diagnosticLog("close hidden main failed", {
          error: formatError(error),
        });
      });
      return;
    }

    if (mainWasDeleted) {
      petRegistry.unshift({
        id: createPetId(),
        label: "main",
        name: getGrowthPetNameForLabel("main"),
        imageIndex: currentExpression,
        hidden: false,
        createdAt: Date.now(),
      });
      isDeletedMainBootstrap = false;
    } else if (mainEntry) {
      mainEntry.hidden = false;
    }
    savePetRegistry();
    renderPetList();
  }

  await backupPetData({ force: true });
}

function renderPetList() {
  if (!petList) return;

  refreshPetRegistry();
  for (const button of petListFilterButtons) {
    const filter = button.dataset.filter as PetListFilter | undefined;
    button.classList.toggle("selected", filter === petListFilter);
  }

  if (petListCount) {
    petListCount.textContent = `${petRegistry.length} 只`;
  }

  petList.replaceChildren();
  const visibleEntries = petRegistry.filter((entry) => {
    if (petListFilter === "visible") return !entry.hidden;
    if (petListFilter === "hidden") return entry.hidden;
    return true;
  });

  if (visibleEntries.length === 0) {
    const empty = document.createElement("div");
    empty.className = "pet-list-empty";
    empty.textContent =
        petListFilter === "hidden" ? "暂无隐藏宠物" : "暂无桌宠";
    petList.append(empty);
    return;
  }

  for (const entry of visibleEntries) {
    const item = document.createElement("div");
    item.className = `pet-list-item${entry.label === appWindow.label ? " current" : ""}`;

    const info = document.createElement("div");
    info.className = "pet-list-item-info";

    const name = document.createElement("span");
    name.className = "pet-list-name";
    const petName = getPetNameForLabel(entry.label);
    name.textContent =
        entry.label === appWindow.label ? `${petName}（当前）` : petName;

    const status = document.createElement("span");
    status.className = `pet-list-status${entry.hidden ? " hidden" : ""}`;
    status.textContent = entry.hidden ? "已隐藏" : "显示中";

    info.append(name, status);
    item.append(info);

    if (entry.hidden) {
      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "pet-list-restore";
      restore.textContent = "恢复显示";
      restore.addEventListener("click", () => {
        void restoreHiddenPet(entry.id);
      });
      item.append(restore);
    }

    petList.append(item);
  }
}

async function restoreHiddenPet(id: string) {
  refreshPetRegistry();
  const entry = petRegistry.find((item) => item.id === id);
  if (!entry || !entry.hidden) return;

  entry.hidden = false;
  savePetRegistry();
  renderPetList();

  try {
    await invoke("restore_pet_windows", {
      labels: [entry.label],
      imageIndices: [entry.imageIndex],
    });
    void backupPetData({ force: true });
  } catch (error) {
    entry.hidden = true;
    savePetRegistry();
    renderPetList();
    showToast(formatError(error));
  }
}

async function hideCurrentPet() {
  if (appExiting) return;

  commitGrowthName();
  refreshPetRegistry();
  const entry = petRegistry.find((item) => item.label === appWindow.label);
  if (!entry) return;

  const visibleCount = petRegistry.filter((pet) => !pet.hidden).length;
  if (visibleCount <= 1) {
    showToast("至少保留一只显示中的桌宠");
    return;
  }

  entry.hidden = true;
  savePetRegistry();
  renderPetList();
  await backupPetData({ force: true });

  if (closePetButton) closePetButton.disabled = true;
  try {
    await invoke("close_pet");
  } catch (error) {
    entry.hidden = false;
    savePetRegistry();
    renderPetList();
    if (closePetButton) closePetButton.disabled = false;
    showToast(formatError(error));
  }
}

function showDeleteConfirm() {
  if (!deleteModal || !deleteCard) return;

  deleteTargetLabel = appWindow.label;
  hidePetContextMenu();
  deleteCard.classList.add("open");
  deleteModal.classList.add("open");
  deleteModal.setAttribute("aria-hidden", "false");
  syncWindowHitRegions();
}

function hideDeleteConfirm() {
  deleteCard?.classList.remove("open");
  deleteModal?.classList.remove("open");
  deleteModal?.setAttribute("aria-hidden", "true");
  syncWindowHitRegions();
}

async function deleteCurrentPet() {
  const targetLabel = deleteTargetLabel ?? appWindow.label;
  refreshPetRegistry();
  const entry = petRegistry.find((item) => item.id === targetLabel || item.label === targetLabel);
  if (!entry) return;

  const visibleCount = petRegistry.filter((pet) => !pet.hidden).length;
  if (visibleCount <= 1) {
    showToast("至少保留一只显示中的桌宠");
    return;
  }

  await backupPetData({ force: true });

  petRegistry = petRegistry.filter((item) => item.id !== entry.id);
  savePetRegistry();
  try {
    window.localStorage.removeItem(`tinytama.petGrowth.${entry.label}`);
    window.localStorage.removeItem(`tinytama.petScale.${entry.label}`);
    window.localStorage.removeItem(`tinytama.petSleeping.${entry.label}`);
  } catch {
    // 删除单个档案时忽略本地存储清理失败。
  }

  renderPetList();
  await backupPetData({ force: true });

  if (appWindow.label === entry.label) {
    try {
      await invoke("close_pet");
    } catch (error) {
      showToast(formatError(error));
    }
  }
}

function defaultPetNameForLabel(label: string): string {
  const suffix =
      label === "main"
          ? ""
          : ` ${label.replace(/^pet-/, "").split("-").pop() ?? ""}`;
  return `小团子${suffix}`;
}

function defaultPetName(): string {
  return defaultPetNameForLabel(appWindow.label);
}

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createDefaultGrowthData(): GrowthData {
  const now = Date.now();
  return {
    createdAt: now,
    name: defaultPetName(),
    intimacy: 0,
    companionship: 0,
    companionSeconds: 0,
    todaySeconds: 0,
    todayClicks: 0,
    dailyDate: localDateKey(),
    milestones: [],
    records: [{ at: now, text: "初次相遇" }],
    lastClickAt: 0,
  };
}

function loadGrowthData(): GrowthData {
  try {
    const raw = window.localStorage.getItem(growthStorageKey());
    if (!raw) return createDefaultGrowthData();

    const parsed = JSON.parse(raw) as Partial<GrowthData>;
    const createdAt =
        typeof parsed.createdAt === "number" ? parsed.createdAt : Date.now();
    const name =
        typeof parsed.name === "string" && parsed.name.trim().length > 0
            ? parsed.name.trim().slice(0, 20)
            : defaultPetName();
    const intimacy =
        typeof parsed.intimacy === "number" && Number.isFinite(parsed.intimacy)
            ? Math.max(0, Math.floor(parsed.intimacy))
            : 0;
    const companionship =
        typeof parsed.companionship === "number" &&
        Number.isFinite(parsed.companionship)
            ? Math.max(0, Math.floor(parsed.companionship))
            : 0;
    const companionSeconds =
        typeof parsed.companionSeconds === "number" &&
        Number.isFinite(parsed.companionSeconds)
            ? Math.max(0, Math.floor(parsed.companionSeconds))
            : 0;
    const todayKey = localDateKey();
    const dailyDate =
        typeof parsed.dailyDate === "string" && parsed.dailyDate.length > 0
            ? parsed.dailyDate
            : todayKey;
    const isToday = dailyDate === todayKey;
    const todaySeconds =
        isToday &&
        typeof parsed.todaySeconds === "number" &&
        Number.isFinite(parsed.todaySeconds)
            ? Math.max(0, Math.floor(parsed.todaySeconds))
            : 0;
    const todayClicks =
        isToday &&
        typeof parsed.todayClicks === "number" &&
        Number.isFinite(parsed.todayClicks)
            ? Math.max(0, Math.floor(parsed.todayClicks))
            : 0;
    const milestones = Array.isArray(parsed.milestones)
        ? parsed.milestones.filter((key): key is string => typeof key === "string")
        : [];
    const records = Array.isArray(parsed.records)
        ? parsed.records
            .filter(
                (record): record is GrowthRecord =>
                    typeof record?.at === "number" &&
                    typeof record?.text === "string"
            )
            .slice(-20)
        : [];

    if (records.length === 0) {
      records.push({ at: createdAt, text: "初次相遇" });
    }

    return {
      createdAt,
      name,
      intimacy,
      companionship,
      companionSeconds,
      todaySeconds,
      todayClicks,
      dailyDate: isToday ? dailyDate : todayKey,
      milestones,
      records,
      lastClickAt:
          typeof parsed.lastClickAt === "number" ? parsed.lastClickAt : 0,
    };
  } catch {
    return createDefaultGrowthData();
  }
}

function saveGrowthData() {
  if (isDeletedMainBootstrap) return;
  try {
    window.localStorage.setItem(growthStorageKey(), JSON.stringify(growthData));
  } catch {
    // 本地存储不可用时忽略成长数据保存失败。
  }
}

function growthLevelForPoints(points: number): number {
  let level = 1;
  for (let index = 0; index < growthLevelThresholds.length; index += 1) {
    if (points >= growthLevelThresholds[index]) level = index + 1;
  }
  return level;
}

function growthLevelTitleForPoints(points: number): string {
  return growthLevelTitles[growthLevelForPoints(points) - 1];
}

function growthProgressForPoints(points: number): number {
  const level = growthLevelForPoints(points);
  if (level >= growthLevelTitles.length) return 1;
  const current = growthLevelThresholds[level - 1];
  const next = growthLevelThresholds[level];
  if (next <= current) return 1;
  return Math.max(0, Math.min(1, (points - current) / (next - current)));
}

function resetDailyIfNeeded(): boolean {
  const today = localDateKey();
  if (growthData.dailyDate === today) return false;
  growthData.dailyDate = today;
  growthData.todaySeconds = 0;
  growthData.todayClicks = 0;
  return true;
}

function formatCompanionTime(seconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  if (totalSeconds < 60) return "不到 1 分钟";

  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} 分钟`;

  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) return `${totalHours} 小时 ${totalMinutes % 60} 分钟`;

  const days = Math.floor(totalHours / 24);
  return `${days} 天 ${totalHours % 24} 小时`;
}

function formatDailyState(): string {
  if (growthData.todaySeconds <= 0 && growthData.todayClicks <= 0) {
    return "今天还没见面";
  }

  const parts: string[] = [];
  if (growthData.todaySeconds > 0) {
    const minutes = Math.floor(growthData.todaySeconds / 60);
    parts.push(minutes < 1 ? "陪伴不到 1 分钟" : `陪伴 ${minutes} 分钟`);
  }
  if (growthData.todayClicks > 0) {
    parts.push(`互动 ${growthData.todayClicks} 次`);
  }
  return `今天${parts.join(" · ")}`;
}

function addGrowthRecord(text: string) {
  growthData.records.push({ at: Date.now(), text });
  growthData.records = growthData.records.slice(-20);
}

function collectNewGrowthMilestones(): boolean {
  let changed = false;
  for (const milestone of growthMilestones) {
    if (
      !growthData.milestones.includes(milestone.key) &&
      milestone.achieved(growthData)
    ) {
      growthData.milestones.push(milestone.key);
      addGrowthRecord(`达成里程碑：${milestone.label}`);
      changed = true;
    }
  }
  return changed;
}

function renderGrowthMilestones() {
  if (!growthMilestonesContainer) return;

  growthMilestonesContainer.replaceChildren();
  for (const milestone of growthMilestones) {
    const achieved =
        growthData.milestones.includes(milestone.key) ||
        milestone.achieved(growthData);
    const chip = document.createElement("span");
    chip.className = `growth-milestone${achieved ? " achieved" : ""}`;
    chip.textContent = `${achieved ? "✓ " : "○ "}${milestone.label}`;
    growthMilestonesContainer.append(chip);
  }
}

function startCompanionTimer() {
  if (isDeletedMainBootstrap) return;
  lastCompanionTick = performance.now();
  window.setInterval(() => {
    if (appExiting) return;

    const now = performance.now();
    const elapsedMs = now - lastCompanionTick;
    lastCompanionTick = now;
    if (elapsedMs <= 0) return;

    companionTickRemainderMs += elapsedMs;
    const seconds = Math.floor(companionTickRemainderMs / 1000);
    if (seconds <= 0) return;

    companionTickRemainderMs -= seconds * 1000;
    resetDailyIfNeeded();
    growthData.companionSeconds += seconds;
    growthData.todaySeconds += seconds;
    collectNewGrowthMilestones();
    saveGrowthData();
    updateGrowthProfileUI();
  }, 15000);
}

function formatAge(ageMs: number): string {
  const totalMinutes = Math.floor(Math.max(0, ageMs) / 60000);
  if (totalMinutes < 1) return "刚刚";
  if (totalMinutes < 60) return `${totalMinutes} 分钟`;

  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) return `${hours} 小时 ${totalMinutes % 60} 分钟`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天 ${hours % 24} 小时`;

  return `${Math.floor(days / 30)} 个月 ${days % 30} 天`;
}

function formatRecordTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function updateGrowthProfileUI() {
  if (resetDailyIfNeeded()) saveGrowthData();

  const ageMs = Date.now() - growthData.createdAt;
  const level = growthLevelForPoints(growthData.intimacy);
  const levelTitle = growthLevelTitleForPoints(growthData.intimacy);
  const progress = growthProgressForPoints(growthData.intimacy);

  if (
    growthNameInput &&
    document.activeElement !== growthNameInput
  ) {
    growthNameInput.value = growthData.name;
  }
  if (growthAgeLabel) growthAgeLabel.textContent = formatAge(ageMs);
  if (growthStageLabel) {
    growthStageLabel.textContent = `Lv.${level} · ${levelTitle}`;
  }
  if (growthLevelLabel) growthLevelLabel.textContent = `Lv.${level}`;
  if (growthProgressFill) {
    growthProgressFill.style.width = `${Math.round(progress * 100)}%`;
  }
  if (growthCompanionTimeLabel) {
    growthCompanionTimeLabel.textContent =
        formatCompanionTime(growthData.companionSeconds);
  }
  if (growthCompanionshipLabel) {
    growthCompanionshipLabel.textContent = `${growthData.companionship} 次`;
  }
  if (growthDailyStateLabel) {
    growthDailyStateLabel.textContent = formatDailyState();
  }
  renderGrowthMilestones();
  if (growthRecordsList) {
    growthRecordsList.replaceChildren();
    for (const record of growthData.records.slice().reverse().slice(0, 20)) {
      const item = document.createElement("li");
      item.className = "growth-record";

      const text = document.createElement("span");
      text.textContent = record.text;

      const time = document.createElement("span");
      time.className = "growth-record-time";
      time.textContent = formatRecordTime(record.at);

      item.append(text, time);
      growthRecordsList.append(item);
    }
  }
}

function updateSleepButton() {
  if (!sleepPetButton) return;
  sleepPetButton.textContent = isSleeping ? "叫醒" : "睡觉";
}

function hideGrowthPanel() {
  growthPanel?.classList.remove("open");
  growthPanel?.setAttribute("aria-hidden", "true");
  syncWindowHitRegions();
}

function showGrowthPanel() {
  updateGrowthProfileUI();
  hidePetContextMenu();
  growthPanel?.classList.add("open");
  growthPanel?.setAttribute("aria-hidden", "false");
  syncWindowHitRegions();
}

function hidePetContextMenu() {
  petContextMenu?.classList.remove("open");
  petContextMenu?.setAttribute("aria-hidden", "true");
  syncWindowHitRegions();
}

function showPetContextMenuAt(pointerX: number, pointerY: number) {
  if (!petContextMenu) return;

  petContextMenu.classList.add("open");
  petContextMenu.setAttribute("aria-hidden", "false");
  petContextMenu.style.visibility = "hidden";

  const width = petContextMenu.offsetWidth;
  const height = petContextMenu.offsetHeight;
  const maxX = Math.max(8, window.innerWidth - width - 8);
  const maxY = Math.max(8, window.innerHeight - height - 8);

  petContextMenu.style.left = `${Math.min(Math.max(8, pointerX), maxX)}px`;
  petContextMenu.style.top = `${Math.min(Math.max(8, pointerY), maxY)}px`;
  petContextMenu.style.visibility = "visible";

  lastPointerX = pointerX;
  lastPointerY = pointerY;
  syncWindowHitRegions();
}

async function openGrowthProfileAt(pointerX: number, pointerY: number) {
  hidePetContextMenu();
  lastPointerX = pointerX;
  lastPointerY = pointerY;
  showGrowthPanel();
}

async function openEmojiSettings() {
  hidePetContextMenu();
  try {
    await invoke("open_emoji_settings");
  } catch (error) {
    showToast(formatError(error));
  }
}

function updateScaleControllerUI() {
  const percent = percentFromPetSize(petSize);

  if (scalePercentLabel) {
    scalePercentLabel.textContent = `${percent}%`;
  }
  if (scaleSlider) {
    scaleSlider.min = String(PET_MIN_SCALE);
    scaleSlider.max = String(PET_MAX_SCALE);
    scaleSlider.value = String(percent);
  }
  if (scaleMinusButton) {
    scaleMinusButton.disabled = percent <= PET_MIN_SCALE;
  }
  if (scalePlusButton) {
    scalePlusButton.disabled = percent >= PET_MAX_SCALE;
  }
}

function hideScaleController() {
  if (scaleHideTimer !== undefined) {
    window.clearTimeout(scaleHideTimer);
    scaleHideTimer = undefined;
  }
  scaleController?.classList.remove("open");
  scaleController?.setAttribute("aria-hidden", "true");
  syncWindowHitRegions();
}

function scheduleScaleControllerHide(delay = 1500) {
  if (scaleHideTimer !== undefined) {
    window.clearTimeout(scaleHideTimer);
  }
  scaleHideTimer = window.setTimeout(() => {
    scaleHideTimer = undefined;
    hideScaleController();
  }, delay);
}

function showScaleController() {
  if (appExiting || !scaleController || addPanel?.classList.contains("open")) return;

  scaleController.classList.add("open");
  scaleController.setAttribute("aria-hidden", "false");
  updateScaleControllerUI();
  syncWindowHitRegions();
  scheduleScaleControllerHide(4000);
}

function applyPetSize(
    size: number,
    options: { resizeWindow?: boolean; save?: boolean } = {}
): Promise<void> {
  const { resizeWindow = true, save = true } = options;
  petSize = Math.max(
      PET_MIN_SIZE,
      Math.min(PET_MAX_SIZE, Math.round(size))
  );

  if (petImage) {
    petImage.style.width = `${petSize}px`;
    petImage.style.height = `${petSize}px`;
  }

  updateScaleControllerUI();

  if (save) {
    savePetScale(percentFromPetSize(petSize));
  }

  if (!resizeWindow) {
    return Promise.resolve();
  }

  return appWindow
      .setSize(new LogicalSize(petSize + PET_WINDOW_MARGIN * 2, petSize + PET_WINDOW_MARGIN * 2))
      .catch((error) => {
        console.error("调整窗口大小失败：", error);
        diagnosticLog("pet scale resize failed", {
          error: formatError(error),
          petSize,
        });
      })
      .then(() => {
        syncWindowHitRegions();
      });
}

function adjustScaleBy(deltaPercent: number) {
  const nextPercent = clampScalePercent(
      percentFromPetSize(petSize) + deltaPercent
  );
  void applyPetSize(petSizeFromPercent(nextPercent));
  scheduleScaleControllerHide();
}

function showToast(message: string) {
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  if (toastTimer) {
    window.clearTimeout(toastTimer);
  }

  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

function animationAllowed() {
  return (
      !reduceMotionMedia.matches &&
      !isSleeping &&
      sleepTransitionTimer === undefined
  );
}

function idleAnimationsAllowed() {
  return animationAllowed() && !isDragging && !isClickAnimating;
}

function clearRandomBehavior() {
  if (randomBehaviorTimer === undefined) return;
  window.clearTimeout(randomBehaviorTimer);
  randomBehaviorTimer = undefined;
}

function clearBlink(restore = false) {
  if (blinkTimer !== undefined) {
    window.clearTimeout(blinkTimer);
    blinkTimer = undefined;
  }

  const wasBlinking = isBlinking;
  isBlinking = false;

  if (restore && wasBlinking && petImage) {
    petImage.src = petExpressions[currentExpression];
  }
}

function clearIdleTimers() {
  clearRandomBehavior();

  if (idleSwayTimer !== undefined) {
    window.clearTimeout(idleSwayTimer);
    idleSwayTimer = undefined;
  }
  if (idleJumpTimer !== undefined) {
    window.clearTimeout(idleJumpTimer);
    idleJumpTimer = undefined;
  }
  if (idleHeartTimer !== undefined) {
    window.clearTimeout(idleHeartTimer);
    idleHeartTimer = undefined;
  }
  if (idleTiltTimer !== undefined) {
    window.clearTimeout(idleTiltTimer);
    idleTiltTimer = undefined;
  }
  if (idleRandomTimer !== undefined) {
    window.clearTimeout(idleRandomTimer);
    idleRandomTimer = undefined;
  }
  if (idleThoughtTimer !== undefined) {
    window.clearTimeout(idleThoughtTimer);
    idleThoughtTimer = undefined;
  }
  if (idleEmojiTimer !== undefined) {
    window.clearTimeout(idleEmojiTimer);
    idleEmojiTimer = undefined;
  }
  if (idleDecorationTimer !== undefined) {
    window.clearTimeout(idleDecorationTimer);
    idleDecorationTimer = undefined;
  }
}

function clearIdleActionTimers() {
  if (swayTimer !== undefined) {
    window.clearTimeout(swayTimer);
    swayTimer = undefined;
  }
  if (jumpTimer !== undefined) {
    window.clearTimeout(jumpTimer);
    jumpTimer = undefined;
  }
  if (tiltTimer !== undefined) {
    window.clearTimeout(tiltTimer);
    tiltTimer = undefined;
  }
  if (idleBodyActionTimer !== undefined) {
    window.clearTimeout(idleBodyActionTimer);
    idleBodyActionTimer = undefined;
  }
}

function stopIdleAnimations(restoreBlink = true) {
  clearIdleTimers();
  clearIdleActionTimers();
  idleBodyAction = null;
  petImage?.classList.remove(
      "blink",
      "sway",
      "tilting",
      "twisting",
      "gentle-sway"
  );
  pet?.classList.remove("jumping", "looking", "hopping");
  clearBlink(restoreBlink);
}

function cleanupBeforeExit() {
  stopIdleAnimations();
  cancelClickAnimation();
  cancelDropAnimation();
  hideScaleController();
  hideGrowthPanel();
  hidePetContextMenu();

  if (sleepTransitionTimer !== undefined) {
    window.clearTimeout(sleepTransitionTimer);
    sleepTransitionTimer = undefined;
  }

  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  if (happyTimer !== undefined) {
    window.clearTimeout(happyTimer);
    happyTimer = undefined;
  }
  if (dragEndTimer !== undefined) {
    window.clearTimeout(dragEndTimer);
    dragEndTimer = undefined;
  }
  if (suppressClickTimer !== undefined) {
    window.clearTimeout(suppressClickTimer);
    suppressClickTimer = undefined;
  }

  dragMoveUnlisten?.();
  dragMoveUnlisten = null;
  petCountUnlisten?.();
  petCountUnlisten = null;
  petEffects?.replaceChildren();

  pointerStart = null;
  suppressClick = false;
  isDragging = false;
  isClickAnimating = false;
  pet?.classList.remove(
      "happy",
      "clicking",
      "jumping",
      "dragging",
      "dropping",
      "sleeping",
      "shivering"
  );
  petImage?.classList.remove("sway", "tilting", "blink");
  // 当前 WebView 的事件监听器会在 Tauri 退出时随 WebView 一起销毁。
}

function triggerBlink() {
  if (!petImage || isBlinking || !idleAnimationsAllowed()) return;
  if (idleBodyAction) return;
  if (pet?.classList.contains("happy")) return;

  const openSource = petExpressions[currentExpression];
  const closedSource = petBlinkExpressions[openSource];
  if (!closedSource) return;

  isBlinking = true;
  petImage.src = closedSource;

  blinkTimer = window.setTimeout(() => {
    blinkTimer = undefined;
    isBlinking = false;
    if (petImage) {
      petImage.src = petExpressions[currentExpression];
    }
  }, 140);
}

function triggerRandomBehavior() {
  if (!petImage || !idleAnimationsAllowed()) return;
  triggerBlink();
}

function scheduleRandomBehavior() {
  clearRandomBehavior();
  if (!idleAnimationsAllowed()) return;

  // 保留原有眨眼节奏：4.5 到 9.5 秒随机一次。
  const delay = 4500 + Math.random() * 5000 + idleIntervalPadding;
  randomBehaviorTimer = window.setTimeout(() => {
    randomBehaviorTimer = undefined;
    triggerRandomBehavior();
    scheduleRandomBehavior();
  }, delay);
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function petCountDelayMultiplier(): number {
  if (currentPetCount <= 3) return 1;
  if (currentPetCount <= 6) return 1.35;
  return 1.8;
}

function runNoticeableAction(action: () => void) {
  if (!idleAnimationsAllowed() || idleBodyAction) return;

  void invoke<boolean>("claim_idle_slot")
      .then((allowed) => {
        if (!allowed || !idleAnimationsAllowed()) return;
        action();
      })
      .catch(() => {
        if (idleAnimationsAllowed()) action();
      });
}

function spawnPetEffect(
    glyph: string,
    color: string,
    x: number,
    y: number,
    size: number,
    dx: number,
    dy: number,
    duration: number,
    extraClass?: string
) {
  if (!petEffects || reduceMotionMedia.matches) return;

  const effect = document.createElement("span");
  effect.className = extraClass ? `pet-effect ${extraClass}` : "pet-effect";
  effect.textContent = glyph;
  effect.style.left = `${x}px`;
  effect.style.top = `${y}px`;
  effect.style.fontSize = `${size}px`;
  effect.style.color = color;
  effect.style.setProperty("--dx", `${dx}px`);
  effect.style.setProperty("--dy", `${dy}px`);
  effect.style.setProperty("--duration", `${duration}ms`);
  effect.style.setProperty("--rot", `${randomBetween(-18, 18)}deg`);
  effect.style.setProperty(
      "--scale",
      randomBetween(1.0, 1.3).toFixed(2)
  );

  petEffects.append(effect);

  const remove = () => effect.remove();
  effect.addEventListener("animationend", remove, { once: true });
  effect.addEventListener("animationcancel", remove, { once: true });
}

function triggerIdleSway() {
  if (!petImage || !idleAnimationsAllowed() || idleBodyAction) return;
  if (pet?.classList.contains("happy")) return;

  idleBodyAction = "sway";
  petImage.classList.remove("sway");
  void petImage.offsetWidth;
  petImage.classList.add("sway");

  if (swayTimer !== undefined) {
    window.clearTimeout(swayTimer);
  }
  swayTimer = window.setTimeout(() => {
    swayTimer = undefined;
    petImage?.classList.remove("sway");
    if (idleBodyAction === "sway") idleBodyAction = null;
  }, 1500);
}

function scheduleIdleSway() {
  if (idleSwayTimer !== undefined) {
    window.clearTimeout(idleSwayTimer);
    idleSwayTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleSwayTimer = window.setTimeout(() => {
    idleSwayTimer = undefined;
    triggerIdleSway();
    scheduleIdleSway();
  }, 1500 + (10000 + Math.random() * 10000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function triggerIdleJump() {
  if (!pet || !idleAnimationsAllowed() || idleBodyAction) return;
  if (pet.classList.contains("happy")) return;

  idleBodyAction = "jump";
  pet.classList.remove("jumping");
  void pet.offsetWidth;
  pet.classList.add("jumping");

  if (jumpTimer !== undefined) {
    window.clearTimeout(jumpTimer);
  }
  jumpTimer = window.setTimeout(() => {
    jumpTimer = undefined;
    pet?.classList.remove("jumping");
    if (idleBodyAction === "jump") idleBodyAction = null;
  }, 800);
}

function scheduleIdleJump() {
  if (idleJumpTimer !== undefined) {
    window.clearTimeout(idleJumpTimer);
    idleJumpTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleJumpTimer = window.setTimeout(() => {
    idleJumpTimer = undefined;
    runNoticeableAction(() => triggerIdleJump());
    scheduleIdleJump();
  }, 800 + (15000 + Math.random() * 15000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function triggerIdleHeart() {
  if (!pet || !idleAnimationsAllowed() || idleBodyAction) return;
  if (pet.classList.contains("happy")) return;
  holdIdleEffectLock("heart", 1700);

  const heart = petEffectGlyphs[0];
  const rect = pet.getBoundingClientRect();
  const count = Math.random() < 0.35 ? 2 : 1;

  for (let index = 0; index < count; index += 1) {
    spawnPetEffect(
        heart.glyph,
        heart.color,
        rect.left + rect.width / 2 +
            randomBetween(-rect.width * 0.22, rect.width * 0.22),
        rect.top + rect.height * 0.35 + randomBetween(-8, 8),
        randomBetween(20, 28),
        randomBetween(-10, 10),
        randomBetween(-28, -18),
        randomBetween(1200, 1700)
    );
  }
}

function scheduleIdleHeart() {
  if (idleHeartTimer !== undefined) {
    window.clearTimeout(idleHeartTimer);
    idleHeartTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleHeartTimer = window.setTimeout(() => {
    idleHeartTimer = undefined;
    runNoticeableAction(() => triggerIdleHeart());
    scheduleIdleHeart();
  }, 1700 + (15000 + Math.random() * 15000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function triggerIdleTilt() {
  if (!petImage || !idleAnimationsAllowed() || idleBodyAction) return;
  if (pet?.classList.contains("happy")) return;

  idleBodyAction = "tilt";
  petImage.classList.remove("tilting");
  void petImage.offsetWidth;
  petImage.classList.add("tilting");

  if (tiltTimer !== undefined) {
    window.clearTimeout(tiltTimer);
  }
  tiltTimer = window.setTimeout(() => {
    tiltTimer = undefined;
    petImage?.classList.remove("tilting");
    if (idleBodyAction === "tilt") idleBodyAction = null;
  }, 1300);
}

function scheduleIdleTilt() {
  if (idleTiltTimer !== undefined) {
    window.clearTimeout(idleTiltTimer);
    idleTiltTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleTiltTimer = window.setTimeout(() => {
    idleTiltTimer = undefined;
    triggerIdleTilt();
    scheduleIdleTilt();
  }, 1300 + (10000 + Math.random() * 10000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function startIdleBodyAction(
    action: string,
    target: HTMLElement | null,
    className: string,
    duration: number
) {
  if (!target || !idleAnimationsAllowed() || idleBodyAction) return;
  if (pet?.classList.contains("happy")) return;

  idleBodyAction = action;
  if (idleBodyActionTimer !== undefined) {
    window.clearTimeout(idleBodyActionTimer);
  }

  target.classList.remove(className);
  void target.offsetWidth;
  target.classList.add(className);

  idleBodyActionTimer = window.setTimeout(() => {
    idleBodyActionTimer = undefined;
    target.classList.remove(className);
    if (idleBodyAction === action) idleBodyAction = null;
  }, duration);
}

function holdIdleEffectLock(action: string, duration: number) {
  idleBodyAction = action;
  if (idleBodyActionTimer !== undefined) {
    window.clearTimeout(idleBodyActionTimer);
  }
  idleBodyActionTimer = window.setTimeout(() => {
    idleBodyActionTimer = undefined;
    if (idleBodyAction === action) idleBodyAction = null;
  }, duration);
}

function triggerIdleTwist() {
  startIdleBodyAction("twist", petImage, "twisting", 1000);
}

function triggerIdleLook() {
  startIdleBodyAction("look", pet, "looking", 1500);
}

function triggerIdleHop() {
  startIdleBodyAction("hop", pet, "hopping", 1000);
}

function triggerIdleGentleSway() {
  startIdleBodyAction("gentle-sway", petImage, "gentle-sway", 2200);
}

function scheduleIdleRandomAction() {
  if (idleRandomTimer !== undefined) {
    window.clearTimeout(idleRandomTimer);
    idleRandomTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleRandomTimer = window.setTimeout(() => {
    idleRandomTimer = undefined;

    if (idleAnimationsAllowed() && !idleBodyAction) {
      const choices = randomIdleActionNames.filter(
          (action) => action !== lastRandomIdleAction
      );
      const action =
          choices[Math.floor(Math.random() * choices.length)] ??
          randomIdleActionNames[0];
      lastRandomIdleAction = action;

      switch (action) {
        case "twist":
          runNoticeableAction(() => triggerIdleTwist());
          break;
        case "look":
          runNoticeableAction(() => triggerIdleLook());
          break;
        case "hop":
          runNoticeableAction(() => triggerIdleHop());
          break;
        case "gentle-sway":
          runNoticeableAction(() => triggerIdleGentleSway());
          break;
      }
    }

    scheduleIdleRandomAction();
  }, 2200 + (15000 + Math.random() * 15000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function spawnConfettiBurst(
    rect: DOMRect,
    count: number,
    options: { click?: boolean; ribbon?: boolean; fall?: boolean } = {}
) {
  if (!petEffects || reduceMotionMedia.matches) return;

  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement("span");
    piece.className = options.click
        ? "pet-confetti click-effect"
        : "pet-confetti";
    piece.style.left = `${
      rect.left + rect.width / 2 + randomBetween(-rect.width * 0.38, rect.width * 0.38)
    }px`;
    piece.style.top = `${
      rect.top + rect.height / 2 + randomBetween(-rect.height * 0.28, rect.height * 0.28)
    }px`;
    piece.style.width = `${
      options.ribbon ? randomBetween(3, 5) : randomBetween(4, 8)
    }px`;
    piece.style.height = `${
      options.ribbon ? randomBetween(13, 20) : randomBetween(6, 12)
    }px`;
    if (options.ribbon) {
      piece.style.borderRadius = "2px";
    }
    piece.style.background =
        confettiColors[Math.floor(Math.random() * confettiColors.length)];
    piece.style.setProperty(
        "--dx",
        `${options.fall ? randomBetween(-28, 28) : randomBetween(-40, 40)}px`
    );
    piece.style.setProperty(
        "--dy",
        `${
          options.fall
            ? randomBetween(18, 34)
            : randomBetween(-48, -10)
        }px`
    );
    piece.style.setProperty(
        "--duration",
        `${options.fall ? randomBetween(1100, 1700) : randomBetween(900, 1400)}ms`
    );
    piece.style.setProperty(
        "--rot",
        `${options.ribbon ? randomBetween(-120, 120) : randomBetween(-180, 180)}deg`
    );
    piece.style.setProperty("--scale", randomBetween(0.8, 1.2).toFixed(2));

    petEffects.append(piece);
    const remove = () => piece.remove();
    piece.addEventListener("animationend", remove, { once: true });
    piece.addEventListener("animationcancel", remove, { once: true });
  }
}

function triggerIdleThought() {
  if (!pet || !idleAnimationsAllowed() || idleBodyAction) return;
  holdIdleEffectLock("thought", 3000);

  const rect = pet.getBoundingClientRect();
  spawnPetEffect(
      "💭",
      "#8a7f95",
      rect.left + rect.width * 0.63,
      rect.top + rect.height * 0.16,
      randomBetween(30, 38),
      randomBetween(-6, 6),
      randomBetween(-18, -10),
      randomBetween(2400, 3000)
  );
}

function scheduleIdleThought() {
  if (idleThoughtTimer !== undefined) {
    window.clearTimeout(idleThoughtTimer);
    idleThoughtTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleThoughtTimer = window.setTimeout(() => {
    idleThoughtTimer = undefined;
    runNoticeableAction(() => triggerIdleThought());
    scheduleIdleThought();
  }, 3000 + (15000 + Math.random() * 15000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function triggerIdleEmoji() {
  if (!pet || !idleAnimationsAllowed() || idleBodyAction) return;

  const settings = loadEmojiSettings();
  const enabledEmojis = settings.items
      .filter((item) => item.enabled)
      .map((item) => item.emoji);
  if (!settings.effectsEnabled || enabledEmojis.length === 0) return;

  holdIdleEffectLock("emoji", 4200);

  const rect = pet.getBoundingClientRect();
  const emoji =
      enabledEmojis[Math.floor(Math.random() * enabledEmojis.length)];
  const side = Math.random() < 0.5 ? 0.18 : 0.82;

  spawnPetEffect(
      emoji,
      "#ffffff",
      rect.left + rect.width * side,
      rect.top + rect.height * 0.16,
      randomBetween(30, 42),
      randomBetween(-8, 8),
      randomBetween(-22, -12),
      randomBetween(3000, 4200)
  );
}

function scheduleIdleEmoji() {
  if (idleEmojiTimer !== undefined) {
    window.clearTimeout(idleEmojiTimer);
    idleEmojiTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleEmojiTimer = window.setTimeout(() => {
    idleEmojiTimer = undefined;
    runNoticeableAction(() => triggerIdleEmoji());
    scheduleIdleEmoji();
  }, 4200 + (15000 + Math.random() * 15000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function triggerIdleDecoration() {
  if (!pet || !idleAnimationsAllowed() || idleBodyAction) return;
  holdIdleEffectLock("decoration", 1900);

  const rect = pet.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const star = petEffectGlyphs[1];
  const note = petEffectGlyphs[3];
  const petal = petEffectGlyphs[5];
  const bubble = petEffectGlyphs[6];
  const types = ["stars", "notes", "petals", "bubbles", "confetti"];
  const type = types[Math.floor(Math.random() * types.length)];

  if (type === "stars") {
    const count = 5 + Math.floor(Math.random() * 3);
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const x =
          centerX + Math.cos(angle) * rect.width * randomBetween(0.25, 0.4);
      const y =
          centerY + Math.sin(angle) * rect.height * randomBetween(0.2, 0.35);
      spawnPetEffect(
          star.glyph,
          star.color,
          x,
          y,
          randomBetween(18, 26),
          Math.cos(angle) * randomBetween(20, 40),
          Math.sin(angle) * randomBetween(20, 40),
          randomBetween(1000, 1500)
      );
    }
    return;
  }

  if (type === "notes") {
    const count = 2 + Math.floor(Math.random() * 2);
    for (let index = 0; index < count; index += 1) {
      spawnPetEffect(
          note.glyph,
          note.color,
          centerX + randomBetween(-rect.width * 0.2, rect.width * 0.2),
          rect.top + rect.height * 0.26,
          randomBetween(20, 28),
          randomBetween(-10, 10),
          randomBetween(-32, -18),
          randomBetween(1200, 1800)
      );
    }
    return;
  }

  if (type === "petals") {
    const count = 3 + Math.floor(Math.random() * 3);
    for (let index = 0; index < count; index += 1) {
      spawnPetEffect(
          petal.glyph,
          petal.color,
          centerX + randomBetween(-rect.width * 0.34, rect.width * 0.34),
          rect.top + rect.height * 0.22 + randomBetween(-8, 8),
          randomBetween(18, 26),
          randomBetween(-20, 20),
          randomBetween(15, 35),
          randomBetween(1300, 1900)
      );
    }
    return;
  }

  if (type === "bubbles") {
    const count = 3 + Math.floor(Math.random() * 3);
    for (let index = 0; index < count; index += 1) {
      spawnPetEffect(
          bubble.glyph,
          bubble.color,
          centerX + randomBetween(-rect.width * 0.3, rect.width * 0.3),
          centerY + randomBetween(-rect.height * 0.2, rect.height * 0.2),
          randomBetween(16, 24),
          randomBetween(-10, 10),
          randomBetween(-45, -25),
          randomBetween(1300, 1900)
      );
    }
    return;
  }

  spawnConfettiBurst(rect, 8 + Math.floor(Math.random() * 5));
}

function scheduleIdleDecoration() {
  if (idleDecorationTimer !== undefined) {
    window.clearTimeout(idleDecorationTimer);
    idleDecorationTimer = undefined;
  }
  if (!idleAnimationsAllowed()) return;

  idleDecorationTimer = window.setTimeout(() => {
    idleDecorationTimer = undefined;
    runNoticeableAction(() => triggerIdleDecoration());
    scheduleIdleDecoration();
  }, 1900 + (15000 + Math.random() * 15000) * petCountDelayMultiplier() + idleIntervalPadding);
}

function scheduleIdleAnimations() {
  if (!idleAnimationsAllowed()) return;

  scheduleRandomBehavior();
  scheduleIdleSway();
  scheduleIdleJump();
  scheduleIdleHeart();
  scheduleIdleTilt();
  scheduleIdleRandomAction();
  scheduleIdleThought();
  scheduleIdleEmoji();
  scheduleIdleDecoration();
}

function cancelClickAnimation() {
  if (clickAnimationTimer !== undefined) {
    window.clearTimeout(clickAnimationTimer);
    clickAnimationTimer = undefined;
  }
  isClickAnimating = false;
  pet?.classList.remove("clicking");
}

function cancelDropAnimation() {
  if (dropTimer !== undefined) {
    window.clearTimeout(dropTimer);
    dropTimer = undefined;
  }
  pet?.classList.remove("dropping");
}

function resetDragEndTimer() {
  if (dragEndTimer !== undefined) {
    window.clearTimeout(dragEndTimer);
  }
  dragEndTimer = window.setTimeout(() => {
    dragEndTimer = undefined;
    finishDrag();
  }, 350);
}

function startDragVisual() {
  if (!pet) return;

  isDragging = true;
  syncWindowHitRegions();

  if (dragEndTimer !== undefined) {
    window.clearTimeout(dragEndTimer);
    dragEndTimer = undefined;
  }
  if (suppressClickTimer !== undefined) {
    window.clearTimeout(suppressClickTimer);
    suppressClickTimer = undefined;
  }
  if (happyTimer !== undefined) {
    window.clearTimeout(happyTimer);
    happyTimer = undefined;
  }

  stopIdleAnimations();
  cancelClickAnimation();
  cancelDropAnimation();
  pet.classList.remove("happy", "jumping", "clicking", "dragging", "dropping");
  void pet.offsetWidth;
  pet.classList.add("dragging");
  resetDragEndTimer();
}

function finishDrag() {
  if (!isDragging) return;

  isDragging = false;
  syncWindowHitRegions();
  if (dragEndTimer !== undefined) {
    window.clearTimeout(dragEndTimer);
    dragEndTimer = undefined;
  }
  if (!pet) return;

  pet.classList.remove("dragging");
  cancelDropAnimation();
  void pet.offsetWidth;
  pet.classList.add("dropping");

  if (suppressClickTimer !== undefined) {
    window.clearTimeout(suppressClickTimer);
  }
  suppressClickTimer = window.setTimeout(() => {
    suppressClickTimer = undefined;
    suppressClick = false;
  }, 450);

  dropTimer = window.setTimeout(() => {
    dropTimer = undefined;
    pet?.classList.remove("dropping");
    scheduleIdleAnimations();
  }, 700);
}

function pickClickEffectTheme(excluded: string[]): ClickEffectTheme | null {
  const candidates = clickEffectThemes.filter(
      (theme) => !excluded.includes(theme.id)
  );
  const pool = candidates.length > 0 ? candidates : clickEffectThemes;
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function spawnClickTheme(
    theme: ClickEffectTheme,
    rect: DOMRect,
    secondary = false
) {
  if (theme.particles === "ribbon") {
    const count = secondary
        ? 3
        : Math.round(randomBetween(theme.countMin, theme.countMax));
    spawnConfettiBurst(rect, count, { click: true, ribbon: true, fall: true });
    return;
  }

  const glyphs = theme.glyphs ?? [];
  if (glyphs.length === 0) return;

  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const count = secondary
      ? 1
      : Math.round(randomBetween(theme.countMin, theme.countMax));

  for (let index = 0; index < count; index += 1) {
    const glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
    const angle = Math.random() * Math.PI * 2;
    const radiusX = rect.width * randomBetween(0.34, 0.52);
    const radiusY = rect.height * randomBetween(0.28, 0.44);
    let dx: number;
    let dy: number;

    if (theme.drift === "up") {
      dx = randomBetween(-14, 14);
      dy = -randomBetween(18, 34);
    } else if (theme.drift === "down") {
      dx = randomBetween(-16, 16);
      dy = randomBetween(14, 28);
    } else {
      dx = Math.cos(angle) * randomBetween(18, 30);
      dy = Math.sin(angle) * randomBetween(18, 30);
    }

    spawnPetEffect(
        glyph,
        theme.color,
        centerX + Math.cos(angle) * radiusX,
        centerY + Math.sin(angle) * radiusY,
        randomBetween(theme.sizeMin, theme.sizeMax),
        dx,
        dy,
        randomBetween(950, 1450),
        "click-effect"
    );
  }

  if (theme.confetti) {
    spawnConfettiBurst(rect, secondary ? 3 : 6, {
      click: true,
      fall: true,
    });
  }
}

function spawnRandomClickEffects() {
  if (!pet) return;

  const rect = pet.getBoundingClientRect();
  const recent = [...recentClickEffectThemes];
  const primary = pickClickEffectTheme(recent);
  if (!primary) return;

  spawnClickTheme(primary, rect);
  recent.push(primary.id);

  if (Math.random() < 0.25) {
    const secondary = pickClickEffectTheme(recent);
    if (secondary) {
      spawnClickTheme(secondary, rect, true);
      recent.push(secondary.id);
    }
  }

  recentClickEffectThemes = recent.slice(-2);
}

function triggerPetClick() {
  if (
    !pet ||
    reduceMotionMedia.matches ||
    isDragging ||
    isSleeping ||
    sleepTransitionTimer !== undefined ||
    appExiting
  ) {
    return;
  }

  isClickAnimating = true;
  stopIdleAnimations();
  cancelDropAnimation();

  if (happyTimer !== undefined) {
    window.clearTimeout(happyTimer);
    happyTimer = undefined;
  }

  pet.classList.remove("happy", "clicking", "dropping");
  void pet.offsetWidth;
  pet.classList.add("clicking");

  if (Math.random() < clickEffectChance) {
    spawnRandomClickEffects();
  }

  if (clickAnimationTimer !== undefined) {
    window.clearTimeout(clickAnimationTimer);
  }
  clickAnimationTimer = window.setTimeout(() => {
    clickAnimationTimer = undefined;
    pet?.classList.remove("clicking");
    isClickAnimating = false;
    scheduleIdleAnimations();
  }, 1100);
}

function playGrowthCelebration(title: string) {
  showToast(`亲密度升级为「${title}」`);
  if (!pet || reduceMotionMedia.matches) return;

  const rect = pet.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const star = petEffectGlyphs[1];

  for (let index = 0; index < 7; index += 1) {
    const angle = (Math.PI * 2 * index) / 7 + randomBetween(-0.2, 0.2);
    spawnPetEffect(
        star.glyph,
        star.color,
        centerX + Math.cos(angle) * rect.width * 0.32,
        centerY + Math.sin(angle) * rect.height * 0.3,
        randomBetween(22, 30),
        Math.cos(angle) * randomBetween(25, 42),
        Math.sin(angle) * randomBetween(25, 42),
        randomBetween(1000, 1500)
    );
  }

  spawnConfettiBurst(rect, 10);
}

function recordCompanionClick() {
  if (isSleeping || sleepTransitionTimer !== undefined || appExiting) return;

  const now = Date.now();
  if (now - growthData.lastClickAt < growthClickCooldownMs) return;

  resetDailyIfNeeded();
  growthData.lastClickAt = now;
  const previousLevel = growthLevelForPoints(growthData.intimacy);
  growthData.intimacy += 1;
  growthData.companionship += 1;
  growthData.todayClicks += 1;
  const nextLevel = growthLevelForPoints(growthData.intimacy);
  const nextTitle = growthLevelTitles[nextLevel - 1];

  if (nextLevel > previousLevel) {
    addGrowthRecord(`成长等级提升为「${nextTitle}」`);
  }
  collectNewGrowthMilestones();
  saveGrowthData();
  updateGrowthProfileUI();

  if (nextLevel > previousLevel) {
    playGrowthCelebration(nextTitle);
  }
}

function applySleepState(sleeping: boolean) {
  if (isSleeping === sleeping && sleepTransitionTimer === undefined) {
    updateSleepButton();
    return;
  }

  if (sleepTransitionTimer !== undefined) {
    window.clearTimeout(sleepTransitionTimer);
    sleepTransitionTimer = undefined;
  }

  pet?.classList.remove("shivering");
  isSleeping = sleeping;
  saveSleepingState();
  updateSleepButton();
  stopIdleAnimations();
  cancelClickAnimation();
  cancelDropAnimation();

  if (!pet) return;

  petEffects?.replaceChildren();
  pet.classList.remove("sleeping");
  void pet.offsetWidth;
  pet.classList.add("shivering");

  const rect = pet.getBoundingClientRect();
  if (sleeping) {
    const cry = Math.random() < 0.35;
    const glyph = cry
        ? "叽叽叽"
        : Math.random() < 0.5
            ? "😴"
            : "💤";
    spawnPetEffect(
        glyph,
        "#8a7f95",
        rect.left + rect.width * 0.68,
        rect.top + rect.height * 0.18,
        cry ? 18 : 32,
        randomBetween(-4, 4),
        randomBetween(-18, -10),
        cry ? 1400 : 1900
    );
  } else {
    spawnPetEffect(
        Math.random() < 0.5 ? "🥰" : "😆",
        "#ff6f91",
        rect.left + rect.width * 0.68,
        rect.top + rect.height * 0.18,
        34,
        randomBetween(-4, 4),
        randomBetween(-18, -10),
        1600
    );
  }

  sleepTransitionTimer = window.setTimeout(() => {
    sleepTransitionTimer = undefined;
    pet?.classList.remove("shivering");
    pet?.classList.toggle("sleeping", isSleeping);
    syncAnimationState();
  }, 450);
}

function syncAnimationState() {
  const paused =
      reduceMotionMedia.matches ||
      isSleeping ||
      sleepTransitionTimer !== undefined;

  document.body.classList.toggle("animations-paused", paused);

  if (paused) {
    stopIdleAnimations();
  } else {
    scheduleIdleAnimations();
  }
}

async function openMenuAt(pointerX: number, pointerY: number) {
  diagnosticLog("openMenuAt start", {
    pointerX,
    pointerY,
  });

  lastPointerX = pointerX;
  lastPointerY = pointerY;

  selectedImageIndex = currentExpression;
  const currentGroup = petGroups[currentExpression] ?? "全部";
  selectedPetGroup = currentGroup;
  selectedPetCategory = gallerySubcategories[currentGroup]
      ? petCategories[currentExpression] ?? "全部"
      : "全部";
  buildCategoryTabs();
  buildThumbnails();
  renderPetList();
  void updatePetCount();

  diagnosticLog("openMenuAt panel open start");
  positionPanel(lastPointerX, lastPointerY);
  setPanelOpen(true);
  window.requestAnimationFrame(() => {
    if (addPanel?.classList.contains("open")) {
      positionPanel(lastPointerX, lastPointerY);
    }
  });
  diagnosticLog("openMenuAt panel open done");

  diagnosticLog("openMenuAt setFocus start");
  void appWindow
      .setFocus()
      .then(() => diagnosticLog("openMenuAt setFocus done"))
      .catch((error) => {
        console.error("窗口聚焦失败：", error);
        diagnosticLog("openMenuAt setFocus failed", {
          error: formatError(error),
        });
      });

  diagnosticLog("openMenuAt done");
}

function setExpression(index: number, animate = true) {
  currentExpression =
      ((index % petExpressions.length) + petExpressions.length) %
      petExpressions.length;

  clearBlink();

  if (petImage) {
    petImage.src = petExpressions[currentExpression];

    if (animate && !reduceMotionMedia.matches) {
      petImage.style.opacity = "0.35";
      window.requestAnimationFrame(() => {
        if (petImage) {
          petImage.style.opacity = "1";
        }
      });
    }
  }

  if (animate && pet) {
    stopIdleAnimations();
    pet.classList.remove("happy");
    void pet.offsetWidth;
    pet.classList.add("happy");

    if (happyTimer !== undefined) {
      window.clearTimeout(happyTimer);
    }
    happyTimer = window.setTimeout(() => {
      happyTimer = undefined;
      pet.classList.remove("happy");
      scheduleIdleAnimations();
    }, 500);
  }

  persistCurrentPetImage();
}

function updateThumbnailSelection() {
  petThumbnails?.querySelectorAll<HTMLButtonElement>(".pet-thumb").forEach(
      (button) => {
        const isSelected = Number(button.dataset.index) === selectedImageIndex;
        button.classList.toggle("selected", isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
      }
  );
}

function buildCategoryTabs() {
  if (!petCategoryTabs) return;

  const groups = ["全部", ...new Set(petGroups)];
  if (!groups.includes(selectedPetGroup)) {
    selectedPetGroup = "全部";
    selectedPetCategory = "全部";
  }

  petCategoryTabs.replaceChildren();
  groups.forEach((group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pet-category-button";
    button.textContent = group;
    button.setAttribute("role", "tab");
    const selected = selectedPetGroup === group;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));

    button.addEventListener("click", () => {
      selectedPetGroup = group;
      selectedPetCategory = "全部";
      buildCategoryTabs();
      buildThumbnails();
      repositionOpenPanel();
    });

    petCategoryTabs.append(button);
  });

  buildSubcategoryTabs();
}

function buildSubcategoryTabs() {
  if (!petSubcategoryTabs) return;

  const children = gallerySubcategories[selectedPetGroup] ?? [];
  if (children.length === 0) {
    petSubcategoryTabs.replaceChildren();
    petSubcategoryTabs.hidden = true;
    selectedPetCategory = "全部";
    return;
  }

  petSubcategoryTabs.hidden = false;
  if (selectedPetCategory !== "全部" && !children.includes(selectedPetCategory)) {
    selectedPetCategory = "全部";
  }

  petSubcategoryTabs.replaceChildren();
  ["全部", ...children].forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pet-category-button";
    button.textContent = category;
    button.setAttribute("role", "tab");
    const selected = selectedPetCategory === category;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-selected", String(selected));

    button.addEventListener("click", () => {
      selectedPetCategory = category;
      buildSubcategoryTabs();
      buildThumbnails();
      repositionOpenPanel();
    });

    petSubcategoryTabs.append(button);
  });
}

function buildThumbnails() {
  if (!petThumbnails) return;

  petThumbnails.replaceChildren();

  petExpressions.forEach((src, index) => {
    const group = petGroups[index] ?? "自定义";
    const category = petCategories[index] ?? "自定义";
    if (selectedPetGroup !== "全部" && group !== selectedPetGroup) {
      return;
    }
    if (selectedPetCategory !== "全部" && category !== selectedPetCategory) {
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "pet-thumb";
    button.dataset.index = String(index);
    button.title = `素材 ${index + 1} · ${category}`;
    button.setAttribute("aria-label", `素材 ${index + 1} · ${category}`);

    const image = document.createElement("img");
    image.src = src;
    image.alt = `素材 ${index + 1} · ${category}`;
    image.draggable = false;

    button.append(image);
    button.addEventListener("click", () => {
      selectedImageIndex = index;
      updateThumbnailSelection();
    });
    button.addEventListener("dblclick", () => {
      selectedImageIndex = index;
      updateThumbnailSelection();
      setExpression(index);
    });

    petThumbnails.append(button);
  });

  updateThumbnailSelection();
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function positionPanel(pointerX: number, pointerY: number) {
  if (!addPanel) return;

  const margin = 4;
  const gap = 6;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const panelWidth = addPanel.offsetWidth;

  // Read the full natural height before applying the available-space limit.
  const previousMaxHeight = addPanel.style.maxHeight;
  addPanel.style.maxHeight = "none";
  const desiredHeight = addPanel.scrollHeight;
  addPanel.style.maxHeight = previousMaxHeight;

  const maxAvailableHeight = Math.max(1, viewportHeight - margin * 2);
  const desiredHeightInViewport = Math.min(desiredHeight, maxAvailableHeight);
  const spaceBelow = Math.max(0, viewportHeight - pointerY - gap - margin);
  const spaceAbove = Math.max(0, pointerY - gap - margin);

  // Prefer opening below; switch to above when there is more room there.
  const fitsBelow = spaceBelow >= desiredHeightInViewport;
  const fitsAbove = spaceAbove >= desiredHeightInViewport;
  let placeBelow = fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove);
  let availableHeight: number;

  if (fitsBelow || fitsAbove) {
    availableHeight = Math.max(
        1,
        Math.min(placeBelow ? spaceBelow : spaceAbove, maxAvailableHeight)
    );
  } else {
    // 两侧都放不下完整菜单时，使用窗口全部可用高度并允许内部滚动。
    placeBelow = spaceBelow >= spaceAbove;
    availableHeight = maxAvailableHeight;
  }

  addPanel.style.maxHeight = `${availableHeight}px`;

  const renderedHeight = Math.min(desiredHeight, availableHeight);
  const top = placeBelow
      ? pointerY + gap
      : pointerY - gap - renderedHeight;

  // Clamp both axes so the panel can never leave the Tauri viewport.
  addPanel.style.top = `${clamp(
      top,
      margin,
      Math.max(margin, viewportHeight - renderedHeight - margin)
  )}px`;

  const left = clamp(
      pointerX - panelWidth / 2,
      margin,
      Math.max(margin, viewportWidth - panelWidth - margin)
  );
  addPanel.style.left = `${left}px`;
}

function repositionOpenPanel() {
  if (addPanel?.classList.contains("open")) {
    positionPanel(lastPointerX, lastPointerY);
  }
}

function setPanelOpen(open: boolean) {
  diagnosticLog("setPanelOpen", { open });
  hidePetContextMenu();
  addPanel?.classList.toggle("open", open);
  addPanel?.setAttribute("aria-hidden", String(!open));

  if (open) {
    hideScaleController();
    hideGrowthPanel();
    updateSleepButton();
    if (petCountInput) {
      petCountInput.focus();
      petCountInput.select();
    }
  }

  if (!open) {
    hideGrowthPanel();
  }

  syncWindowHitRegions();
}

async function updatePetCount() {
  try {
    const count = await invoke<number>("pet_count");
    currentPetCount = count;
    if (petCountLabel) {
      petCountLabel.textContent = `${count} 只`;
    }
    if (closePetButton) {
      closePetButton.disabled = count <= 1;
      closePetButton.title = count <= 1 ? "至少保留一只显示中的桌宠" : "隐藏此桌宠";
    }
  } catch (error) {
    console.error("获取桌宠数量失败：", error);
  }
}

async function loadInitialCustomImage() {
  try {
    const customImage = await invoke<string | null>("get_pet_image_data");
    if (customImage) {
      petExpressions.push(customImage);
      petGroups.push("自定义");
      petCategories.push("自定义");
      currentExpression = petExpressions.length - 1;
      selectedImageIndex = (currentExpression + 1) % petExpressions.length;
      buildCategoryTabs();
      buildThumbnails();
      setExpression(currentExpression, false);
    }
  } catch (error) {
    console.error("读取本地宠物图片失败：", error);
  } finally {
    if (petImage) {
      petImage.style.visibility = "";
    }
  }
}

if (hasInitialCustomImage && petImage) {
  petImage.style.visibility = "hidden";
}

const savedScalePercent = loadSavedPetScale();
petSize = petSizeFromPercent(savedScalePercent);

if (petImage) {
  petImage.style.width = `${petSize}px`;
  petImage.style.height = `${petSize}px`;
}

if (savedScalePercent !== 100) {
  void appWindow
      .setSize(new LogicalSize(petSize + PET_WINDOW_MARGIN * 2, petSize + PET_WINDOW_MARGIN * 2))
      .catch((error) => {
        console.error("恢复桌宠大小失败：", error);
        diagnosticLog("pet scale restore failed", {
          error: formatError(error),
          savedScalePercent,
        });
      });
}

updateScaleControllerUI();

setExpression(currentExpression, false);
buildCategoryTabs();
buildThumbnails();
syncWindowHitRegions();
void updatePetCount();

if (hasInitialCustomImage) {
  void loadInitialCustomImage();
}

if (pet && petImage) {
  // 左键按住并移动后拖动窗口；未移动则交给单击/双击处理。
  pet.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;

    suppressClick = false;
    pointerStart = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };

    try {
      pet.setPointerCapture(event.pointerId);
    } catch {
      // 某些平台不支持 pointer capture 时忽略。
    }
  });

  pet.addEventListener("pointermove", (event) => {
    if (!pointerStart || event.pointerId !== pointerStart.pointerId) return;
    if ((event.buttons & 1) === 0) {
      pointerStart = null;
      return;
    }

    const distance = Math.hypot(
        event.clientX - pointerStart.x,
        event.clientY - pointerStart.y
    );
    if (distance < 5) return;

    pointerStart = null;
    suppressClick = true;
    startDragVisual();

    try {
      pet.releasePointerCapture(event.pointerId);
    } catch {
      // 忽略释放失败。
    }

    void appWindow.startDragging().catch((error) => {
      console.error("窗口拖动失败：", error);
    });
  });

  pet.addEventListener("pointerup", (event) => {
    if (pointerStart?.pointerId === event.pointerId) {
      pointerStart = null;
    }
    if (isDragging) {
      finishDrag();
    }
  });

  pet.addEventListener("pointercancel", () => {
    pointerStart = null;
    if (isDragging) {
      finishDrag();
    }
  });

  // 单击不再切换素材；立即触发特效，双击时也能看到效果并继续打开菜单。
  pet.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      if (suppressClickTimer !== undefined) {
        window.clearTimeout(suppressClickTimer);
        suppressClickTimer = undefined;
      }
      return;
    }
    if (event.detail > 1) {
      return;
    }
    if (isSleeping || sleepTransitionTimer !== undefined) {
      return;
    }

    recordCompanionClick();
    triggerPetClick();
  });

  // 双击打开简洁菜单。
  pet.addEventListener("dblclick", (event) => {
    event.preventDefault();
    diagnosticLog("pet dblclick", {
      clientX: event.clientX,
      clientY: event.clientY,
      detail: event.detail,
    });
    void openMenuAt(event.clientX, event.clientY);
  });

  // 兼容旧缩放方式：macOS 使用 Command + 滚轮，Windows 使用 Ctrl + 滚轮。
  window.addEventListener(
      "wheel",
      async (event) => {
        if (!(isMacOS ? event.metaKey : event.ctrlKey)) return;

        event.preventDefault();

        if (addPanel?.classList.contains("open")) {
          setPanelOpen(false);
        }

        const change = event.deltaY < 0 ? 10 : -10;
        await applyPetSize(petSize + change);

        if (scaleController?.classList.contains("open")) {
          scheduleScaleControllerHide();
        }
      },
      { passive: false }
  );
}

closeAddPanelButton?.addEventListener("click", () => {
  setPanelOpen(false);
});

closeMenuButton?.addEventListener("click", () => {
  setPanelOpen(false);
});

scalePetButton?.addEventListener("click", async () => {
  diagnosticLog("scale menu click");
  setPanelOpen(false);
  showScaleController();
});

scaleMinusButton?.addEventListener("click", () => {
  adjustScaleBy(-PET_SCALE_STEP);
});

scalePlusButton?.addEventListener("click", () => {
  adjustScaleBy(PET_SCALE_STEP);
});

scaleSlider?.addEventListener("input", () => {
  const percent = Number(scaleSlider.value);
  if (!Number.isFinite(percent)) return;

  void applyPetSize(petSizeFromPercent(percent));
  scheduleScaleControllerHide();
});

scaleResetButton?.addEventListener("click", () => {
  void applyPetSize(PET_BASE_SIZE);
  scheduleScaleControllerHide();
});

sleepPetButton?.addEventListener("click", async () => {
  const nextSleeping = !isSleeping;
  hidePetContextMenu();
  if (addPanel?.classList.contains("open")) {
    setPanelOpen(false);
  } else {
    hideGrowthPanel();
  }
  applySleepState(nextSleeping);
});

growthProfileButton?.addEventListener("click", () => {
  void openGrowthProfileAt(lastPointerX, lastPointerY);
});

emojiSettingsButton?.addEventListener("click", () => {
  void openEmojiSettings();
});

deletePetButton?.addEventListener("click", () => {
  showDeleteConfirm();
});

deleteCancelButton?.addEventListener("click", () => {
  hideDeleteConfirm();
});

deleteConfirmButton?.addEventListener("click", () => {
  if (deleteInProgress) return;
  deleteInProgress = true;
  hideDeleteConfirm();
  void deleteCurrentPet().finally(() => {
    deleteInProgress = false;
  });
});

for (const button of petListFilterButtons) {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter as PetListFilter | undefined;
    if (!filter) return;
    petListFilter = filter;
    renderPetList();
  });
}

window.addEventListener("storage", (event) => {
  if (
    event.key === petRegistryStorageKey ||
    (event.key !== null && event.key.startsWith("tinytama.petGrowth."))
  ) {
    refreshPetRegistry();
    renderPetList();
  }
});

closeGrowthPanelButton?.addEventListener("click", () => {
  hideGrowthPanel();
});

growthNameInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") growthNameInput.blur();
});

growthNameInput?.addEventListener("change", () => {
  const changed = commitGrowthName();
  if (!changed) {
    growthNameInput.value = growthData.name;
    return;
  }
  updateGrowthProfileUI();
  void backupPetData({ force: true });
});

addPetsButton?.addEventListener("click", async () => {
  diagnosticLog("add button click");
  if (addInProgress) {
    diagnosticLog("add button ignored", { reason: "in-progress" });
    return;
  }

  const rawCount = Number(petCountInput?.value ?? "1");
  const count = Number.isFinite(rawCount) ? Math.floor(rawCount) : 1;

  if (count < 1) {
    showToast("数量至少为 1");
    return;
  }

  if (count > 100) {
    showToast("单次最多添加 100 个桌宠");
    return;
  }

  addInProgress = true;
  const operationStarted = performance.now();
  const originalLabel = addPetsButton?.textContent ?? "添加";

  if (addPetsButton) {
    addPetsButton.disabled = true;
    addPetsButton.textContent = "添加中…";
    addPetsButton.setAttribute("aria-busy", "true");
  }

  let success = false;

  try {
    const selectedImage = petExpressions[selectedImageIndex];
    const isCustomImage = selectedImage?.startsWith("data:") === true;
    const timeoutMs = Math.min(120000, 15000 + count * 1000);

    diagnosticLog("spawn_pets invoke start", {
      source: "add-button",
      count,
      imageIndex: isCustomImage ? 0 : selectedImageIndex,
      imageDataLength: isCustomImage ? selectedImage?.length ?? 0 : 0,
    });

    const labels = await withTimeout(
        invoke<string[]>("spawn_pets", {
          count,
          imageIndex: isCustomImage ? 0 : selectedImageIndex,
          imageData: isCustomImage ? selectedImage : null,
        }),
        timeoutMs,
        `添加宠物超时（${Math.round(timeoutMs / 1000)} 秒），请重试或重启应用`
    );

    success = true;
    diagnosticLog("spawn_pets invoke done", {
      source: "add-button",
      labels,
    });
    registerPetLabels(labels, isCustomImage ? 0 : selectedImageIndex);
    window.setTimeout(() => {
      void backupPetData({ force: true });
    }, 1500);
    showToast(`已添加 ${labels.length} 个桌宠`);
    setPanelOpen(false);
    diagnosticLog("updatePetCount scheduled", { source: "add-button" });
    void updatePetCount();
  } catch (error) {
    console.error("添加桌宠失败：", error);
    diagnosticLog("spawn_pets invoke failed", {
      source: "add-button",
      error: formatError(error),
    });
    showToast(formatError(error));
  } finally {
    addInProgress = false;
    if (addPetsButton) {
      addPetsButton.disabled = false;
      addPetsButton.textContent = originalLabel;
      addPetsButton.removeAttribute("aria-busy");
    }
    diagnosticLog("add operation finished", {
      elapsedMs: Math.round(performance.now() - operationStarted),
      success,
    });
  }
});

closePetButton?.addEventListener("click", () => {
  if (closePetButton.disabled) return;
  void hideCurrentPet();
});

quitAppButton?.addEventListener("click", async () => {
  if (appExiting) return;

  appExiting = true;
  commitGrowthName();
  saveGrowthData();
  diagnosticLog("quit app click");

  if (quitAppButton) {
    quitAppButton.disabled = true;
    quitAppButton.textContent = "正在退出…";
  }

  cleanupBeforeExit();

  try {
    await invoke("quit_app");
  } catch (error) {
    appExiting = false;
    if (quitAppButton) {
      quitAppButton.disabled = false;
      quitAppButton.textContent = "退出应用";
    }
    diagnosticLog("quit_app failed", { error: formatError(error) });
    showToast(formatError(error));
  }
});

updateLaterButton?.addEventListener("click", () => {
  hideUpdateModal();
  discardPendingUpdate();
});

updateNowButton?.addEventListener("click", () => {
  void installPendingUpdate();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (growthPanel?.classList.contains("open")) {
      hideGrowthPanel();
      return;
    }
    if (petContextMenu?.classList.contains("open")) {
      hidePetContextMenu();
      return;
    }
    setPanelOpen(false);
  }
});

// 右键桌宠弹出快捷菜单，同时屏蔽浏览器默认右键菜单。
window.addEventListener("contextmenu", (event) => {
  event.preventDefault();

  const target = event.target;
  if (
    target instanceof Node &&
    (addPanel?.contains(target) ||
        petContextMenu?.contains(target) ||
        growthPanel?.contains(target) ||
        scaleController?.contains(target))
  ) {
    return;
  }

  if (target instanceof Node && pet?.contains(target)) {
    showPetContextMenuAt(event.clientX, event.clientY);
  }
});

// 点击快捷菜单外部自动收起。
document.addEventListener("pointerdown", (event) => {
  if (!petContextMenu?.classList.contains("open")) return;

  const target = event.target;
  if (target instanceof Node && petContextMenu.contains(target)) return;

  hidePetContextMenu();
});

// 点击成长档案外部时收起，并在没有主菜单时恢复窗口尺寸。
document.addEventListener("pointerdown", (event) => {
  if (!growthPanel?.classList.contains("open")) return;

  const target = event.target;
  if (target instanceof Node && growthPanel.contains(target)) return;

  hideGrowthPanel();
});

// 点击菜单外部自动收起。
document.addEventListener("pointerdown", (event) => {
  if (!addPanel?.classList.contains("open")) return;

  const target = event.target;
  if (
    target instanceof Node &&
    (addPanel.contains(target) || growthPanel?.contains(target))
  ) {
    return;
  }

  setPanelOpen(false);
});

// 点击缩放控制器外部时立即收起，避免遮挡桌宠交互。
document.addEventListener("pointerdown", (event) => {
  if (!scaleController?.classList.contains("open")) return;

  const target = event.target;
  if (target instanceof Node && scaleController.contains(target)) return;

  hideScaleController();
});

window.addEventListener("focus", () => {
  void updatePetCount();
});

reduceMotionMedia.addEventListener("change", () => {
  syncAnimationState();
});

window.addEventListener("pointerup", () => {
  if (isDragging) {
    finishDrag();
  }
});

window.addEventListener("pointercancel", () => {
  if (isDragging) {
    finishDrag();
  }
});

if (isSleeping) {
  pet?.classList.add("sleeping");
}
updateSleepButton();
collectNewGrowthMilestones();
syncGrowthNameFromRegistry();
updateGrowthProfileUI();
saveGrowthData();
startCompanionTimer();
window.addEventListener("beforeunload", () => commitGrowthName());

refreshPetRegistry();
renderPetList();
startPetBackupTimer();
if (appWindow.label === "main") {
  void initializePetRegistry();
}

syncAnimationState();

if (import.meta.env.PROD && appWindow.label === "main") {
  window.setTimeout(() => {
    void checkForUpdates();
  }, 1500);
}

void appWindow
    .onMoved(() => {
      if (!isDragging) return;
      resetDragEndTimer();
    })
    .then((unlisten) => {
      if (appExiting) {
        unlisten();
        return;
      }
      dragMoveUnlisten = unlisten;
    })
    .catch((error) => {
      console.error("监听窗口移动失败：", error);
      diagnosticLog("window move listener failed", {
        error: formatError(error),
      });
    });

void listen<number>("pet-count-changed", (event) => {
  if (typeof event.payload !== "number") return;

  currentPetCount = event.payload;
  if (petCountLabel) {
    petCountLabel.textContent = `${event.payload} 只`;
  }
  if (closePetButton) {
    closePetButton.disabled = event.payload <= 1;
    closePetButton.title =
        event.payload <= 1 ? "至少保留一只显示中的桌宠" : "隐藏此桌宠";
  }
})
    .then((unlisten) => {
      if (appExiting) {
        unlisten();
        return;
      }
      petCountUnlisten = unlisten;
    })
    .catch((error) => {
      console.error("监听宠物数量失败：", error);
      diagnosticLog("pet count listener failed", {
        error: formatError(error),
      });
    });

diagnosticLog("window initialized", {
  innerWidth: window.innerWidth,
  innerHeight: window.innerHeight,
  initialExpression: currentExpression,
  hasCustomImage: hasInitialCustomImage,
});

window.addEventListener("resize", () => {
  if (!addPanel?.classList.contains("open")) return;

  window.requestAnimationFrame(() => {
    positionPanel(lastPointerX, lastPointerY);
  });
});
