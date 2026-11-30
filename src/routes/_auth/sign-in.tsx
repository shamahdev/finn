import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/solid/password-input';

import { getSignInOptions } from '../../presentation/auth/auth.functions';
import { OtherSignIn } from '../../presentation/auth/other-sign-in';
import { FormMessage } from '../../presentation/components/form-message';
import { createSignInViewModel } from '../../presentation/auth/sign-in.view-model';

export const Route = createFileRoute('/_auth/sign-in')({
  head: () => ({ meta: [{ title: 'Sign in · Finn' }] }),
  loader: () => getSignInOptions(),
  component: SignIn,
});

function SignIn() {
  const vm = createSignInViewModel();
  const options = Route.useLoaderData();

  return (
    <>
      <h1 class="text-2xl font-semibold">Sign in to Finn</h1>
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.submit(event.currentTarget);
        }}
      >
        <Field name="email">
          <FieldLabel>Email</FieldLabel>
          <Input type="email" autocomplete="email" required />
          <FieldError match="valueMissing">Enter your email address.</FieldError>
          <FieldError match="typeMismatch">Enter an email address like you@example.com.</FieldError>
        </Field>
        <Field name="password">
          <FieldLabel>Password</FieldLabel>
          <PasswordInput required>
            <PasswordInputControl />
            <PasswordInputToggle aria-label="Show password" />
          </PasswordInput>
          <FieldError match="valueMissing">Enter your password.</FieldError>
        </Field>
        <FormMessage error={vm.error()} />
        <Button type="submit" data-variant="solid" disabled={vm.pending()}>
          Sign in
        </Button>
      </form>
      <OtherSignIn google={options().google} passkey />
      <p class="text-sm">
        New to Finn?{' '}
        <Link to="/sign-up" class="underline">
          Sign up
        </Link>
      </p>
    </>
  );
}
