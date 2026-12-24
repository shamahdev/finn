import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';

import { FormMessage } from '../components/form-message';
import { RotateCcwIcon } from '../components/icons';
import { createResetDataViewModel, resetConfirmation } from './reset-data.view-model';

export function ResetDataSection() {
  const vm = createResetDataViewModel();

  return (
    <section
      class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
      aria-labelledby="reset-data-heading"
    >
      <div class="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
        <h2 id="reset-data-heading" class="text-base font-semibold">
          Reset data
        </h2>
        <p class="text-xs text-(--ui-muted-foreground)">
          Delete everything you have recorded and start over. You stay signed in.
        </p>
      </div>
      <Button
        data-variant="destructive"
        class="h-8 rounded-full px-3 text-xs"
        disabled={vm.pending()}
        onClick={vm.openConfirm}
      >
        <RotateCcwIcon class="size-3.5" />
        Reset data
      </Button>

      <AlertDialog
        open={vm.confirming()}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeConfirm();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.confirm();
            }}
          >
            <AlertDialogTitle>Reset all your data?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes your Accounts, Transactions, Budgets, Subscriptions, Salaries, Debts and
              custom Categories, and restores default preferences. Your profile, passkeys and
              Personal keys stay. You cannot undo this.
            </AlertDialogDescription>
            <Field>
              <FieldLabel>Type {resetConfirmation} to confirm</FieldLabel>
              <Input
                value={vm.typed()}
                autocomplete="off"
                autocapitalize="characters"
                spellcheck={false}
                onInput={(event) => vm.setTyped(event.currentTarget.value)}
              />
            </Field>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                type="submit"
                data-variant="destructive"
                class="h-9 rounded-full px-4"
                disabled={vm.pending() || !vm.confirmed()}
              >
                {vm.pending() ? 'Resetting...' : 'Reset data'}
              </Button>
            </div>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
