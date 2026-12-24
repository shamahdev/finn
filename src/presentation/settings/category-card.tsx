import {
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/solid/accordion';
import { Button } from '@ui-sdk/solid/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { For, Show } from 'solid-js';

import type { CategoryTreeNode } from '../../domain/category/category-tree';
import type { CategoryView, createCategoriesViewModel } from '../categories/categories.view-model';
import {
  ChevronDownIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons';

type CategoriesViewModel = ReturnType<typeof createCategoriesViewModel>;

const describe = (node: CategoryTreeNode<CategoryView>) => {
  const count = node.children.length;
  return [
    node.category.hidden ? 'Hidden' : null,
    node.category.system ? 'System' : null,
    count === 0 ? 'No subcategories' : count === 1 ? '1 subcategory' : `${count} subcategories`,
  ]
    .filter((part) => part !== null)
    .join(' · ');
};

function ShowSwitch(props: { vm: CategoriesViewModel; category: CategoryView }) {
  return (
    <Switch
      aria-label={`Show ${props.category.name} in pickers`}
      checked={!props.category.hidden}
      disabled={props.vm.pending()}
      onCheckedChange={(shown) => void props.vm.setHidden(props.category, !shown)}
    >
      <SwitchThumb />
    </Switch>
  );
}

function CategoryMenu(props: {
  vm: CategoriesViewModel;
  category: CategoryView;
  hasChildren: boolean;
}) {
  const isParent = () => props.category.parentId === null;
  return (
    <Menu>
      <MenuTrigger
        aria-label={`Actions for ${props.category.name}`}
        disabled={props.vm.pending()}
        class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
      >
        <MoreHorizontalIcon class="size-4" />
      </MenuTrigger>
      <MenuContent align="end">
        <Show when={isParent()}>
          <MenuItem onSelect={() => props.vm.startAddSubcategory(props.category)}>
            <MenuItemIcon>
              <PlusIcon />
            </MenuItemIcon>
            Add subcategory
          </MenuItem>
        </Show>
        <Show when={!props.category.system}>
          <Show when={!props.hasChildren}>
            <MenuItem onSelect={() => props.vm.startMove(props.category)}>
              {isParent() ? 'Move under category' : 'Move'}
            </MenuItem>
          </Show>
          <MenuItem onSelect={() => props.vm.startRename(props.category)}>
            <MenuItemIcon>
              <PencilIcon />
            </MenuItemIcon>
            Rename
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            class="text-(--finn-danger)"
            onSelect={() => props.vm.startDelete(props.category)}
          >
            <MenuItemIcon>
              <TrashIcon />
            </MenuItemIcon>
            Delete
          </MenuItem>
        </Show>
      </MenuContent>
    </Menu>
  );
}

export function CategoryCard(props: {
  vm: CategoriesViewModel;
  node: CategoryTreeNode<CategoryView>;
}) {
  const category = () => props.node.category;
  const title = () => (
    <span
      class={[
        'flex min-w-0 flex-1 flex-col gap-0.5 text-start',
        { 'opacity-60': category().hidden },
      ]}
    >
      <span class="truncate text-sm font-semibold">{category().name}</span>
      <span class="truncate text-xs font-normal text-(--ui-muted-foreground)">
        {describe(props.node)}
      </span>
    </span>
  );

  return (
    <AccordionItem
      value={category().id}
      class="min-w-0 rounded-2xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs"
    >
      <div class="flex items-center gap-2 py-3 ps-4 pe-3">
        <Show
          when={props.node.children.length > 0}
          fallback={<h3 class="flex min-h-10 min-w-0 flex-1 items-center">{title()}</h3>}
        >
          <AccordionHeader class="min-w-0 flex-1">
            <AccordionTrigger class="group gap-2">
              {title()}
              <ChevronDownIcon class="size-4 shrink-0 text-(--ui-muted-foreground) transition-transform group-data-open:rotate-180" />
            </AccordionTrigger>
          </AccordionHeader>
        </Show>
        <ShowSwitch vm={props.vm} category={category()} />
        <CategoryMenu
          vm={props.vm}
          category={category()}
          hasChildren={props.node.children.length > 0}
        />
      </div>
      <Show when={props.node.children.length > 0}>
        <AccordionPanel class="pb-0 text-(--ui-foreground)">
          <ul class="flex flex-col divide-y divide-(--ui-border) border-t border-(--ui-border)">
            <For each={props.node.children} keyed={(child) => child.id}>
              {(child) => (
                <li class="flex min-h-12 items-center gap-2 py-1.5 ps-4 pe-3">
                  <span
                    class={[
                      'min-w-0 flex-1 truncate text-sm',
                      { 'opacity-60': child().hidden || category().hidden },
                    ]}
                  >
                    {child().name}
                  </span>
                  <ShowSwitch vm={props.vm} category={child()} />
                  <CategoryMenu vm={props.vm} category={child()} hasChildren={false} />
                </li>
              )}
            </For>
          </ul>
          <div class="border-t border-(--ui-border) p-2">
            <Button
              class="h-8 w-full justify-start rounded-xl border-0 bg-transparent px-2 text-xs text-(--ui-muted-foreground) shadow-none hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
              disabled={props.vm.pending()}
              onClick={() => props.vm.startAddSubcategory(category())}
            >
              <PlusIcon class="size-3.5" />
              Add subcategory
            </Button>
          </div>
        </AccordionPanel>
      </Show>
    </AccordionItem>
  );
}
