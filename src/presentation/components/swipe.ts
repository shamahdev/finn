export const APP_VIEW_PATHS = ['/', '/transactions', '/budgets', '/bills'] as const;
export type AppViewPath = (typeof APP_VIEW_PATHS)[number];

export const RECORD_KINDS = ['expense', 'income', 'transfer'] as const;
export type SwipeDirection = -1 | 1;

export const SWIPE_EASING = 'cubic-bezier(0.23, 1, 0.32, 1)';
const VELOCITY_STALE_MS = 50;
const FLICK_BACK_VELOCITY = 200;
const FLICK_MIN_DISTANCE = 16;

const ALWAYS_IGNORE_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="slider"], [data-swipe-ignore]';

const POPUP_AND_CHROME_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[data-slot="dialog-content"]',
  '[data-slot="alert-dialog-content"]',
  '[data-slot="popover-content"]',
  '[data-slot="select-content"]',
  '[data-slot="combobox-content"]',
  '[data-slot="menu-content"]',
  '[data-slot="date-picker-content"]',
  '[data-slot="trigger-menu-content"]',
  '[data-slot="drawer-content"]',
  '[data-slot="tabs-list"]',
  '[data-slot="segmented-control"]',
].join(', ');

export function normalizePathname(pathname: string): string {
  if (pathname === '/') {
    return '/';
  }
  return pathname.replace(/\/+$/, '') || '/';
}

// direction -1 = swipe left (next item), +1 = swipe right (previous item).
export function adjacentItem<T>(
  items: ReadonlyArray<T>,
  current: T,
  direction: SwipeDirection,
): T | null {
  const index = items.indexOf(current);
  if (index === -1) {
    return null;
  }
  return items[index - direction] ?? null;
}

const isAppViewPath = (value: string): value is AppViewPath =>
  APP_VIEW_PATHS.some((path) => path === value);

export function adjacentAppView(pathname: string, direction: SwipeDirection): AppViewPath | null {
  const normalized = normalizePathname(pathname);
  return isAppViewPath(normalized) ? adjacentItem(APP_VIEW_PATHS, normalized, direction) : null;
}

// Returns the matching swipe direction to move from `from` to `to`.
export function directionBetween<T>(
  items: ReadonlyArray<T>,
  from: T,
  to: T,
): SwipeDirection | null {
  const fromIndex = items.indexOf(from);
  const toIndex = items.indexOf(to);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
    return null;
  }
  return toIndex > fromIndex ? -1 : 1;
}

export function rubberBand(offset: number, limit = 56): number {
  if (offset === 0) {
    return 0;
  }
  const factor = 0.22;
  const abs = Math.abs(offset);
  return Math.sign(offset) * ((abs * factor * limit) / (limit + abs * factor));
}

export function resolveSwipeOffset(params: {
  dx: number;
  canGoPrevious: boolean;
  canGoNext: boolean;
  maxResistance?: number;
}): number {
  const { dx, canGoPrevious, canGoNext, maxResistance = 56 } = params;
  if (dx > 0) {
    return canGoPrevious ? dx : rubberBand(dx, maxResistance);
  }
  if (dx < 0) {
    return canGoNext ? dx : rubberBand(dx, maxResistance);
  }
  return 0;
}

export function computeVelocity(stepDx: number, elapsedMs: number): number {
  return (stepDx / Math.max(elapsedMs, 8)) * 1000;
}

