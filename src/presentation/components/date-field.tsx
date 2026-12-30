import { Button } from '@ui-sdk/solid/button';
import { Calendar } from '@ui-sdk/solid/calendar';
import {
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  DatePicker,
  DatePickerClear,
  DatePickerContent,
  DatePickerInput,
  DatePickerPreset,
  DatePickerTrigger,
} from '@ui-sdk/solid/date-picker';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Label } from '@ui-sdk/solid/label';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { Show, createSignal } from 'solid-js';

import { addDays } from '../../domain/schedule/recurrence';
import { dragDays } from '../../domain/transaction/day-selection';
import { FieldLabelWithHelp } from './help-tooltip';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, XIcon } from './icons';

const CalendarHeader = () => (
  <div class="col-span-full flex items-center justify-between gap-2">
    <CalendarPrevious data-variant="ghost">
      <ChevronLeftIcon class="size-4" />
    </CalendarPrevious>
    <CalendarHeading />
    <CalendarNext data-variant="ghost">
      <ChevronRightIcon class="size-4" />
    </CalendarNext>
  </div>
);

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const daysText = (days: ReadonlyArray<string>) => {
  if (days.length === 0) {
    return 'No days picked';
  }
  const count = days.length === 1 ? '1 day' : `${days.length} days`;
  return `${count}: ${days.map(shortDate).join(', ')}`;
};

// The pointer is captured while dragging, so the day comes from its position.
const dayUnder = (event: PointerEvent) =>
  document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>('[data-slot="calendar-day"]')?.dataset.value;

// Picks any number of days: a tap toggles one, and a drag covers a run.
function DaysCalendar(props: {
  days: ReadonlyArray<string>;
  month: string;
  onDaysChange: (days: ReadonlyArray<string>) => void;
}) {
  let drag: { pointer: number; base: ReadonlyArray<string>; anchor: string; last: string } | null =
    null;
  const stop = () => {
    drag = null;
  };

  return (
    <div
      class="col-span-full touch-none select-none [&_button]:touch-none!"
      onPointerDown={(event) => {
        const day = dayUnder(event);
        if (event.isPrimary && event.button === 0 && day) {
          drag = { pointer: event.pointerId, base: props.days, anchor: day, last: day };
        }
      }}
      onPointerMove={(event) => {
        const day = dayUnder(event);
        if (drag?.pointer !== event.pointerId || !day || day === drag.last) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.last = day;
        props.onDaysChange(dragDays(drag.base, drag.anchor, day));
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <Calendar
        locale="en-GB"
        fixedWeeks
        mode="multiple"
        defaultMonth={props.month}
        value={[...props.days]}
        onValueChange={(next) =>
          props.onDaysChange(
            Array.isArray(next) ? [...next].sort((a, b) => a.localeCompare(b)) : [],
          )
        }
        class="border-0 bg-transparent p-0"
      >
        <CalendarHeader />
        <CalendarGrid />
      </Calendar>
    </div>
  );
}

export function DateField(props: {
  name: string;
  label: string;
  help?: string;
  required?: boolean;
  defaultValue?: string;
  // Controls the field together with `onValueChange`.
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  // Adds a switch to the popup for picking several days. `days` is null while
  // the field holds one date.
  days?: ReadonlyArray<string> | null;
  onSeveralChange?: (several: boolean) => void;
  onDaysChange?: (days: ReadonlyArray<string>) => void;
  // Adds a shortcut for yesterday to the popup.
  today?: string;
  class?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const [month, setMonth] = createSignal<string | null>(null);

  return (
    <Field class={props.class}>
      {props.help ? (
        <FieldLabelWithHelp label={props.label} help={props.help} />
      ) : (
        <FieldLabel>{props.label}</FieldLabel>
      )}
      <div class="relative">
        <DatePicker
          // On the Field, the name also lands on the visible input, which would
          // submit its display text.
          name={props.name}
          locale="en-GB"
          fixedWeeks
          required={props.required}
          defaultValue={props.defaultValue || undefined}
          value={props.value}
          onValueChange={(next) => props.onValueChange?.(typeof next === 'string' ? next : null)}
          onMonthChange={setMonth}
          open={open()}
          onOpenChange={(next) => {
            setOpen(next);
            setMonth(null);
          }}
        >
          <DatePickerInput
            class={props.days ? 'text-transparent' : undefined}
            aria-hidden={props.days ? 'true' : undefined}
            tabindex={props.days ? -1 : undefined}
          />
          <Show when={!props.required}>
            <DatePickerClear>
              <XIcon class="size-3.5" />
            </DatePickerClear>
          </Show>
          <DatePickerTrigger>
            <CalendarIcon class="size-3.5" />
          </DatePickerTrigger>
          <DatePickerContent>
            <Show
              when={props.days}
              fallback={
                <>
                  <CalendarHeader />
                  <CalendarGrid />
                </>
              }
            >
              {(days) => (
                <DaysCalendar
                  days={days()}
                  month={month() ?? (days()[0] ?? props.value ?? '').slice(0, 7)}
                  onDaysChange={(next) => props.onDaysChange?.(next)}
                />
              )}
            </Show>
            <Show when={props.onSeveralChange || props.today}>
              <div class="col-span-full flex h-11 items-center justify-between gap-3 border-t border-(--ui-border) pt-2">
                <Show when={props.onSeveralChange}>
                  <Label class="flex min-h-9 items-center gap-2.5 text-sm">
                    <Switch
                      checked={Boolean(props.days)}
                      onCheckedChange={(several) => props.onSeveralChange?.(several)}
                    >
                      <SwitchThumb />
                    </Switch>
                    Several days
                  </Label>
                </Show>
                <Show
                  when={props.days}
                  fallback={
                    <Show when={props.today}>
                      {(today) => (
                        <DatePickerPreset
                          data-variant="ghost"
                          value={addDays(today(), -1)}
                          class="ms-auto h-9 min-h-9! rounded-full px-3 text-xs"
                        >
                          Yesterday
                        </DatePickerPreset>
                      )}
                    </Show>
                  }
                >
                  <Button
                    type="button"
                    data-variant="solid"
                    class="h-9 min-h-9! rounded-full px-4 text-xs"
                    onClick={() => setOpen(false)}
                  >
                    Done
                  </Button>
                </Show>
              </div>
            </Show>
          </DatePickerContent>
        </DatePicker>
        <Show when={props.days}>
          {(days) => (
            <button
              type="button"
              class="absolute inset-y-px start-px end-9 truncate rounded-(--ui-radius) px-2.5 text-start text-sm focus-visible:outline-2 focus-visible:outline-(--ui-ring-border)"
              onClick={() => setOpen(true)}
            >
              {daysText(days())}
            </button>
          )}
        </Show>
      </div>
      <Show when={props.required}>
        <FieldError match="valueMissing">Choose a date.</FieldError>
      </Show>
    </Field>
  );
}
