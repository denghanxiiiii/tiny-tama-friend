
import "./styles.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { currentMonitor, getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalPosition, LogicalSize } from "@tauri-apps/api/dpi";

declare global {
  interface Window {
    __PET_INITIAL_INDEX__?: number;
    __PET_HAS_CUSTOM_IMAGE__?: boolean;
  }
}

const appWindow = getCurrentWindow();
const isMacOS = /Mac/i.test(navigator.platform || navigator.userAgent);
const pet = document.querySelector<HTMLDivElement>("#pet");
const petImage = document.querySelector<HTMLImageElement>(".pet-image");
const addPanel = document.querySelector<HTMLElement>("#add-panel");
const petThumbnails = document.querySelector<HTMLDivElement>("#pet-thumbnails");
const petCountLabel = document.querySelector<HTMLSpanElement>("#pet-count-label");
const petCountInput = document.querySelector<HTMLInputElement>("#pet-count");
const addPetsButton = document.querySelector<HTMLButtonElement>("#add-pets");
const importPetButton = document.querySelector<HTMLButtonElement>("#import-pet-image");
const petImageInput = document.querySelector<HTMLInputElement>("#pet-image-input");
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
const toast = document.querySelector<HTMLDivElement>("#toast");
const petEffects = document.querySelector<HTMLDivElement>("#pet-effects");

const petEffectGlyphs = [
  { glyph: "❤", color: "#ff2f6d" },
  { glyph: "★", color: "#ffb000" },
  { glyph: "✿", color: "#ff4f9a" },
  { glyph: "♪", color: "#7c4dff" },
  { glyph: "✦", color: "#ffd000" },
];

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
const PET_MIN_SIZE = Math.round((PET_BASE_SIZE * PET_MIN_SCALE) / 100);
const PET_MAX_SIZE = Math.round((PET_BASE_SIZE * PET_MAX_SCALE) / 100);

const petExpressions = [
  "/pet/pet1.png",
  "/pet/pet2.png",
  "/pet/pet3.png",
  "/pet/pet4.png",
  "/pet/pet5.png",
  "/pet/pet6.png",
  "/pet/pet7.png",
  "/pet/pet8.png",
  "/pet/pet9.png",
  "/pet/pet10.png",
  "/pet/pet11.png",
  "/pet/pet12.png",
  "/pet/pet13.png",
  "/pet/pet14.png",
  "/pet/pet15.png",
  "/pet/pet16.png",
];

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
let randomBehaviorTimer: number | undefined;
let blinkTimer: number | undefined;
let scaleHideTimer: number | undefined;
let isBlinking = false;
let isDragging = false;
let isClickAnimating = false;
let appActive = true;
let dragMoveUnlisten: (() => void) | null = null;
let appFocusUnlisten: (() => void) | null = null;
let idleSwayTimer: number | undefined;
let idleJumpTimer: number | undefined;
let idleHeartTimer: number | undefined;
let idleTiltTimer: number | undefined;
let idleRandomTimer: number | undefined;
let idleBodyActionTimer: number | undefined;
let idleBodyAction: string | null = null;
let lastRandomIdleAction: string | null = null;
let menuWindowState: {
  x: number;
  y: number;
  width: number;
  height: number;
} | null = null;
let menuWindowRestore: Promise<void> | null = null;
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
      .setSize(new LogicalSize(petSize + 60, petSize + 60))
      .catch((error) => {
        console.error("调整窗口大小失败：", error);
        diagnosticLog("pet scale resize failed", {
          error: formatError(error),
          petSize,
        });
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
      !document.hidden &&
      appActive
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
  appFocusUnlisten?.();
  appFocusUnlisten = null;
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
      "dropping"
  );
  petImage?.classList.remove("sway", "tilting", "blink");
  // 当前 WebView 的事件监听器会在 Tauri 退出时随 WebView 一起销毁。
}

