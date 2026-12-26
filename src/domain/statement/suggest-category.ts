import type { systemExpenseNames, systemIncomeNames } from '../category/category';

type ExpenseName = (typeof systemExpenseNames)[number];
type IncomeName = (typeof systemIncomeNames)[number];

// Words that Indonesian banks and well-known merchants put in a description.
// The first match wins, so a rule sits above the broader one it overlaps:
// GoFood before Gojek, and tax on interest before interest.
const expenseRules: ReadonlyArray<readonly [RegExp, ExpenseName]> = [
  [/\b(pajak|tax)\b/i, 'Taxes'],
  [/\b(biaya (adm|admin|administrasi|transfer|txn)|admin fee|by adm)\b/i, 'Admin Fees'],
  [
    /\b(go-?food|grab-?food|shopee-?food|kopi|coffee|cafe|resto|restaurant|warung|bakso|starbucks|mcdonald'?s|kfc|bakery)\b/i,
    'Food & Drinks',
  ],
  [
    /\b(indomaret|idm|alfamart|alfamidi|superindo|hypermart|transmart|lotte ?mart|ranch market|sayurbox|segari)\b/i,
    'Groceries',
  ],
  [
    /\b(gojek|go-?ride|go-?car|grab|maxim|bluebird|pertamina|spbu|shell|parkir|parking|e-?toll|krl|mrt|lrt|transjakarta)\b/i,
    'Transport',
  ],
  [
    /\b(pln|pdam|telkomsel|indosat|xl|smartfren|by\.?u|indihome|biznet|first ?media|pulsa|token listrik)\b/i,
    'Bills & Utilities',
  ],
  [/\b(bpjs|prudential|allianz|asuransi|insurance)\b/i, 'Insurance'],
  [/\b(apotek|apotik|halodoc|klinik|clinic|rumah sakit|kimia farma|guardian)\b/i, 'Health'],
  [/\b(netflix|spotify|youtube|disney|steam|cgv|xxi|cinepolis)\b/i, 'Entertainment'],
  [/\b(traveloka|tiket\.com|agoda|airbnb|garuda|citilink|lion air|kai|kereta)\b/i, 'Travel'],
  [/\b(tokopedia|shopee|lazada|blibli|tiktok ?shop|zalora|uniqlo|ikea)\b/i, 'Shopping'],
  [/\b(zakat|infaq|infak|sedekah|donasi|kitabisa)\b/i, 'Gifts & Donations'],
];

const incomeRules: ReadonlyArray<readonly [RegExp, IncomeName]> = [
  [/\b(bunga|interest|bagi hasil)\b/i, 'Interest'],
  [/\b(gaji|salary|payroll)\b/i, 'Salary'],
  [/\b(refund|cashback|pengembalian|reversal)\b/i, 'Refunds & Cashback'],
  [/\b(dividen|dividend|kupon)\b/i, 'Investment Returns'],
];

export const suggestCategoryName = (
  description: string,
  kind: 'expense' | 'income',
): ExpenseName | IncomeName =>
  kind === 'expense'
    ? (expenseRules.find(([pattern]) => pattern.test(description))?.[1] ?? 'Uncategorized')
    : (incomeRules.find(([pattern]) => pattern.test(description))?.[1] ?? 'Other');

// Two descriptions of the same merchant differ in dates and reference numbers.
export const merchantKey = (description: string) =>
  description
    .toLowerCase()
    .replaceAll(/[^a-z]+/g, ' ')
    .trim();
