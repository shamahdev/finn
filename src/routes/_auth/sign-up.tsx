import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';

import { getSignInOptions } from '../../presentation/auth/auth.functions';
import { GoogleSignIn } from '../../presentation/auth/google-sign-in';
import { createSignUpViewModel } from '../../presentation/auth/sign-up.view-model';
import { FormMessage } from '../../presentation/components/form-message';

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
      <p class="text-sm text-(--ui-muted-foreground)">
        Enter your email and we will send you a 6-digit code. No password needed.
      </p>
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.submit(event.currentTarget);
        }}
      >
        <Field name="email">
          <FieldLabel>Email</FieldLabel>
          <Input type="email" autocomplete="email" pattern="[^\s@]+@[^\s@]+\.[^\s@]+" required />
          <FieldError match="valueMissing">Enter your email address.</FieldError>
          <FieldError match="typeMismatch">Enter an email address like you@example.com.</FieldError>
          <FieldError match="patternMismatch">
            Enter an email address like you@example.com.
          </FieldError>
        </Field>
        <FormMessage error={vm.error()} />
        <Button type="submit" data-variant="solid" disabled={vm.pending()}>
          Continue with email
        </Button>
      </form>
      <GoogleSignIn enabled={options().google} />
      <p class="text-sm">
        Already signed up?{' '}
        <Link to="/sign-in" class="underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