function triggerBlink() {
  if (!petImage || isBlinking || !idleAnimationsAllowed()) return;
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
  const delay = 4500 + Math.random() * 5000;
  randomBehaviorTimer = window.setTimeout(() => {
    randomBehaviorTimer = undefined;
    triggerRandomBehavior();
    scheduleRandomBehavior();
  }, delay);
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function spawnPetEffect(
    glyph: string,
    color: string,
    x: number,
    y: number,
    size: number,
    dx: number,
    dy: number,
    duration: number
) {
  if (!petEffects || reduceMotionMedia.matches) return;

  const effect = document.createElement("span");
  effect.className = "pet-effect";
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
  }, 4000 + Math.random() * 4000);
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
    triggerIdleJump();
    scheduleIdleJump();
  }, 15000 + Math.random() * 10000);
}

function triggerIdleHeart() {
  if (!pet || !idleAnimationsAllowed()) return;
  if (pet.classList.contains("happy")) return;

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
    triggerIdleHeart();
    scheduleIdleHeart();
  }, 15000 + Math.random() * 10000);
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
  }, 10000 + Math.random() * 8000);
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
          triggerIdleTwist();
          break;
        case "look":
          triggerIdleLook();
          break;
        case "hop":
          triggerIdleHop();
          break;
        case "gentle-sway":
          triggerIdleGentleSway();
          break;
      }
    }

    scheduleIdleRandomAction();
  }, 6000 + Math.random() * 5000);
}

