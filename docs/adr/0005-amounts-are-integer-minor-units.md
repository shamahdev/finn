# Amounts are integers in the currency's minor unit

Every amount (a Starting balance, a Transaction, a price) is stored and computed as an integer count of the currency's minor unit: whole rupiah for IDR and cents for USD. The database column is `bigint`, and the domain type is an integer.

IDR has no fractional amount in practice, so its minor unit is 1 rupiah. USD uses 2 decimal places. The UI converts between the minor unit and the displayed amount with `toMinorUnits` and `toMajorUnits` in `src/domain/money/amounts.ts`.

## Considered Options

- **Postgres `numeric` with JavaScript numbers.** Sums of floats drift: 0.1 + 0.2 is 0.30000000000000004 in JavaScript. Integers add exactly up to 2^53, which is about 9 quadrillion rupiah.
- **Postgres `numeric` with a decimal library.** It handles any precision, but every calculation would go through the library, and two currencies with fixed precision do not need it.

## Consequences

- Converting between IDR and USD rounds to the nearest minor unit of the target currency.
- A currency with 3 decimal places would need its own entry in the precision table, and no data migration.
