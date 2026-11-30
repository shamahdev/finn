import { Context } from 'effect';
import type { Effect } from 'effect';

import type { UserSettings } from '../../domain/user-settings/user-settings';

export class UserSettingsRepository extends Context.Service<
  UserSettingsRepository,
  {
    readonly save: (settings: UserSettings) => Effect.Effect<void>;
  }
>()('UserSettingsRepository') {}
