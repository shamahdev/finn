# Statements are read in the browser

A User can fill an Account from the Statement they download from their bank or e-wallet. Each Account preset has its own importer, listed in `src/domain/statement/statement-importers.ts`. BCA (KlikBCA CSV and e-Statement PDF) and Jago (PDF) come first.

The browser opens the file and sends Finn only its Statement rows. A parser compares the amounts it read with the balances the bank printed, and refuses the file when they do not add up.

## Considered Options

- **Uploading the file and parsing it in the Worker.** Statements carry the User's address and full account number, and some are locked with a password. Reading them in the browser keeps all of that off the server. It also keeps pdf.js (about 1.8 MB with its worker) out of the Worker bundle.
- **Asking a language model to read the file.** This would cover any bank without a parser, but it sends the Statement to a third party and can misread an amount.
- **Bank aggregators.** They need a business contract and the User's bank sign-in.

## Consequences

- Neither bank publishes its file layout. The parsers follow layouts documented by open-source projects, so a redesign by the bank makes the file unreadable until its parser is updated.
- `statement_row` stores a key for each imported row, made from its date, amount and, for BCA, its running balance. Overlapping Statements record each row once. Deleting the Transaction deletes the key, so the row can be imported again.
- A row with the same amount as a recorded Transaction within 3 days is left unticked, and importing links the two.
- Balances stay derived (ADR 0002). Matching the bank's balance changes the Starting balance.
- BCA prints sen, while Finn stores whole rupiah (ADR 0005). The rounding carries over to the next row that has sen, so the total stays within one rupiah.