function scheduleIdleAnimations() {
  if (!idleAnimationsAllowed()) return;

  scheduleRandomBehavior();
  scheduleIdleSway();
  scheduleIdleJump();
  scheduleIdleHeart();
  scheduleIdleTilt();
  scheduleIdleRandomAction();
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

function triggerPetClick() {
  if (!pet || reduceMotionMedia.matches || isDragging || appExiting) return;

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

  const rect = pet.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const count = 4 + Math.floor(Math.random() * 3);

  for (let index = 0; index < count; index += 1) {
    const item =
        petEffectGlyphs[Math.floor(Math.random() * petEffectGlyphs.length)];
    const angle = Math.random() * Math.PI * 2;
    const radiusX = rect.width * randomBetween(0.18, 0.38);
    const radiusY = rect.height * randomBetween(0.12, 0.28);

    spawnPetEffect(
        item.glyph,
        item.color,
        centerX + Math.cos(angle) * radiusX,
        centerY + Math.sin(angle) * radiusY,
        randomBetween(24, 34),
        randomBetween(-20, 20),
        randomBetween(-30, -14),
        randomBetween(950, 1400)
    );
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

function syncAnimationState() {
  const paused =
      reduceMotionMedia.matches || document.hidden || !appActive;

  document.body.classList.toggle("animations-paused", paused);

  if (paused) {
    stopIdleAnimations();
  } else {
    scheduleIdleAnimations();
  }
}

async function getWindowGeometry() {
  diagnosticLog("getWindowGeometry start");
  const [size, position, scaleFactor] = await Promise.all([
    appWindow.innerSize(),
    appWindow.outerPosition(),
    appWindow.scaleFactor(),
  ]);

  const geometry = {
    width: size.width / scaleFactor,
    height: size.height / scaleFactor,
    x: position.x / scaleFactor,
    y: position.y / scaleFactor,
  };
  diagnosticLog("getWindowGeometry done", geometry);
  return geometry;
}

async function getLogicalWorkArea() {
  diagnosticLog("getLogicalWorkArea start");
  const monitor = await currentMonitor();
  if (!monitor) {
    diagnosticLog("getLogicalWorkArea done", { monitor: null });
    return null;
  }

  const scale = monitor.scaleFactor;
  const area = {
    x: monitor.workArea.position.x / scale,
    y: monitor.workArea.position.y / scale,
    width: monitor.workArea.size.width / scale,
    height: monitor.workArea.size.height / scale,
  };
  diagnosticLog("getLogicalWorkArea done", area);
  return area;
}

function waitForViewportSize(width: number, height: number, timeout = 220) {
  return new Promise<void>((resolve) => {
    const started = performance.now();
    let attempts = 0;

    diagnosticLog("waitForViewportSize start", {
      targetWidth: width,
      targetHeight: height,
      timeout,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    });

    const check = () => {
      attempts += 1;
      const matches =
          Math.abs(window.innerWidth - width) < 2 &&
          Math.abs(window.innerHeight - height) < 2;
      const elapsed = performance.now() - started;

      if (matches || elapsed > timeout) {
        diagnosticLog("waitForViewportSize done", {
          targetWidth: width,
          targetHeight: height,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          matched: matches,
          timedOut: !matches && elapsed > timeout,
          elapsedMs: Math.round(elapsed),
          attempts,
        });
        resolve();
        return;
      }

      window.requestAnimationFrame(check);
    };

    check();
  });
}

async function expandMenuWindow(pointerX: number, pointerY: number) {
  diagnosticLog("expandMenuWindow start", { pointerX, pointerY });
  if (!addPanel) {
    diagnosticLog("expandMenuWindow done", { skipped: true, reason: "no panel" });
    return { pointerX, pointerY };
  }

  const geometry = await getWindowGeometry();
  const workArea = await getLogicalWorkArea();
  const maxWidth = workArea ? Math.max(260, workArea.width - 8) : 520;
  const maxHeight = workArea ? Math.max(300, workArea.height - 8) : 760;
  const panelWidth = Math.min(320, Math.max(220, maxWidth - 16));

  const previousWidth = addPanel.style.width;
  const previousMaxHeight = addPanel.style.maxHeight;
  addPanel.style.width = `${panelWidth}px`;
  addPanel.style.maxHeight = "none";
  const naturalHeight = addPanel.scrollHeight;
  addPanel.style.width = previousWidth;
  addPanel.style.maxHeight = previousMaxHeight;

  const targetWidth = Math.min(
      Math.max(geometry.width, panelWidth + 16),
      maxWidth
  );
  const targetHeight = Math.min(
      Math.max(geometry.height, naturalHeight + 16),
      maxHeight
  );

  diagnosticLog("expandMenuWindow target", {
    geometry,
    workArea,
    panelWidth,
    naturalHeight,
    targetWidth,
    targetHeight,
  });

  if (
      targetWidth <= geometry.width + 0.5 &&
      targetHeight <= geometry.height + 0.5
  ) {
    diagnosticLog("expandMenuWindow done", { expanded: false });
    return { pointerX, pointerY };
  }

  let targetX = geometry.x - (targetWidth - geometry.width) / 2;
  let targetY = geometry.y - (targetHeight - geometry.height) / 2;

  if (workArea) {
    targetX = clamp(
        targetX,
        workArea.x + 4,
        workArea.x + workArea.width - targetWidth - 4
    );
    targetY = clamp(
        targetY,
        workArea.y + 4,
        workArea.y + workArea.height - targetHeight - 4
    );
  }

  menuWindowState = geometry;

  try {
    diagnosticLog("expandMenuWindow setSize start", {
      width: targetWidth,
      height: targetHeight,
    });
    await appWindow.setSize(new LogicalSize(targetWidth, targetHeight));
    diagnosticLog("expandMenuWindow setSize done");

    diagnosticLog("expandMenuWindow setPosition start", {
      x: targetX,
      y: targetY,
    });
    await appWindow.setPosition(new LogicalPosition(targetX, targetY));
    diagnosticLog("expandMenuWindow setPosition done");
  } catch (error) {
    menuWindowState = null;
    diagnosticLog("expandMenuWindow failed", {
      error: formatError(error),
    });
    throw error;
  }

  diagnosticLog("expandMenuWindow waitForViewportSize start");
  await waitForViewportSize(targetWidth, targetHeight);
  diagnosticLog("expandMenuWindow waitForViewportSize done");

  const result = {
    pointerX: geometry.x + pointerX - targetX,
    pointerY: geometry.y + pointerY - targetY,
  };
  diagnosticLog("expandMenuWindow done", { expanded: true, ...result });
  return result;
}

function restoreMenuWindow() {
  if (menuWindowRestore) {
    diagnosticLog("restoreMenuWindow already running", { pending: true });
    return menuWindowRestore;
  }

  const state = menuWindowState;
  menuWindowState = null;
  diagnosticLog("restoreMenuWindow start", {
    state,
    hasState: state !== null,
  });

  if (!state) {
    diagnosticLog("restoreMenuWindow done", { skipped: true });
    return Promise.resolve();
  }

  menuWindowRestore = (async () => {
    try {
      diagnosticLog("restoreMenuWindow setSize start", {
        width: state.width,
        height: state.height,
      });
      await appWindow.setSize(new LogicalSize(state.width, state.height));
      diagnosticLog("restoreMenuWindow setSize done");

      diagnosticLog("restoreMenuWindow setPosition start", {
        x: state.x,
        y: state.y,
      });
      await appWindow.setPosition(new LogicalPosition(state.x, state.y));
      diagnosticLog("restoreMenuWindow setPosition done");
    } catch (error) {
      console.error("恢复宠物窗口尺寸失败：", error);
      diagnosticLog("restoreMenuWindow failed", {
        error: formatError(error),
      });
    } finally {
      menuWindowRestore = null;
      diagnosticLog("restoreMenuWindow done", { cleared: true });
    }
  })();

  return menuWindowRestore;
}

async function openMenuAt(pointerX: number, pointerY: number) {
  diagnosticLog("openMenuAt start", {
    pointerX,
    pointerY,
    restorePending: menuWindowRestore !== null,
    windowState: menuWindowState,
  });

  lastPointerX = pointerX;
  lastPointerY = pointerY;

  selectedImageIndex = currentExpression;
  updateThumbnailSelection();
  void updatePetCount();

  if (menuWindowRestore) {
    diagnosticLog("openMenuAt await restore start");
    await menuWindowRestore;
    diagnosticLog("openMenuAt await restore done");
  } else {
    diagnosticLog("openMenuAt no restore pending");
  }

  if (!menuWindowState) {
    diagnosticLog("openMenuAt expand start");
    try {
      const adjusted = await expandMenuWindow(pointerX, pointerY);
      lastPointerX = adjusted.pointerX;
      lastPointerY = adjusted.pointerY;
      diagnosticLog("openMenuAt expand done", adjusted);
    } catch (error) {
      console.error("展开菜单窗口失败：", error);
      diagnosticLog("openMenuAt expand failed", {
        error: formatError(error),
      });
    }
  } else {
    diagnosticLog("openMenuAt skip expand", {
      windowState: menuWindowState,
    });
  }

  diagnosticLog("openMenuAt panel open start");
  positionPanel(lastPointerX, lastPointerY);
  setPanelOpen(true);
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

function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("读取图片失败"));
    reader.readAsDataURL(file);
  });
}

