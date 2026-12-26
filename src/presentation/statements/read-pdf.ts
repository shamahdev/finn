import type { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { groupIntoLines } from '../../domain/statement/statement';
import type { StatementFile } from '../../domain/statement/statement';

// Errors are told apart by name, because pdf.js throws its own classes.
export const hasName = <Name extends string>(
  error: unknown,
  name: Name,
): error is Error & { name: Name } =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === name;

type PdfJs = { readonly getDocument: typeof getDocument };

export class PdfPasswordNeeded extends Error {
  override readonly name = 'PdfPasswordNeeded';

  constructor(readonly wrong: boolean) {
    super(wrong ? 'That password does not open this file.' : 'This file needs a password.');
  }
}

// Reads the text of each page with its position, which is how the parsers tell
// the columns of a statement apart.
export const readPdf = async (
  pdfJs: PdfJs,
  data: Uint8Array,
  password: string,
): Promise<StatementFile> => {
  const task = pdfJs.getDocument({ data, password: password || undefined });
  try {
    const document = await task.promise;
    const pages = await Promise.all(
      Array.from({ length: document.numPages }, async (_, index) => {
        const page = await document.getPage(index + 1);
        const { items } = await page.getTextContent();
        return groupIntoLines(
          items.flatMap((item) =>
            'str' in item
              ? [{ x: Number(item.transform[4]), y: Number(item.transform[5]), text: item.str }]
              : [],
          ),
        );
      }),
    );
    return { kind: 'pdf', pages };
  } catch (error) {
    if (hasName(error, 'PasswordException')) {
      throw new PdfPasswordNeeded(password !== '');
    }
    throw error;
  } finally {
    await task.destroy();
  }
};
