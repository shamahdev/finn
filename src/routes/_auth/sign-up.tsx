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
import { FieldLabelWithHelp } from '../../presentation/components/help-tooltip';
import { createSignUpViewModel } from '../../presentation/auth/sign-up.view-model';

export const Route = createFileRoute('/_auth/sign-up')({
  head: () => ({ meta: [{ title: 'Sign up · Finn' }] }),
  loader: () => getSignInOptions(),
  component: SignUp,
});

function SignUp() {
  const vm = createSignUpViewModel();
  const options = Route.useLoaderData();

  return (
    <>
      <h1 class="text-2xl font-semibold">Create your account</h1>
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.submit(event.currentTarget);
        }}
      >
        <Field name="name">
          <FieldLabel>Name</FieldLabel>
          <Input autocomplete="name" required />
          <FieldError match="valueMissing">Enter your name.</FieldError>
        </Field>
        <Field name="email">
          <FieldLabel>Email</FieldLabel>
          <Input type="email" autocomplete="email" required />
          <FieldError match="valueMissing">Enter your email address.</FieldError>
          <FieldError match="typeMismatch">Enter an email address like you@example.com.</FieldError>
        </Field>
        <Field name="password">
          <FieldLabelWithHelp label="Password" help="Use at least 8 characters." />
          <PasswordInput autoComplete="new-password" required>
            <PasswordInputControl minlength={8} maxlength={128} />
            <PasswordInputToggle aria-label="Show password" />
          </PasswordInput>
          <FieldError match="valueMissing">Enter a password.</FieldError>
          <FieldError match="tooShort">Use at least 8 characters.</FieldError>
        </Field>
        <FormMessage error={vm.error()} />
        <Button type="submit" data-variant="solid" disabled={vm.pending()}>
          Sign up
        </Button>
      </form>
      <OtherSignIn google={options().google} />
      <p class="text-sm">
        Already signed up?{' '}
        <Link to="/sign-in" class="underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
