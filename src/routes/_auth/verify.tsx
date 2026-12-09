import { createFileRoute, redirect } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError } from '@ui-sdk/solid/field';
import { OTPInput, OTPInputGroup, OTPInputSlot } from '@ui-sdk/solid/otp-input';
import { For } from 'solid-js';

import { createVerifyViewModel } from '../../presentation/auth/verify.view-model';
import { FormMessage } from '../../presentation/components/form-message';

export const Route = createFileRoute('/_auth/verify')({
  validateSearch: (search: { email?: unknown; mode?: unknown }) => ({
    email: typeof search.email === 'string' ? search.email : '',
    mode: search.mode === 'sign-in' ? ('sign-in' as const) : ('verify' as const),
  }),
  beforeLoad: ({ search }) => {
    if (!search.email) {
      throw redirect({ to: '/sign-in' });
    }
  },
  head: () => ({ meta: [{ title: 'Check your email · Finn' }] }),
  component: Verify,
});

function Verify() {
  const search = Route.useSearch();
  const vm = createVerifyViewModel(
    () => search().email,
    () => search().mode,
  );

  return (
    <>
      <div class="flex flex-col gap-1">
        <h1 class="text-2xl font-bold">Check your email</h1>
        <p class="text-sm text-(--ui-muted-foreground)">
          We sent a 6-digit code to <strong class="text-(--ui-foreground)">{search().email}</strong>
          . It expires in 5 minutes.
        </p>
      </div>
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.submit(event.currentTarget);
        }}
      >
        <Field>
          <OTPInput name="otp" maxLength={6} aria-label="Verification code" required>
            <OTPInputGroup>
              <For each={[0, 1, 2, 3, 4, 5]}>{(index) => <OTPInputSlot index={index} />}</For>
            </OTPInputGroup>
          </OTPInput>
          <FieldError match="valueMissing">Enter the 6-digit code.</FieldError>
          <FieldError match="tooShort">Enter all 6 digits.</FieldError>
        </Field>
        <FormMessage error={vm.error()} notice={vm.notice()} />
        <Button
          type="submit"
          data-variant="accent"
          class="h-11 rounded-full"
          disabled={vm.pending()}
        >
          {vm.submitLabel()}
        </Button>
        <Button class="h-10 rounded-full" disabled={vm.pending()} onClick={() => vm.resend()}>
          Send a new code
        </Button>
      </form>
    </>
  );
}