function resizeImageDataUrl(dataUrl: string, maxSize = 512): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const largestSide = Math.max(image.width, image.height);
      const scale = Math.min(1, maxSize / largestSide);

      if (scale === 1) {
        resolve(dataUrl);
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");

      if (!context) {
        resolve(dataUrl);
        return;
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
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

function buildThumbnails() {
  if (!petThumbnails) return;

  petThumbnails.replaceChildren();

  petExpressions.forEach((src, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pet-thumb";
    button.dataset.index = String(index);
    button.title = `素材 ${index + 1}`;
    button.setAttribute("aria-label", `素材 ${index + 1}`);

    const image = document.createElement("img");
    image.src = src;
    image.alt = `素材 ${index + 1}`;
    image.draggable = false;

    button.append(image);
    button.addEventListener("click", () => {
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

function setPanelOpen(open: boolean) {
  diagnosticLog("setPanelOpen", { open });
  addPanel?.classList.toggle("open", open);
  addPanel?.setAttribute("aria-hidden", String(!open));

  if (open) {
    hideScaleController();
    if (petCountInput) {
      petCountInput.focus();
      petCountInput.select();
    }
  }

  if (!open) {
    void restoreMenuWindow();
  }
}

async function updatePetCount() {
  try {
    const count = await invoke<number>("pet_count");
    if (petCountLabel) {
      petCountLabel.textContent = `${count} 只`;
    }
    if (closePetButton) {
      closePetButton.disabled = count <= 1;
      closePetButton.title = count <= 1 ? "至少保留一个桌宠" : "关闭此桌宠";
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
      currentExpression = petExpressions.length - 1;
      selectedImageIndex = (currentExpression + 1) % petExpressions.length;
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
      .setSize(new LogicalSize(petSize + 60, petSize + 60))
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
buildThumbnails();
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

    triggerPetClick();
  });

  // 双击打开简洁菜单。
  pet.addEventListener("dblclick", (event) => {
    event.preventDefault();
    diagnosticLog("pet dblclick", {
      clientX: event.clientX,
      clientY: event.clientY,
      detail: event.detail,
      restorePending: menuWindowRestore !== null,
      windowState: menuWindowState,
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
          await restoreMenuWindow();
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
  await restoreMenuWindow();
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

importPetButton?.addEventListener("click", () => {
  if (!petImageInput) return;

  petImageInput.value = "";
  petImageInput.click();
});

petImageInput?.addEventListener("change", async () => {
  const file = petImageInput.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("请选择图片文件");
    return;
  }

  diagnosticLog("import image change", {
    fileName: file.name,
    fileType: file.type,
    fileSize: file.size,
  });

  try {
    const dataUrl = await resizeImageDataUrl(await readImageFile(file), 512);
    diagnosticLog("import image data ready", {
      dataUrlLength: dataUrl.length,
    });
    diagnosticLog("spawn_pets invoke start", {
      source: "import-image",
      count: 1,
      imageIndex: 0,
      imageDataLength: dataUrl.length,
    });
    const labels = await withTimeout(
        invoke<string[]>("spawn_pets", {
          count: 1,
          imageIndex: 0,
          imageData: dataUrl,
        }),
        30000,
        "导入本地图片超时（30 秒），请重试或重启应用"
    );
    diagnosticLog("spawn_pets invoke done", {
      source: "import-image",
      labels,
    });
    showToast(`已添加 ${labels.length} 个本地图片宠物`);
    setPanelOpen(false);
    diagnosticLog("updatePetCount scheduled", { source: "import-image" });
    void updatePetCount();
  } catch (error) {
    console.error("导入本地图片失败：", error);
    diagnosticLog("spawn_pets invoke failed", {
      source: "import-image",
      error: formatError(error),
    });
    showToast(formatError(error));
  }
});

closePetButton?.addEventListener("click", async () => {
  if (closePetButton.disabled) return;

  closePetButton.disabled = true;

  try {
    await invoke("close_pet");
    try {
      window.localStorage.removeItem(scaleStorageKey());
    } catch {
      // 窗口销毁前清理失败不影响关闭流程。
    }
  } catch (error) {
    showToast(formatError(error));
    await updatePetCount();
  }
});

quitAppButton?.addEventListener("click", async () => {
  if (appExiting) return;

  appExiting = true;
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

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setPanelOpen(false);
  }
});

// 右键不再打开菜单，同时屏蔽浏览器默认右键菜单。
window.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

// 点击菜单外部自动收起。
document.addEventListener("pointerdown", (event) => {
  if (!addPanel?.classList.contains("open")) return;

  const target = event.target;
  if (target instanceof Node && addPanel.contains(target)) return;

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

document.addEventListener("visibilitychange", () => {
  syncAnimationState();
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

syncAnimationState();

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

void listen<boolean>("app-focus-changed", (event) => {
  const nextActive = event.payload === true;
  if (appActive === nextActive) return;

  appActive = nextActive;
  syncAnimationState();
})
    .then((unlisten) => {
      if (appExiting) {
        unlisten();
        return;
      }
      appFocusUnlisten = unlisten;
    })
    .catch((error) => {
      console.error("监听应用焦点失败：", error);
      diagnosticLog("app focus listener failed", {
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
