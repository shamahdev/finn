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
      <div class="flex flex-col gap-1">
        <h1 class="text-2xl font-bold">Welcome back</h1>
        <p class="text-sm text-(--ui-muted-foreground)">
          {vm.step() === 'method'
            ? 'Choose how you want to sign in.'
            : 'Enter your email address to continue.'}
        </p>
      </div>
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
                  autocapitalize="none"
                  autocorrect="off"
                  spellcheck={false}
                  enterkeyhint="next"
                  placeholder="you@example.com"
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
              <Button
                type="submit"
                data-variant="solid"
                class="h-10 rounded-full"
                disabled={vm.pending()}
              >
                {vm.pending() ? 'Checking...' : 'Continue'}
              </Button>
            </form>
            <GoogleSignIn enabled={options().google} />
            <p class="text-center text-sm text-(--ui-muted-foreground)">
              New to Finn?{' '}
              <Link to="/sign-up" class="font-medium text-(--ui-foreground) underline">
                Create an account
              </Link>
            </p>
          </>
        }
      >
        <div class="flex items-center justify-between gap-2 rounded-xl border border-(--ui-border) bg-(--ui-background) px-3.5 py-2.5 text-sm">
          <span class="truncate font-medium">{vm.email()}</span>
          <button
            type="button"
            class="shrink-0 text-xs font-medium text-(--ui-muted-foreground) underline hover:text-(--ui-foreground)"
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
            <FormMessage error={vm.error()} />
            <Button
              type="submit"
              data-variant="solid"
              class="h-10 rounded-full"
              disabled={vm.pending()}
            >
              {vm.pending() ? 'Signing in...' : 'Sign in with password'}
            </Button>
            <p class="text-xs text-(--ui-muted-foreground)">
              Forgot your password? Use a 6-digit email code below.
            </p>
          </form>
        </Show>

        <Show when={!vm.methods().hasPassword}>
          <FormMessage error={vm.error()} />
        </Show>

        <div class="flex flex-col gap-2">
          <Show when={vm.methods().hasPasskey}>
            <Button
              data-variant={vm.methods().hasPassword ? undefined : 'solid'}
              class="h-10 rounded-full"
              disabled={vm.pending()}
              onClick={() => void vm.submitPasskey()}
            >
              <FingerprintIcon />
              {vm.pending() ? 'Waiting for passkey...' : 'Sign in with a passkey'}
            </Button>
          </Show>
          <Button
            data-variant={
              !vm.methods().hasPassword && !vm.methods().hasPasskey ? 'solid' : undefined
            }
            class="h-10 rounded-full"
            disabled={vm.pending()}
            onClick={() => void vm.submitOtp()}
          >
            {vm.pending() ? 'Sending code...' : 'Email me a 6-digit code'}
          </Button>
        </div>

        <GoogleSignIn enabled={options().google} />

        <p class="text-center text-sm text-(--ui-muted-foreground)">
          New to Finn?{' '}
          <Link to="/sign-up" class="font-medium text-(--ui-foreground) underline">
            Create an account
          </Link>
        </p>
      </Show>
    </>
  );
}
