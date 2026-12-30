import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { toast } from '@ui-sdk/solid/toast';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import { statementImporterFor } from '../../domain/statement/statement-importers';
import { AccountBadge } from '../components/account-badge';
import { AccountCardSurface, accountBrandTheme } from '../components/account-card-theme';
import {
  ArrowDownLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CopyIcon,
  GripVerticalIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  TrashIcon,
  UploadIcon,
} from '../components/icons';
import { ImportMark } from '../components/import-mark';
import { usePrivacy } from '../components/privacy-context';
import {
  SWIPE_EASING,
  animateElement,
  isElementNode,
  prefersReducedMotion,
  rubberBand,
} from '../components/swipe';
import {
  CARD_HOVER_LIFT_PX,
  CARD_PEEK_PX,
  applyPersistentOrder,
  clampDragOffset,
  computePeekOffset,
  computeSiblingShift,
  computeTargetSlot,
  moveItem,
  stackDisplayOrder,
  visualToPersistentOrder,
} from './account-stack-order';
import type { AccountView } from './accounts.view-model';

const accountCardId = (id: string) => `account-card-${id}`;

// Cards in a stack share one colour, so a shadow above each marks its edge.
const stackedCardShadow = 'shadow-[0_-3px_10px_rgb(0_0_0/0.28)]';

const MOUSE_DRAG_THRESHOLD_PX = 6;
const HANDLE_DRAG_THRESHOLD_PX = 4;
const TOUCH_CANCEL_SCROLL_PX = 8;
const TOUCH_HOLD_MS = 220;
const FLIP_DURATION_MS = 240;
const SETTLE_DURATION_MS = 200;

const DRAG_IGNORE_SELECTOR = '[data-drag-ignore], [data-slot="menu-trigger"], [role="menu"]';
const OUTSIDE_IGNORE_SELECTOR = '[role="menu"], [data-slot="menu-content"], [role="dialog"]';

const copyAccountNumber = (event: MouseEvent, value: string) => {
  event.preventDefault();
  event.stopPropagation();
  void navigator.clipboard.writeText(value).then(
    () => toast.success('Account number copied'),
    () => toast.error('Could not copy account number'),
  );
};

