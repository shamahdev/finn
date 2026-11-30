import { createFileRoute, redirect } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { OTPInput, OTPInputGroup, OTPInputSlot } from '@ui-sdk/solid/otp-input';
import { For } from 'solid-js';

import { FormMessage } from '../../presentation/components/form-message';
import { createVerifyViewModel } from '../../presentation/auth/verify.view-model';

export const Route = createFileRoute('/_auth/verify')({
  validateSearch: (search: { email?: unknown }) => ({
    email: typeof search.email === 'string' ? search.email : '',
  }),
  beforeLoad: ({ search }) => {
    if (!search.email) {
      throw redirect({ to: '/sign-in' });
    }
  },
  head: () => ({ meta: [{ title: 'Verify your email · Finn' }] }),
  component: Verify,
});

function Verify() {
  const search = Route.useSearch();
  const vm = createVerifyViewModel(() => search().email);

  return (
    <>
      <h1 class="text-2xl font-semibold">Check your email</h1>
      <p>
        We sent a 6-digit code to <strong>{search().email}</strong>. It expires in 5 minutes.
      </p>
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.submit(event.currentTarget);
        }}
      >
        <Field>
          <FieldLabel>Verification code</FieldLabel>
          <OTPInput name="otp" maxLength={6} required>
            <OTPInputGroup>
              <For each={[0, 1, 2, 3, 4, 5]}>{(index) => <OTPInputSlot index={index} />}</For>
            </OTPInputGroup>
          </OTPInput>
          <FieldDescription>Paste the code or type it in.</FieldDescription>
          <FieldError match="valueMissing">Enter the 6-digit code.</FieldError>
          <FieldError match="tooShort">Enter all 6 digits.</FieldError>
        </Field>
        <FormMessage error={vm.error()} notice={vm.notice()} />
        <Button type="submit" data-variant="solid" disabled={vm.pending()}>
          Verify
        </Button>
        <Button disabled={vm.pending()} onClick={() => vm.resend()}>
          Send a new code
        </Button>
      </form>
    </>
  );
}
