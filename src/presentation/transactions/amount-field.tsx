import { Field, FieldControl, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import {
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuEmpty,
  TriggerMenuInput,
  TriggerMenuItem,
  TriggerMenuList,
  TriggerMenuStatus,
  createTriggerMenuController,
} from '@ui-sdk/solid/trigger-menu';
import { For, Show, createMemo, createSignal, untrack } from 'solid-js';

import { formatMoney, formatMoneyTyping, parseMoneyText } from '../../domain/money/amounts';
import { usePrivacy } from '../components/privacy-context';
import type { TemplateView, TransactionFormViewModel } from './transactions.view-model';

const isTemplateQuery = (text: string) => text.startsWith('@');

// Long amounts step down in size inside a fixed height, so nothing moves.
const textSize = (length: number) => {
  if (length <= 10) {
    return 'text-5xl';
  }
  return length <= 14 ? 'text-4xl' : 'text-2xl';
};

// Replaces the text as typing would, so the menu reads it again.
const typeIn = (element: HTMLInputElement | HTMLTextAreaElement, text: string) => {
  element.value = text;
  element.setSelectionRange(text.length, text.length);
  element.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
};

// The amount as one large input. A new Transaction can also start from a
// Template: "@" lists them, and choosing one fills in the form.
export function AmountField(props: { vm: TransactionFormViewModel; label: string }) {
  const privacy = usePrivacy();
  const vm = () => props.vm;
  const canUseTemplates = () => vm().editing() === 'new';
  const currency = () => vm().currencyOf(vm().accountId());
  const menu = createTriggerMenuController();
  const [box, setBox] = createSignal<HTMLDivElement | null>(null);
  const input = () => box()?.querySelector('input');

  const amountText = () => {
    const amount = vm().amount();
    return amount === null ? '' : formatMoney(amount, currency());
  };
  // Starts again from the stored amount when the form opens, a Template fills
  // it in, or the Account's currency changes.
  const source = createMemo(() => ({ currency: currency(), prefill: vm().prefill() }));
  const [text, setText] = createSignal(() => {
    source();
    return untrack(amountText);
  });

  const show = (next: string) => {
    input()?.setCustomValidity(isTemplateQuery(next) ? 'Choose a template' : '');
    setText(next);
  };

  const type = (event: InputEvent & { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => {
    const element = event.currentTarget;
    if (event.isComposing) {
      return;
    }
    const at = canUseTemplates() ? element.value.indexOf('@') : -1;
    if (at === 0) {
      show(element.value);
      return;
    }
    if (at > 0) {
      // "@" replaces the amount typed so far.
      typeIn(element, element.value.slice(at));
      return;
    }
    // The kind says which way the money goes, so the amount has no sign.
    const next = formatMoneyTyping(
      element.value.replaceAll('-', ''),
      element.selectionStart ?? element.value.length,
      currency(),
      event.inputType === 'deleteContentBackward',
    );
    element.value = next.text;
    element.setSelectionRange(next.caret, next.caret);
    show(next.text);
    vm().setAmount(parseMoneyText(next.text, currency()));
  };

  const listTemplates = () => {
    const element = input();
    if (!element) {
      return;
    }
    element.focus();
    element.value = '';
    void menu.open({ trigger: '@' });
  };

  const choose = (id: string) => {
    const template = vm()
      .templateChoices()
      .find((t) => t.id === id);
    if (template) {
      input()?.setCustomValidity('');
      vm().applyTemplate(template);
    }
  };

  const templateAmount = (template: TemplateView) =>
    privacy.money(template.amount, vm().currencyOf(template.accountId));

  return (
    <div
      ref={setBox}
      class="flex flex-col items-center gap-1"
      onFocusOut={(event) => {
        // An unfinished "@" search gives way to the amount again.
        if (event.target === input() && isTemplateQuery(text())) {
          show(amountText());
        }
      }}
    >
      <TriggerMenu
        controller={menu}
        triggers={canUseTemplates() ? [{ char: '@', boundary: 'start', spaces: true }] : []}
        onSelect={(value, details) => {
          details.preventDefault();
          choose(value);
        }}
      >
        <Field class="w-full items-center">
          <FieldLabel class="sr-only">{props.label}</FieldLabel>
          <FieldControl
            render={(control) => (
              <TriggerMenuInput
                {...control}
                render={(inputProps) => <input {...inputProps} />}
                required
                autocomplete="off"
                placeholder={formatMoney(0, currency())}
                inputmode={
                  isTemplateQuery(text()) ? 'text' : currency() === 'IDR' ? 'numeric' : 'decimal'
                }
                enterkeyhint="done"
                value={text()}
                class={`money h-16 min-h-0 w-full border-0 bg-transparent p-0 text-center outline-none transition-colors data-invalid:placeholder:text-(--finn-danger) ${vm().kind() === 'income' ? 'text-(--finn-positive)' : ''} ${textSize(text().length)}`}
                onInput={type}
              />
            )}
          />
          <FieldError match="valueMissing">Enter an amount.</FieldError>
          <FieldError match="customError">Choose a template, or type an amount.</FieldError>
        </Field>
        <div class="sr-only">
          <TriggerMenuStatus />
        </div>
        <TriggerMenuContent
          anchor={box()}
          align="center"
          class="max-h-[min(18rem,var(--available-height))] w-80 max-w-(--available-width)"
        >
          <TriggerMenuEmpty>
            {vm().templateChoices().length === 0 ? 'No templates yet.' : 'No matching template.'}
          </TriggerMenuEmpty>
          <TriggerMenuList>
            <For each={vm().templateChoices()}>
              {(template) => (
                <TriggerMenuItem
                  value={template.id}
                  label={template.name}
                  class="flex min-h-11 items-center justify-between gap-3 px-3 text-sm"
                >
                  <span class="truncate font-medium">{template.name}</span>
                  <span
                    class={`money shrink-0 ${template.kind === 'income' ? 'text-(--finn-positive)' : 'text-(--ui-muted-foreground)'}`}
                  >
                    {templateAmount(template)}
                  </span>
                </TriggerMenuItem>
              )}
            </For>
          </TriggerMenuList>
        </TriggerMenuContent>
      </TriggerMenu>
      <Show when={canUseTemplates()}>
        <button
          type="button"
          class="inline-flex min-h-9 max-w-full items-center rounded-full bg-(--ui-muted) px-3.5 text-xs font-medium text-(--ui-muted-foreground) transition-colors hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
          onMouseDown={(event) => event.preventDefault()}
          onClick={listTemplates}
        >
          <span class="truncate">
            {vm().prefill().template
              ? `@ ${vm().prefill().template?.name}`
              : 'Type @ for a template'}
          </span>
        </button>
      </Show>
    </div>
  );
}
