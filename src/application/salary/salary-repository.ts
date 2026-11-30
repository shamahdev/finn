import { Context } from 'effect';
import type { Effect, Option } from 'effect';

import type { NewSalary, Salary, SalaryId } from '../../domain/salary/salary';
import type { UserId } from '../../domain/user/user';

export class SalaryRepository extends Context.Service<
  SalaryRepository,
  {
    readonly add: (salary: NewSalary) => Effect.Effect<Salary>;
    readonly update: (salary: Salary) => Effect.Effect<void>;
    readonly remove: (salary: Salary) => Effect.Effect<void>;
    readonly find: (userId: UserId, id: SalaryId) => Effect.Effect<Option.Option<Salary>>;
    readonly listFor: (userId: UserId) => Effect.Effect<ReadonlyArray<Salary>>;
    // Every User's Salaries that may have a Payday on or before `today`.
    readonly listDue: (today: string) => Effect.Effect<ReadonlyArray<Salary>>;
  }
>()('SalaryRepository') {}
