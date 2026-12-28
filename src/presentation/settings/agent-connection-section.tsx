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
      '2. Add my Personal key (`finn_...`) as `x-api-key` (or `Authorization: Bearer <key>`) on the `finn` MCP server and call `whoami` to verify.',
      '3. Call `list_accounts` and `list_categories` before writing. Pass amounts in major units (`45000` for Rp45.000, `12.5` for US$12.50) and dates as `YYYY-MM-DD`.',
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

  return (
    <section class="flex min-w-0 flex-col gap-4" aria-labelledby="agent-heading">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="agent-heading" class="text-base font-semibold">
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

            <div class="flex min-w-0 flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-medium">MCP client config</h3>
                <CopyButton value={authedConfig()} label="Copy authenticated MCP config" />
              </div>
              <pre class="max-w-full overflow-x-auto rounded-xl border border-(--ui-border) bg-(--ui-muted) p-3.5 text-xs">
                <code>{authedConfig()}</code>
              </pre>
              <p class="text-sm text-(--ui-muted-foreground)">
                Create a Personal key above and replace <code>finn_...</code> (or pass{' '}
                <code>Authorization: Bearer finn_...</code>).
              </p>
            </div>
          </div>
        }
      >
        <div class="flex min-w-0 flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-medium">Copy this prompt into your agent</h3>
            <CopyButton value={agentPrompt()} label="Copy agent setup prompt" />
          </div>
          <pre class="max-w-full overflow-x-auto rounded-xl border border-(--ui-border) bg-(--ui-muted) p-3.5 text-xs whitespace-pre-wrap break-words">
            <code>{agentPrompt()}</code>
          </pre>
          <p class="text-xs text-(--ui-muted-foreground)">
            Create a Personal key above and paste it into your agent alongside this prompt.
          </p>
        </div>
      </Show>
    </section>
  );
}
