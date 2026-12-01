import { Input } from '@ui-sdk/solid/input';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { Show, createSignal } from 'solid-js';

import { CopyButton } from '../components/copy-button';

type ConnectionMode = 'prompt' | 'manual';

export function AgentConnectionSection(props: { mcpUrl: string }) {
  const [mode, setMode] = createSignal<ConnectionMode>('prompt');

  const agentPrompt = () =>
    [
      `Connect to my Finn personal finance tracker via MCP at ${props.mcpUrl} (Streamable HTTP).`,
      '',
      '1. Optional: install the Finn skill with `npx skills@latest add shamahdev/finn --skill finn` (or read https://raw.githubusercontent.com/shamahdev/finn/main/.agents/skills/finn/SKILL.md).',
      '2. If I give you a Personal key (`finn_...`), add it as `x-api-key` (or `Authorization: Bearer <key>`) on the `finn` MCP server and call `whoami`.',
      '3. If I do not have a key yet:',
      `   - Add the \`finn\` MCP server at ${props.mcpUrl} without credentials.`,
      '   - Ask for my name, email, and a password (8 to 128 characters), then call `register`.',
      '   - Ask for the 6-digit email verification code and call `verify_email`.',
      '   - Call `login` to get a read-write Personal key (`finn_...`), set `x-api-key` to that key, and reconnect.',
      '4. Call `list_accounts` and `list_categories` before writing. Pass amounts in major units (`45000` for Rp45.000, `12.5` for US$12.50) and dates as `YYYY-MM-DD` in `Asia/Jakarta`.',
    ].join('\n');

  const authedConfig = () =>
    JSON.stringify(
      {
        mcpServers: {
          finn: {
            type: 'http',
            url: props.mcpUrl,
            headers: { 'x-api-key': 'finn_...' },
          },
        },
      },
      null,
      2,
    );

  const registerConfig = () =>
    JSON.stringify(
      {
        mcpServers: {
          finn: {
            type: 'http',
            url: props.mcpUrl,
          },
        },
      },
      null,
      2,
    );

  return (
    <section class="flex flex-col gap-4" aria-labelledby="agent-heading">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="agent-heading" class="text-lg font-semibold">
          Connect an agent (MCP)
        </h2>
        <SegmentedControl
          aria-label="Agent setup mode"
          value={mode()}
          onValueChange={(next) => next && setMode(next)}
        >
          <SegmentedControlIndicator />
          <SegmentedControlItem value="prompt">Prompt</SegmentedControlItem>
          <SegmentedControlItem value="manual">Manual</SegmentedControlItem>
        </SegmentedControl>
      </div>

      <Show
        when={mode() === 'prompt'}
        fallback={
          <div class="flex flex-col gap-4">
            <div class="flex flex-col gap-2">
              <span class="text-sm font-medium">MCP endpoint</span>
              <div class="flex items-center gap-2">
                <Input
                  readonly
                  aria-label="MCP endpoint URL"
                  value={props.mcpUrl}
                  class="min-w-0 flex-1 font-mono"
                />
                <CopyButton value={props.mcpUrl} label="Copy MCP endpoint URL" />
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-medium">Connect with a Personal key</h3>
                <CopyButton value={authedConfig()} label="Copy authenticated MCP config" />
              </div>
              <pre class="max-w-full overflow-x-auto rounded-lg border border-(--ui-border) bg-(--ui-muted) p-3 text-xs">
                <code>{authedConfig()}</code>
              </pre>
              <p class="text-sm text-(--ui-muted-foreground)">
                Create a Personal key above and replace <code>finn_...</code> (or pass{' '}
                <code>Authorization: Bearer finn_...</code>).
              </p>
            </div>

            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-medium">Register from an agent without a browser</h3>
                <CopyButton value={registerConfig()} label="Copy unauthenticated MCP config" />
              </div>
              <pre class="max-w-full overflow-x-auto rounded-lg border border-(--ui-border) bg-(--ui-muted) p-3 text-xs">
                <code>{registerConfig()}</code>
              </pre>
              <ol class="list-decimal space-y-1 ps-5 text-sm text-(--ui-muted-foreground)">
                <li>
                  Connect without credentials and call <code>register</code> with <code>name</code>,{' '}
                  <code>email</code>, and <code>password</code> (8+ characters).
                </li>
                <li>
                  Call <code>verify_email</code> with the 6-digit code sent to that email.
                </li>
                <li>
                  Call <code>login</code> to get a read-write Personal key (shown once).
                </li>
                <li>
                  Add that key in <code>x-api-key</code> and reconnect to use the rest of the tools.
                </li>
              </ol>
            </div>
          </div>
        }
      >
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-medium">Copy this prompt into your agent</h3>
            <CopyButton value={agentPrompt()} label="Copy agent setup prompt" />
          </div>
          <pre class="max-w-full overflow-x-auto rounded-lg border border-(--ui-border) bg-(--ui-muted) p-3 text-xs whitespace-pre-wrap break-words">
            <code>{agentPrompt()}</code>
          </pre>
        </div>
      </Show>
    </section>
  );
}
