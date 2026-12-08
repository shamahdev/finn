import { Link, createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/solid/password-input';
import { Show } from 'solid-js';

import { getSignInOptions } from '../../presentation/auth/auth.functions';
import { GoogleSignIn } from '../../presentation/auth/google-sign-in';
import { createSignInViewModel } from '../../presentation/auth/sign-in.view-model';
import { FormMessage } from '../../presentation/components/form-message';
import { FingerprintIcon } from '../../presentation/components/icons';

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
      <h1 class="text-2xl font-semibold">Sign in</h1>
      <Show
        when={vm.step() === 'method'}
        fallback={
          <>
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void vm.submitEmail(event.currentTarget);
              }}
            >
              <Field name="email">
                <FieldLabel>Email</FieldLabel>
                <Input
                  type="email"
                  autocomplete="email"
                  pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
                  defaultValue={vm.email()}
                  required
                />
                <FieldError match="valueMissing">Enter your email address.</FieldError>
                <FieldError match="typeMismatch">
                  Enter an email address like you@example.com.
                </FieldError>
                <FieldError match="patternMismatch">
                  Enter an email address like you@example.com.
                </FieldError>
              </Field>
              <FormMessage error={vm.error()} />
              <Button type="submit" data-variant="solid" disabled={vm.pending()}>
                Continue
              </Button>
            </form>
            <GoogleSignIn enabled={options().google} />
            <p class="text-sm">
              New to Finn?{' '}
              <Link to="/sign-up" class="underline">
                Sign up
              </Link>
            </p>
          </>
        }
      >
        <div class="flex items-center justify-between gap-2 rounded-md border border-(--ui-border) px-3 py-2 text-sm">
          <span class="truncate font-medium">{vm.email()}</span>
          <button
            type="button"
            class="shrink-0 text-xs text-(--ui-muted-foreground) underline hover:text-(--ui-foreground)"
            disabled={vm.pending()}
            onClick={() => vm.backToEmail()}
          >
            Change
          </button>
        </div>

        <Show when={vm.methods().hasPassword}>
          <form
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.submitPassword(event.currentTarget);
            }}
          >
            <Field name="password">
              <FieldLabel>Password</FieldLabel>
              <PasswordInput autoComplete="current-password" required>
                <PasswordInputControl />
                <PasswordInputToggle aria-label="Show password" />
              </PasswordInput>
              <FieldError match="valueMissing">Enter your password.</FieldError>
            </Field>
            <Button type="submit" data-variant="solid" disabled={vm.pending()}>
              Sign in with password
            </Button>
          </form>
        </Show>

        <div class="flex flex-col gap-2">
          <Show when={vm.methods().hasPasskey}>
            <Button
              data-variant={vm.methods().hasPassword ? undefined : 'solid'}
              disabled={vm.pending()}
              onClick={() => void vm.submitPasskey()}
            >
              <FingerprintIcon />
              Sign in with a passkey
            </Button>
          </Show>
          <Button
            data-variant={
              !vm.methods().hasPassword && !vm.methods().hasPasskey ? 'solid' : undefined
            }
            disabled={vm.pending()}
            onClick={() => void vm.submitOtp()}
          >
            Email me a 6-digit code
          </Button>
        </div>

        <FormMessage error={vm.error()} />
      </Show>
    </>
  );
}