export function AccountStack(props: {
  accounts: ReadonlyArray<AccountView>;
  isProtectedCash: (account: AccountView) => boolean;
  pending: boolean;
  onSelectDetail: (accountId: AccountView['id']) => void;
  onRecordTransaction: (account: AccountView) => void;
  onAdjustBalance: (account: AccountView) => void;
  onImportStatement: (account: AccountView) => void;
  onEditAccount: (account: AccountView) => void;
  onToggleDefault: (account: AccountView, kind: 'expense' | 'income') => void;
  onRemoveAccount: (account: AccountView) => void;
  onReorder: (
    orderedIds: ReadonlyArray<AccountView['id']>,
  ) => Promise<{ ok: boolean; message?: string }>;
}) {
  const privacy = usePrivacy();
  const [containerEl, setContainerEl] = createSignal<HTMLDivElement | undefined>();

  // Clicking a back card hovers it up in its own slot so the full card is visible.
  // It never moves the card to the front and never changes persistent order.
  const [peekedAccountId, setPeekedAccountId] = createSignal<string | null>(null);
  const [peekExpandGap, setPeekExpandGap] = createSignal(0);
  // Holds the dropped order immediately so the stack stays put while the server saves.
  const [optimisticOrder, setOptimisticOrder] = createSignal<ReadonlyArray<string> | null>(null);

  const persistentAccounts = createMemo(() =>
    applyPersistentOrder(props.accounts, optimisticOrder()),
  );
  const visualAccounts = createMemo(() => stackDisplayOrder(persistentAccounts()));
  const isStacked = () => visualAccounts().length > 1;

  const peekedIndex = createMemo(() => {
    const id = peekedAccountId();
    if (!id) {
      return -1;
    }
    const index = visualAccounts().findIndex((account) => account.id === id);
    return index >= 0 && index < visualAccounts().length - 1 ? index : -1;
  });

  // Drop optimisticOrder once the loader returns the saved order.
  createEffect(
    () => props.accounts.map((account) => account.id).join(','),
    (serverKey) => {
      const pendingOrder = optimisticOrder();
      if (!pendingOrder) {
        return;
      }
      if (pendingOrder.join(',') === serverKey) {
        setOptimisticOrder(null);
      }
    },
  );

  // Close peek when the peeked account is removed or becomes the front card.
  createEffect(peekedIndex, (index) => {
    if (index === -1 && peekedAccountId() !== null) {
      setPeekedAccountId(null);
      setPeekExpandGap(0);
    }
  });

  const clearPeek = () => {
    setPeekedAccountId(null);
    setPeekExpandGap(0);
  };

  const onDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      clearPeek();
    }
  };

  // Dismiss the peeked card when tapping outside the stack or pressing Escape.
  createEffect(
    () => (peekedIndex() >= 0 ? containerEl() : undefined),
    (container) => {
      if (!container) {
        return;
      }
      const onDocumentPointerDown = (event: PointerEvent) => {
        const target = event.target;
        if (!isElementNode(target)) {
          return;
        }
        if (container.contains(target) || target.closest(OUTSIDE_IGNORE_SELECTOR)) {
          return;
        }
        clearPeek();
      };
      document.addEventListener('pointerdown', onDocumentPointerDown);
      document.addEventListener('keydown', onDocumentKeyDown);
      return () => {
        document.removeEventListener('pointerdown', onDocumentPointerDown);
        document.removeEventListener('keydown', onDocumentKeyDown);
      };
    },
  );

  const itemElements = (): Array<HTMLElement> => {
    const container = containerEl();
    return container
      ? [...container.querySelectorAll<HTMLElement>(':scope > [data-account-id]')]
      : [];
  };

  const captureTops = (): Map<string, number> => {
    const tops = new Map<string, number>();
    for (const element of itemElements()) {
      const id = element.dataset.accountId;
      if (id) {
        tops.set(id, element.getBoundingClientRect().top);
      }
    }
    return tops;
  };

  const animateFlip = (
    beforeTops: ReadonlyMap<string, number>,
    options?: { readonly scaleFromById?: ReadonlyMap<string, number> },
  ) => {
    if (prefersReducedMotion()) {
      return;
    }
    requestAnimationFrame(() => {
      for (const element of itemElements()) {
        const id = element.dataset.accountId;
        if (!id) {
          continue;
        }
        const beforeTop = beforeTops.get(id);
        if (beforeTop === undefined) {
          continue;
        }
        const deltaY = beforeTop - element.getBoundingClientRect().top;
        const startScale = options?.scaleFromById?.get(id) ?? 1;
        if (Math.abs(deltaY) < 1 && Math.abs(startScale - 1) < 0.005) {
          continue;
        }
        animateElement(
          element,
          [
            { transform: `translate3d(0, ${deltaY}px, 0) scale(${startScale})` },
            { transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: FLIP_DURATION_MS, easing: SWIPE_EASING },
        );
      }
    });
  };

  const openPeek = (accountId: string) => {
    const container = containerEl();
    const element = container?.querySelector<HTMLElement>(`[data-account-id="${accountId}"]`);
    const cardHeight = element?.offsetHeight ?? 200;
    const gap = Math.max(0, Math.round(cardHeight - CARD_PEEK_PX + 8));
    setPeekExpandGap(gap);
    setPeekedAccountId(accountId);
  };

  const handleCardPress = (accountId: AccountView['id'], isFront: boolean, isPeeked: boolean) => {
    if (isFront || isPeeked) {
      if (isFront) {
        clearPeek();
      }
      props.onSelectDetail(accountId);
      return;
    }
    openPeek(accountId);
  };

  const commitReorder = (
    nextVisualIds: ReadonlyArray<AccountView['id']>,
    beforeTopsOverride?: ReadonlyMap<string, number>,
    scaleFromById?: ReadonlyMap<string, number>,
  ) => {
    const previousOrder = optimisticOrder();
    const beforeTops = beforeTopsOverride ?? captureTops();
    const nextPersistentIds = visualToPersistentOrder(nextVisualIds);

    clearPeek();
    setOptimisticOrder(nextPersistentIds);
    animateFlip(beforeTops, { scaleFromById });

    void props.onReorder(nextPersistentIds).then(
      (result) => {
        if (!result.ok) {
          const rollbackTops = captureTops();
          setOptimisticOrder(previousOrder);
          animateFlip(rollbackTops);
          toast.error(result.message ?? 'Could not save account order');
        }
      },
      () => {
        const rollbackTops = captureTops();
        setOptimisticOrder(previousOrder);
        animateFlip(rollbackTops);
        toast.error('Could not save account order');
      },
    );
  };

  createEffect(containerEl, (container) => {
    if (!container) {
      return;
    }

    let pointerId: number | null = null;
    let pointerType = '';
    let fromHandle = false;
    let startX = 0;
    let startY = 0;
    let currentDy = 0;
    let fromIndex = -1;
    let targetIndex = -1;
    let draggedElement: HTMLElement | null = null;
    let snapshotElements: Array<HTMLElement> = [];
    let snapshotIds: Array<AccountView['id']> = [];
    let active = false;
    let fromHold = false;
    let hasMovedAfterPickup = false;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressClickUntil = 0;

    const clearHoldTimer = () => {
      if (holdTimer !== undefined) {
        clearTimeout(holdTimer);
        holdTimer = undefined;
      }
    };

    const clearDragVisuals = () => {
      delete container.dataset.stackDragging;
      for (const element of snapshotElements) {
        delete element.dataset.dragging;
        delete element.dataset.dragPickup;
        element.style.transform = '';
      }
    };

    const updateSiblingShifts = (nextTarget: number) => {
      targetIndex = nextTarget;
      for (let i = 0; i < snapshotElements.length; i++) {
        if (i === fromIndex) {
          continue;
        }
        const shift = computeSiblingShift(i, fromIndex, targetIndex, CARD_PEEK_PX);
        snapshotElements[i].style.transform = shift === 0 ? '' : `translate3d(0, ${shift}px, 0)`;
      }
    };

    const applyDraggedTransform = (rawDy: number) => {
      if (!draggedElement) {
        return;
      }
      if (!hasMovedAfterPickup && Math.abs(rawDy) >= 2) {
        hasMovedAfterPickup = true;
        delete draggedElement.dataset.dragPickup;
      }
      const clampedDy = clampDragOffset(
        rawDy,
        fromIndex,
        snapshotElements.length,
        CARD_PEEK_PX,
        (overshoot) => rubberBand(overshoot, 42),
      );
      currentDy = clampedDy;
      const scale = prefersReducedMotion() ? 1 : 1.02;
      draggedElement.style.transform = `translate3d(0, ${clampedDy}px, 0) scale(${scale})`;
      const nextTarget = computeTargetSlot(fromIndex, rawDy, CARD_PEEK_PX, snapshotElements.length);
      if (nextTarget !== targetIndex) {
        updateSiblingShifts(nextTarget);
      }
    };

    const activateDrag = (id: number, pickedUpByHold = false) => {
      if (!draggedElement || active) {
        return;
      }
      active = true;
      fromHold = pickedUpByHold;
      hasMovedAfterPickup = !pickedUpByHold;
      clearHoldTimer();
      clearPeek();
      container.dataset.stackDragging = 'true';
      draggedElement.dataset.dragging = 'true';
      const scale = prefersReducedMotion() ? 1 : 1.02;
      if (pickedUpByHold) {
        draggedElement.dataset.dragPickup = 'true';
      }
      draggedElement.style.transform = `translate3d(0, ${currentDy}px, 0) scale(${scale})`;
      suppressClickUntil = performance.now() + 600;
      if (!pickedUpByHold && pointerType === 'mouse') {
        try {
          container.setPointerCapture(id);
        } catch {
          // Synthetic or cancelled pointer events may not allow capture.
        }
      }
    };

    const finishListeners = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    };

    const releaseState = () => {
      clearHoldTimer();
      finishListeners();
      if (pointerId !== null) {
        try {
          if (container.hasPointerCapture(pointerId)) {
            container.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore if already released.
        }
      }
      pointerId = null;
      draggedElement = null;
      snapshotElements = [];
      snapshotIds = [];
      fromIndex = -1;
      targetIndex = -1;
      currentDy = 0;
      active = false;
      fromHold = false;
      hasMovedAfterPickup = false;
    };

    const settleInPlace = () => {
      const elements = snapshotElements;
      const dragged = draggedElement;
      const releasedDy = currentDy;
      const wasActive = active;
      delete container.dataset.stackDragging;
      for (let i = 0; i < elements.length; i++) {
        const element = elements[i];
        delete element.dataset.dragging;
        delete element.dataset.dragPickup;
        const startTransform = element.style.transform;
        element.style.transform = '';
        if (
          !prefersReducedMotion() &&
          startTransform &&
          (wasActive || element !== dragged || Math.abs(releasedDy) > 0.5)
        ) {
          animateElement(
            element,
            [{ transform: startTransform }, { transform: 'translate3d(0, 0, 0) scale(1)' }],
            { duration: SETTLE_DURATION_MS, easing: SWIPE_EASING },
          );
        }
      }
      releaseState();
    };

    const cancelDrag = () => {
      if (!active) {
        clearDragVisuals();
        releaseState();
        return;
      }
      settleInPlace();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (pointerId !== event.pointerId || !draggedElement) {
        return;
      }
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;

      if (!active) {
        const isTouchLike = pointerType === 'touch' || pointerType === 'pen';
        if (isTouchLike && !fromHandle) {
          if (Math.hypot(dx, dy) >= TOUCH_CANCEL_SCROLL_PX) {
            cancelDrag();
          }
          return;
        }
        const threshold = fromHandle ? HANDLE_DRAG_THRESHOLD_PX : MOUSE_DRAG_THRESHOLD_PX;
        if (Math.abs(dy) < threshold && Math.abs(dx) < threshold) {
          return;
        }
        activateDrag(event.pointerId, false);
      }

      if (event.cancelable) {
        event.preventDefault();
      }
      applyDraggedTransform(dy);
    };

    const onPointerUp = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) {
        return;
      }
      if (!active) {
        if (fromHandle) {
          suppressClickUntil = performance.now() + 400;
        }
        clearDragVisuals();
        releaseState();
        return;
      }

      suppressClickUntil = performance.now() + 600;
      const nextIds =
        targetIndex !== fromIndex ? moveItem(snapshotIds, fromIndex, targetIndex) : null;

      if (!nextIds) {
        settleInPlace();
        return;
      }

      const draggedId = snapshotIds[fromIndex];
      const beforeTops = captureTops();
      const scaleFrom = new Map<string, number>();
      if (draggedId && !prefersReducedMotion()) {
        scaleFrom.set(draggedId, 1.02);
      }
      clearDragVisuals();
      releaseState();
      commitReorder(nextIds, beforeTops, scaleFrom);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) {
        return;
      }
      cancelDrag();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && active) {
        event.preventDefault();
        cancelDrag();
      }
    };

    // WebKit/iOS Safari ignores pointermove.preventDefault() for gestures that began
    // on a touch-action: pan-y surface. Blocking touchmove non-passively once drag
    // activates (or from the grip handle) keeps scrolling locked during drag.
    const onTouchMove = (event: TouchEvent) => {
      if (!event.cancelable) {
        return;
      }
      if (active || fromHold || (fromHandle && pointerId !== null)) {
        event.preventDefault();
      }
    };

    const onContextMenu = (event: Event) => {
      if (active || (pointerId !== null && (pointerType === 'touch' || pointerType === 'pen'))) {
        event.preventDefault();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (pointerId !== null || !event.isPrimary) {
        return;
      }
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }
      const currentAccounts = visualAccounts();
      if (currentAccounts.length <= 1) {
        return;
      }
      const target = event.target;
      if (!isElementNode(target)) {
        return;
      }
      if (target.closest(DRAG_IGNORE_SELECTOR)) {
        return;
      }
      const item = target.closest<HTMLElement>('[data-account-id]');
      if (!item || item.parentElement !== container) {
        return;
      }
      const elements = itemElements();
      const index = elements.indexOf(item);
      if (index === -1) {
        return;
      }

      pointerId = event.pointerId;
      pointerType = event.pointerType;
      fromHandle = target.closest('[data-drag-handle]') !== null;
      startX = event.clientX;
      startY = event.clientY;
      currentDy = 0;
      fromIndex = index;
      targetIndex = index;
      draggedElement = item;
      snapshotElements = elements;
      snapshotIds = currentAccounts.map((account) => account.id);
      active = false;
      fromHold = false;
      hasMovedAfterPickup = false;

      if ((pointerType === 'touch' || pointerType === 'pen') && !fromHandle) {
        holdTimer = setTimeout(() => {
          holdTimer = undefined;
          if (pointerId === null || !draggedElement || active) {
            return;
          }
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(10);
          }
          activateDrag(pointerId, true);
        }, TOUCH_HOLD_MS);
      }

      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
      window.addEventListener('pointercancel', onPointerCancel, { passive: true });
      window.addEventListener('keydown', onKeyDown);
    };

    const onClickCapture = (event: MouseEvent) => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
        suppressClickUntil = 0;
      }
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('contextmenu', onContextMenu);
    container.addEventListener('click', onClickCapture, true);

    return () => {
      clearHoldTimer();
      clearDragVisuals();
      releaseState();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('contextmenu', onContextMenu);
      container.removeEventListener('click', onClickCapture, true);
    };
  });

  const handleStackKeyDown = (event: KeyboardEvent) => {
    const container = containerEl();
    if (!container || !event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
      return;
    }
    const target = event.target;
    if (!isElementNode(target)) {
      return;
    }
    const item = target.closest<HTMLElement>('[data-account-id]');
    if (!item || item.parentElement !== container) {
      return;
    }
    const accounts = visualAccounts();
    if (accounts.length <= 1) {
      return;
    }
    const accountId = item.dataset.accountId;
    if (!accountId) {
      return;
    }
    const fromIndex = accounts.findIndex((account) => account.id === accountId);
    if (fromIndex === -1) {
      return;
    }
    const toIndex = event.key === 'ArrowUp' ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= accounts.length) {
      return;
    }
    event.preventDefault();
    const nextIds = moveItem(
      accounts.map((account) => account.id),
      fromIndex,
      toIndex,
    );
    commitReorder(nextIds);
    requestAnimationFrame(() =>
      document.getElementById(accountCardId(accountId))?.focus({ preventScroll: true }),
    );
  };

  return (
    <div
      ref={setContainerEl}
      data-swipe-ignore
      onKeyDown={handleStackKeyDown}
      style={{ 'padding-bottom': peekedIndex() >= 0 ? `${peekExpandGap()}px` : undefined }}
      class="account-stack min-w-0"
    >
      <For each={visualAccounts()}>
        {(account, index) => {
          const isFront = () => index() === visualAccounts().length - 1;
          const isFirst = () => index() === 0;
          const isPeeked = () => peekedIndex() === index();
          const isFullyVisible = () => isFront() || isPeeked();
          const theme = () => accountBrandTheme(account.preset, account.color);
          const isDark = () => theme().ink === 'dark';
          const pillClass = () =>
            isDark() ? 'bg-black/10 text-[#191815]' : 'bg-white/18 text-white';
          const mutedTextClass = () => (isDark() ? 'text-[#191815]/75' : 'text-white/80');
          const menuTriggerClass = () =>
            isDark()
              ? '-me-1.5 flex size-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#191815]/75 hover:bg-black/10 hover:text-[#191815]'
              : '-me-1.5 flex size-9 items-center justify-center rounded-full border-0 bg-transparent p-0 text-white/80 hover:bg-white/15 hover:text-white';
          const protectedCash = () => props.isProtectedCash(account);

          const itemTransform = () => {
            const offset = computePeekOffset(
              index(),
              peekedIndex(),
              visualAccounts().length,
              peekExpandGap(),
              CARD_HOVER_LIFT_PX,
            );
            if (isPeeked()) {
              const scale = prefersReducedMotion() ? 1 : 1.015;
              return `translate3d(0, ${offset}px, 0) scale(${scale})`;
            }
            return offset === 0 ? undefined : `translate3d(0, ${offset}px, 0)`;
          };

          return (
            <div
              data-account-id={account.id}
              data-front={isFront() ? 'true' : 'false'}
              data-peeked={isPeeked() ? 'true' : 'false'}
              data-single={isStacked() ? undefined : 'true'}
              style={{
                'margin-top': `${index() * CARD_PEEK_PX}px`,
                transform: itemTransform(),
              }}
              class="account-stack-item"
            >
              <article class="relative min-w-0">
                <AccountCardSurface
                  preset={account.preset}
                  color={account.color}
                  class={`account-stack-card p-4 ${isFirst() ? 'shadow-none' : stackedCardShadow}`}
                >
                  <button
                    type="button"
                    id={accountCardId(account.id)}
                    aria-label={
                      isFullyVisible()
                        ? `View ${account.name} details`
                        : `Peek ${account.name} card`
                    }
                    aria-expanded={isFront() ? undefined : isPeeked() ? 'true' : 'false'}
                    onClick={() => handleCardPress(account.id, isFront(), isPeeked())}
                    class="absolute -inset-4 z-0 rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current"
                  />
                  <div class="pointer-events-none relative z-10 flex items-start justify-between gap-2">
                    <div class="flex min-w-0 items-center gap-2.5">
                      <AccountBadge
                        preset={account.preset}
                        icon={account.icon}
                        color={account.color}
                        size="lg"
                        onCard
                      />
                      <div class="flex min-w-0 flex-col">
                        <span class="flex min-w-0 items-center gap-1 text-sm font-semibold tracking-tight">
                          <span class="truncate">{account.name}</span>
                          <ImportMark account={account} class={mutedTextClass()} />
                        </span>
                        <span class={`truncate text-[11px] ${mutedTextClass()}`}>
                          {account.label ?? theme().tagline}
                        </span>
                      </div>
                    </div>
                    <div class="relative flex h-10 shrink-0 items-center justify-end">
                      <div
                        class={`account-stack-peek-balance flex items-center gap-1.5 ${
                          isFullyVisible()
                            ? 'pointer-events-none absolute end-0 top-1/2 -translate-y-1/2 opacity-0'
                            : 'opacity-100'
                        }`}
                      >
                        <span class="money text-sm">
                          {privacy.money(account.balance, account.currency)}
                        </span>
                        <Show when={isStacked()}>
                          <span
                            data-drag-handle
                            aria-hidden="true"
                            title="Drag to reorder"
                            class={`account-stack-handle -me-2 inline-flex size-8 items-center justify-center rounded-full opacity-45 transition-opacity ${
                              isFullyVisible() ? 'pointer-events-none' : 'pointer-events-auto'
                            } ${isDark() ? 'text-[#191815]' : 'text-white'}`}
                          >
                            <GripVerticalIcon class="size-3.5" />
                          </span>
                        </Show>
                      </div>
                      <div
                        class={`account-stack-full-controls flex items-center gap-1.5 ${
                          isFullyVisible()
                            ? 'pointer-events-auto opacity-100'
                            : 'pointer-events-none absolute end-0 top-1/2 -translate-y-1/2 opacity-0'
                        }`}
                      >
                        <span
                          class={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillClass()}`}
                        >
                          {account.currency}
                        </span>
                        <Show when={isStacked()}>
                          <span
                            data-drag-handle
                            aria-hidden="true"
                            title="Drag to reorder"
                            class={`account-stack-handle inline-flex size-8 items-center justify-center rounded-full opacity-45 transition-opacity ${
                              isDark() ? 'text-[#191815]' : 'text-white'
                            }`}
                          >
                            <GripVerticalIcon class="size-3.5" />
                          </span>
                        </Show>
                        <Menu>
                          <MenuTrigger
                            aria-label={`Actions for ${account.name}`}
                            disabled={props.pending || !isFullyVisible()}
                            tabindex={isFullyVisible() ? undefined : -1}
                            class={`relative z-10 ${menuTriggerClass()}`}
                          >
                            <MoreHorizontalIcon class="size-4" />
                          </MenuTrigger>
                          <MenuContent align="end">
                            <MenuItem onSelect={() => props.onSelectDetail(account.id)}>
                              <MenuItemIcon>
                                <ArrowRightIcon />
                              </MenuItemIcon>
                              Card details
                            </MenuItem>
                            <MenuSeparator />
                            <MenuItem onSelect={() => props.onRecordTransaction(account)}>
                              <MenuItemIcon>
                                <PlusIcon />
                              </MenuItemIcon>
                              Record transaction
                            </MenuItem>
                            <MenuItem onSelect={() => props.onAdjustBalance(account)}>
                              <MenuItemIcon>
                                <SlidersHorizontalIcon />
                              </MenuItemIcon>
                              Adjust balance
                            </MenuItem>
                            <Show when={statementImporterFor(account)}>
                              <MenuItem onSelect={() => props.onImportStatement(account)}>
                                <MenuItemIcon>
                                  <UploadIcon />
                                </MenuItemIcon>
                                Import history
                              </MenuItem>
                            </Show>
                            <MenuItem onSelect={() => props.onEditAccount(account)}>
                              <MenuItemIcon>
                                <PencilIcon />
                              </MenuItemIcon>
                              Edit account
                            </MenuItem>
                            <MenuSeparator />
                            <MenuItem onSelect={() => props.onToggleDefault(account, 'expense')}>
                              <MenuItemIcon>
                                <ArrowUpRightIcon />
                              </MenuItemIcon>
                              {account.isDefaultExpense
                                ? 'Remove default expense'
                                : 'Set as default expense'}
                            </MenuItem>
                            <MenuItem onSelect={() => props.onToggleDefault(account, 'income')}>
                              <MenuItemIcon>
                                <ArrowDownLeftIcon />
                              </MenuItemIcon>
                              {account.isDefaultIncome
                                ? 'Remove default income'
                                : 'Set as default income'}
                            </MenuItem>
                            <Show when={!protectedCash()}>
                              <MenuSeparator />
                              <MenuItem
                                class="text-(--finn-danger)"
                                onSelect={() => props.onRemoveAccount(account)}
                              >
                                <MenuItemIcon>
                                  <TrashIcon />
                                </MenuItemIcon>
                                Archive or delete
                              </MenuItem>
                            </Show>
                          </MenuContent>
                        </Menu>
                      </div>
                    </div>
                  </div>
                  <div
                    class={`account-stack-body pointer-events-none relative z-10 flex flex-col gap-1.5 ${
                      isFullyVisible() ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <span class="money truncate text-xl tracking-tight sm:text-2xl">
                      {privacy.money(account.balance, account.currency)}
                    </span>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <Show when={account.accountNumber}>
                        {(num) => (
                          <button
                            type="button"
                            data-drag-ignore
                            tabindex={isFullyVisible() ? undefined : -1}
                            onClick={(event) => copyAccountNumber(event, num())}
                            aria-label={`Copy ${account.name} account number`}
                            title="Copy account number"
                            class={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] tracking-wider tabular-nums transition-colors ${
                              isFullyVisible() ? 'pointer-events-auto' : 'pointer-events-none'
                            } ${pillClass()}`}
                          >
                            <span>{privacy.accountNumber(num())}</span>
                            <CopyIcon class="size-3 opacity-80" />
                          </button>
                        )}
                      </Show>
                      <Show when={account.isDefaultExpense || account.isDefaultIncome}>
                        <div class="flex flex-wrap items-center gap-1">
                          <Show when={account.isDefaultExpense}>
                            <span
                              class={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                            >
                              Default expense
                            </span>
                          </Show>
                          <Show when={account.isDefaultIncome}>
                            <span
                              class={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillClass()}`}
                            >
                              Default income
                            </span>
                          </Show>
                        </div>
                      </Show>
                    </div>
                  </div>
                </AccountCardSurface>
              </article>
            </div>
          );
        }}
      </For>
    </div>
  );
}
