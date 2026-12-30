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
  DEFAULT_STRIP_STEP,
  applyPersistentOrder,
  clampDragOffset,
  computeSiblingShift,
  computeTargetSlot,
  moveItem,
  stackDisplayOrder,
  visualToPersistentOrder,
} from './account-stack-order';
import type { AccountView } from './accounts.view-model';

const accountCardId = (id: string) => `account-card-${id}`;
const accountStripId = (id: string) => `account-strip-${id}`;

// Cards in a stack share one colour, so a shadow above each marks its edge.
const stackedCardShadow = 'shadow-[0_-3px_10px_rgb(0_0_0/0.28)]';

const MOUSE_DRAG_THRESHOLD_PX = 6;
const HANDLE_DRAG_THRESHOLD_PX = 4;
const TOUCH_CANCEL_SCROLL_PX = 8;
const TOUCH_HOLD_MS = 220;
const FLIP_DURATION_MS = 240;
const SETTLE_DURATION_MS = 200;

const DRAG_IGNORE_SELECTOR = '[data-drag-ignore], [data-slot="menu-trigger"], [role="menu"]';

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

  // Clicking a back strip only changes which card peeks in front for this visit.
  // It never changes persistent account order.
  const [frontAccountId, setFrontAccountId] = createSignal<string | null>(null);
  // Holds the dropped order immediately so the stack stays put while the server saves.
  const [optimisticOrder, setOptimisticOrder] = createSignal<ReadonlyArray<string> | null>(null);

  const persistentAccounts = createMemo(() =>
    applyPersistentOrder(props.accounts, optimisticOrder()),
  );
  const visualAccounts = createMemo(() =>
    stackDisplayOrder(persistentAccounts(), frontAccountId()),
  );
  const isStacked = () => visualAccounts().length > 1;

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

  const animateFlip = (beforeTops: ReadonlyMap<string, number>) => {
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
        if (Math.abs(deltaY) < 1) {
          continue;
        }
        animateElement(
          element,
          [{ transform: `translate3d(0, ${deltaY}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          { duration: FLIP_DURATION_MS, easing: SWIPE_EASING },
        );
      }
    });
  };

  const bringToFront = (accountId: string) => {
    const beforeTops = captureTops();
    setFrontAccountId(accountId);
    animateFlip(beforeTops);
    // The pressed strip is replaced by the front card, so keep focus on that account.
    requestAnimationFrame(() =>
      document.getElementById(accountCardId(accountId))?.focus({ preventScroll: true }),
    );
  };

  const commitReorder = (
    nextVisualIds: ReadonlyArray<AccountView['id']>,
    beforeTopsOverride?: ReadonlyMap<string, number>,
  ) => {
    const previousOrder = optimisticOrder();
    const previousFront = frontAccountId();
    const beforeTops = beforeTopsOverride ?? captureTops();
    const nextPersistentIds = visualToPersistentOrder(nextVisualIds);
    const newFrontId = nextVisualIds.at(-1) ?? null;

    setOptimisticOrder(nextPersistentIds);
    setFrontAccountId(newFrontId);
    animateFlip(beforeTops);

    void props.onReorder(nextPersistentIds).then(
      (result) => {
        if (!result.ok) {
          const rollbackTops = captureTops();
          setOptimisticOrder(previousOrder);
          setFrontAccountId(previousFront);
          animateFlip(rollbackTops);
          toast.error(result.message ?? 'Could not save account order');
        }
      },
      () => {
        const rollbackTops = captureTops();
        setOptimisticOrder(previousOrder);
        setFrontAccountId(previousFront);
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
    let stripStep = DEFAULT_STRIP_STEP;
    let draggedElement: HTMLElement | null = null;
    let snapshotElements: Array<HTMLElement> = [];
    let snapshotIds: Array<AccountView['id']> = [];
    let active = false;
    let armed = false;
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
        delete element.dataset.dragArmed;
        element.style.transform = '';
      }
    };

    const updateSiblingShifts = (nextTarget: number) => {
      targetIndex = nextTarget;
      for (let i = 0; i < snapshotElements.length; i++) {
        if (i === fromIndex) {
          continue;
        }
        const shift = computeSiblingShift(i, fromIndex, targetIndex, stripStep);
        snapshotElements[i].style.transform = shift === 0 ? '' : `translate3d(0, ${shift}px, 0)`;
      }
    };

    const applyDraggedTransform = (rawDy: number) => {
      if (!draggedElement) {
        return;
      }
      const clampedDy = clampDragOffset(
        rawDy,
        fromIndex,
        snapshotElements.length,
        stripStep,
        (overshoot) => rubberBand(overshoot, 42),
      );
      currentDy = clampedDy;
      const scale = prefersReducedMotion() ? 1 : 1.02;
      draggedElement.style.transform = `translate3d(0, ${clampedDy}px, 0) scale(${scale})`;
      const nextTarget = computeTargetSlot(fromIndex, rawDy, stripStep, snapshotElements.length);
      if (nextTarget !== targetIndex) {
        updateSiblingShifts(nextTarget);
      }
    };

    const activateDrag = (id: number) => {
      if (!draggedElement || active) {
        return;
      }
      active = true;
      armed = false;
      clearHoldTimer();
      delete draggedElement.dataset.dragArmed;
      container.dataset.stackDragging = 'true';
      draggedElement.dataset.dragging = 'true';
      suppressClickUntil = performance.now() + 500;
      try {
        container.setPointerCapture(id);
      } catch {
        // Synthetic or cancelled pointer events may not allow capture.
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
      armed = false;
    };

    const settleInPlace = () => {
      const elements = snapshotElements;
      const dragged = draggedElement;
      const releasedDy = currentDy;
      delete container.dataset.stackDragging;
      if (dragged) {
        delete dragged.dataset.dragArmed;
      }
      for (let i = 0; i < elements.length; i++) {
        const element = elements[i];
        delete element.dataset.dragging;
        const startTransform = element.style.transform;
        element.style.transform = '';
        if (
          !prefersReducedMotion() &&
          startTransform &&
          (element !== dragged || Math.abs(releasedDy) > 0.5)
        ) {
          animateElement(
            element,
            [{ transform: startTransform }, { transform: 'translate3d(0, 0, 0)' }],
            { duration: SETTLE_DURATION_MS, easing: SWIPE_EASING },
          );
        }
      }
      releaseState();
    };

    const cancelDrag = () => {
      if (!active && !armed) {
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
        if (isTouchLike && !fromHandle && !armed) {
          if (Math.hypot(dx, dy) >= TOUCH_CANCEL_SCROLL_PX) {
            cancelDrag();
          }
          return;
        }
        const threshold = fromHandle ? HANDLE_DRAG_THRESHOLD_PX : MOUSE_DRAG_THRESHOLD_PX;
        if (Math.abs(dy) < threshold && Math.abs(dx) < threshold) {
          return;
        }
        activateDrag(event.pointerId);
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
        if (armed) {
          suppressClickUntil = performance.now() + 300;
        }
        clearDragVisuals();
        releaseState();
        return;
      }

      suppressClickUntil = performance.now() + 500;
      const nextIds =
        targetIndex !== fromIndex ? moveItem(snapshotIds, fromIndex, targetIndex) : null;

      if (!nextIds) {
        settleInPlace();
        return;
      }

      const beforeTops = captureTops();
      clearDragVisuals();
      releaseState();
      commitReorder(nextIds, beforeTops);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) {
        return;
      }
      cancelDrag();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && (active || armed)) {
        event.preventDefault();
        cancelDrag();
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

      const firstRect = elements[0]?.getBoundingClientRect();
      const secondRect = elements[1]?.getBoundingClientRect();
      const measuredStep =
        firstRect && secondRect ? secondRect.top - firstRect.top : DEFAULT_STRIP_STEP;

      pointerId = event.pointerId;
      pointerType = event.pointerType;
      fromHandle = target.closest('[data-drag-handle]') !== null;
      startX = event.clientX;
      startY = event.clientY;
      currentDy = 0;
      fromIndex = index;
      targetIndex = index;
      stripStep = measuredStep > 20 ? measuredStep : DEFAULT_STRIP_STEP;
      draggedElement = item;
      snapshotElements = elements;
      snapshotIds = currentAccounts.map((account) => account.id);
      active = false;
      armed = false;

      if ((pointerType === 'touch' || pointerType === 'pen') && !fromHandle) {
        holdTimer = setTimeout(() => {
          holdTimer = undefined;
          if (pointerId === null || !draggedElement || active) {
            return;
          }
          armed = true;
          draggedElement.dataset.dragArmed = 'true';
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(10);
          }
          activateDrag(pointerId);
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
    container.addEventListener('click', onClickCapture, true);

    return () => {
      clearHoldTimer();
      clearDragVisuals();
      releaseState();
      container.removeEventListener('pointerdown', onPointerDown);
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
    requestAnimationFrame(() => {
      const focusId =
        toIndex === nextIds.length - 1 ? accountCardId(accountId) : accountStripId(accountId);
      document.getElementById(focusId)?.focus({ preventScroll: true });
    });
  };

  return (
    <div
      ref={setContainerEl}
      onKeyDown={handleStackKeyDown}
      class="account-stack flex min-w-0 flex-col"
    >
      <For each={visualAccounts()}>
        {(account, index) => {
          const isFront = () => index() === visualAccounts().length - 1;
          const isFirst = () => index() === 0;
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

          return (
            <div
              data-account-id={account.id}
              class={`account-stack-item ${isFront() ? '' : '-mb-5'}`}
            >
              <Show
                when={isFront()}
                fallback={
                  <button
                    type="button"
                    id={accountStripId(account.id)}
                    aria-label={`Bring ${account.name} to the front`}
                    onClick={() => bringToFront(account.id)}
                    style={{ 'background-color': theme().background }}
                    class={`account-stack-strip flex h-19 w-full items-start justify-between gap-2 rounded-2xl border-0 px-4 pt-2.5 text-start ring-1 ring-inset focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current ${
                      isFirst() ? 'shadow-none' : stackedCardShadow
                    } ${isDark() ? 'text-[#191815] ring-black/10' : 'text-white ring-white/15'}`}
                  >
                    <span class="flex min-w-0 items-center gap-2">
                      <AccountBadge
                        preset={account.preset}
                        icon={account.icon}
                        color={account.color}
                        size="md"
                        onCard
                      />
                      <span class="truncate text-sm font-semibold tracking-tight">
                        {account.label ? `${account.name} · ${account.label}` : account.name}
                      </span>
                      <ImportMark account={account} class="opacity-75" />
                    </span>
                    <span class="flex h-9 shrink-0 items-center gap-1">
                      <span class="money text-sm">
                        {privacy.money(account.balance, account.currency)}
                      </span>
                      <span
                        data-drag-handle
                        aria-hidden="true"
                        title="Drag to reorder"
                        class={`account-stack-handle -me-2 inline-flex size-7 items-center justify-center rounded-full opacity-45 transition-opacity ${
                          isDark() ? 'text-[#191815]' : 'text-white'
                        }`}
                      >
                        <GripVerticalIcon class="size-3.5" />
                      </span>
                    </span>
                  </button>
                }
              >
                <article class="relative min-w-0">
                  <AccountCardSurface
                    preset={account.preset}
                    color={account.color}
                    class={`account-stack-front p-4 ${
                      isStacked() ? stackedCardShadow : 'account-stack-front-single'
                    }`}
                  >
                    <button
                      type="button"
                      id={accountCardId(account.id)}
                      aria-label={`View ${account.name} details`}
                      onClick={() => props.onSelectDetail(account.id)}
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
                      <div class="pointer-events-auto flex shrink-0 items-center gap-0.5">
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
                            disabled={props.pending}
                            class={menuTriggerClass()}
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
                    <div class="pointer-events-none relative z-10 flex flex-col gap-1.5">
                      <span class="money truncate text-xl tracking-tight sm:text-2xl">
                        {privacy.money(account.balance, account.currency)}
                      </span>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <Show when={account.accountNumber}>
                          {(num) => (
                            <button
                              type="button"
                              data-drag-ignore
                              onClick={(event) => copyAccountNumber(event, num())}
                              aria-label={`Copy ${account.name} account number`}
                              title="Copy account number"
                              class={`pointer-events-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] tracking-wider tabular-nums transition-colors ${pillClass()}`}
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
              </Show>
            </div>
          );
        }}
      </For>
    </div>
  );
}