export function shouldCommitSwipe(params: {
  dx: number;
  velocity: number;
  distanceThreshold: number;
  velocityThreshold?: number;
  canGoPrevious: boolean;
  canGoNext: boolean;
}): SwipeDirection | 0 {
  const {
    dx,
    velocity,
    distanceThreshold,
    velocityThreshold = 450,
    canGoPrevious,
    canGoNext,
  } = params;
  if (dx === 0) {
    return 0;
  }
  const direction: SwipeDirection = dx < 0 ? -1 : 1;
  if (direction === 1 && !canGoPrevious) {
    return 0;
  }
  if (direction === -1 && !canGoNext) {
    return 0;
  }
  if (
    velocity !== 0 &&
    Math.sign(velocity) !== Math.sign(dx) &&
    Math.abs(velocity) > FLICK_BACK_VELOCITY
  ) {
    return 0;
  }
  if (Math.abs(dx) >= distanceThreshold) {
    return direction;
  }
  if (
    Math.abs(dx) >= FLICK_MIN_DISTANCE &&
    Math.sign(velocity) === Math.sign(dx) &&
    Math.abs(velocity) >= velocityThreshold
  ) {
    return direction;
  }
  return 0;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function readTranslateX(element: HTMLElement): number {
  if (typeof window === 'undefined' || typeof DOMMatrixReadOnly === 'undefined') {
    return 0;
  }
  const transform = window.getComputedStyle(element).transform;
  if (!transform || transform === 'none') {
    return 0;
  }
  return new DOMMatrixReadOnly(transform).m41;
}

export function clearSwipeStyles(element: HTMLElement): void {
  element.style.transform = '';
  element.style.opacity = '';
  element.style.transition = '';
  element.style.willChange = '';
}

export const isElementNode = (target: EventTarget | null): target is Element =>
  typeof target === 'object' && target !== null && 'nodeType' in target && target.nodeType === 1;

function hasHorizontalScrollAncestor(target: Element, boundary: HTMLElement): boolean {
  let node: Element | null = target;
  while (node && node !== boundary) {
    if (node.scrollWidth > node.clientWidth + 1) {
      const overflowX = window.getComputedStyle(node).overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

export type HorizontalSwipeOptions = {
  enabled?: () => boolean;
  canGoPrevious: () => boolean;
  canGoNext: () => boolean;
  distanceThreshold: (width: number) => number;
  ignorePopups?: boolean;
  ignoreHorizontalScroll?: boolean;
  edgeGuardPx?: number;
  slopPx?: number;
  velocityThreshold?: number;
  maxResistance?: number;
  getWidth?: () => number;
  onStart?: (direction: SwipeDirection) => void;
  onMove: (offset: number, dx: number, width: number) => void;
  onEnd: (commitDirection: SwipeDirection | 0, velocity: number, width: number) => void;
  onCancel: () => void;
};

export function attachHorizontalSwipe(
  container: HTMLElement,
  options: HorizontalSwipeOptions,
): () => void {
  const edgeGuardPx = options.edgeGuardPx ?? 20;
  const slopPx = options.slopPx ?? 10;

  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocity = 0;
  let axis: 'x' | 'y' | null = null;
  let canPrev = false;
  let canNext = false;
  let width = 0;
  let suppressClickUntil = 0;

  const detachWindow = () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
  };

  const reset = () => {
    detachWindow();
    pointerId = null;
    axis = null;
    velocity = 0;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) {
      return;
    }
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (axis === null) {
      if (Math.abs(dx) < slopPx && Math.abs(dy) < slopPx) {
        return;
      }
      if (Math.abs(dx) > Math.abs(dy) * 1.2) {
        const selection = window.getSelection()?.toString();
        if (selection) {
          reset();
          return;
        }
        axis = 'x';
        width = options.getWidth ? options.getWidth() : container.clientWidth || window.innerWidth;
        lastX = event.clientX;
        lastTime = performance.now();
        velocity = 0;
        options.onStart?.(dx < 0 ? -1 : 1);
      } else {
        axis = 'y';
        reset();
        return;
      }
    }

    const now = performance.now();
    const stepDx = event.clientX - lastX;
    if (stepDx !== 0) {
      velocity = computeVelocity(stepDx, now - lastTime);
      lastX = event.clientX;
      lastTime = now;
    }

    const offset = resolveSwipeOffset({
      dx,
      canGoPrevious: canPrev,
      canGoNext: canNext,
      maxResistance: options.maxResistance,
    });
    options.onMove(offset, dx, width);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) {
      return;
    }
    const wasDragging = axis === 'x';
    const dx = event.clientX - startX;
    const rested = performance.now() - lastTime > VELOCITY_STALE_MS;
    const releaseVelocity = rested ? 0 : velocity;
    const prevAllowed = canPrev;
    const nextAllowed = canNext;
    const dragWidth = width;
    reset();

    if (!wasDragging) {
      return;
    }
    suppressClickUntil = performance.now() + 120;
    const commit = shouldCommitSwipe({
      dx,
      velocity: releaseVelocity,
      distanceThreshold: options.distanceThreshold(dragWidth),
      velocityThreshold: options.velocityThreshold,
      canGoPrevious: prevAllowed,
      canGoNext: nextAllowed,
    });
    options.onEnd(commit, releaseVelocity, dragWidth);
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) {
      return;
    }
    const wasDragging = axis === 'x';
    reset();
    if (wasDragging) {
      suppressClickUntil = performance.now() + 120;
      options.onCancel();
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (pointerId !== null || !event.isPrimary) {
      return;
    }
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') {
      return;
    }
    if (options.enabled && !options.enabled()) {
      return;
    }
    if (
      edgeGuardPx > 0 &&
      (event.clientX < edgeGuardPx || event.clientX > window.innerWidth - edgeGuardPx)
    ) {
      return;
    }
    const target = event.target;
    if (!isElementNode(target)) {
      return;
    }
    if (target.closest(ALWAYS_IGNORE_SELECTOR)) {
      return;
    }
    if (options.ignorePopups && target.closest(POPUP_AND_CHROME_SELECTOR)) {
      return;
    }
    if (options.ignoreHorizontalScroll && hasHorizontalScrollAncestor(target, container)) {
      return;
    }

    const prev = options.canGoPrevious();
    const next = options.canGoNext();
    if (!prev && !next) {
      return;
    }

    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastTime = performance.now();
    velocity = 0;
    axis = null;
    canPrev = prev;
    canNext = next;

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });
  };

  const onClickCapture = (event: MouseEvent) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      suppressClickUntil = 0;
    }
  };

  container.addEventListener('pointerdown', onPointerDown, { passive: true });
  container.addEventListener('click', onClickCapture, true);

  return () => {
    const wasDragging = axis === 'x';
    reset();
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('click', onClickCapture, true);
    if (wasDragging) {
      options.onCancel();
    }
  };
}

export function animateElement(
  element: HTMLElement,
  keyframes: ReadonlyArray<Keyframe>,
  options: KeyframeAnimationOptions,
  onDone?: () => void,
): Animation | null {
  if (typeof element.animate !== 'function') {
    onDone?.();
    return null;
  }
  const animation = element.animate([...keyframes], options);
  animation.finished
    .then(() => {
      onDone?.();
    })
    .catch(() => {
      // Cancelled by a new gesture or route update.
    });
  return animation;
}
