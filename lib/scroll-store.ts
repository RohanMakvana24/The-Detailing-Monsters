/**
 * Frame-rate-independent mutable scroll & loading store.
 * Keeps per-frame WebGL & scroll animations completely decoupled from React re-renders.
 */

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ScrollState {
  targetProgress: number;
  smoothProgress: number;
  velocity: number;
  activeStage: number;
  isReducedMotion: boolean;
  isPageHidden: boolean;
}

export interface AssetLoadState {
  status: LoadStatus;
  progress: number; // 0 to 100, actual measurable progress
  bytesLoaded: number;
  bytesTotal: number;
  errorMessage: string | null;
}

type StageListener = (stageIndex: number) => void;
type LoadListener = (state: AssetLoadState) => void;

const stageListeners = new Set<StageListener>();
const loadListeners = new Set<LoadListener>();

export const scrollStore: ScrollState = {
  targetProgress: 0,
  smoothProgress: 0,
  velocity: 0,
  activeStage: 0,
  isReducedMotion: false,
  isPageHidden: false,
};

export const assetLoadStore: AssetLoadState = {
  status: 'idle',
  progress: 0,
  bytesLoaded: 0,
  bytesTotal: 0,
  errorMessage: null,
};

export function setTargetScrollProgress(progress: number) {
  const clamped = Math.max(0, Math.min(1, progress));
  scrollStore.targetProgress = clamped;

  if (scrollStore.isReducedMotion) {
    scrollStore.smoothProgress = clamped;
  }

  const nextStage = clamped < 0.25 ? 0 : clamped < 0.5 ? 1 : clamped < 0.75 ? 2 : 3;
  if (nextStage !== scrollStore.activeStage) {
    scrollStore.activeStage = nextStage;
    stageListeners.forEach((fn) => fn(nextStage));
  }
}

export function subscribeActiveStage(listener: StageListener): () => void {
  stageListeners.add(listener);
  return () => {
    stageListeners.delete(listener);
  };
}

export function updateAssetLoadState(partial: Partial<AssetLoadState>) {
  Object.assign(assetLoadStore, partial);
  const snapshot: AssetLoadState = { ...assetLoadStore };
  loadListeners.forEach((fn) => fn(snapshot));
}

export function subscribeAssetLoad(listener: LoadListener): () => void {
  loadListeners.add(listener);
  listener({ ...assetLoadStore });
  return () => {
    loadListeners.delete(listener);
  };
}

/**
 * Smoothly scroll window to a normalized hero progress (0..1).
 */
let scrollToProgressImpl: ((progress: number) => void) | null = null;
let scrollLockImpl: ((locked: boolean) => void) | null = null;

export function registerScrollToProgress(fn: (progress: number) => void) {
  scrollToProgressImpl = fn;
}

export function scrollToHeroProgress(progress: number) {
  if (scrollToProgressImpl) {
    scrollToProgressImpl(Math.max(0, Math.min(1, progress)));
  }
}

export function registerScrollLock(fn: (locked: boolean) => void) {
  scrollLockImpl = fn;
}

export function setScrollLocked(locked: boolean) {
  if (scrollLockImpl) {
    scrollLockImpl(locked);
  }
}
