import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';

import { bcaPdfPages, jagoMonthlyPages, pdfOf } from '../../domain/statement/statement-fixtures';
import { writePdf } from './write-test-pdf';
import { readPdf } from './read-pdf';

describe('readPdf', () => {
  it('keeps the lines and columns of each page', async () => {
    for (const pages of [bcaPdfPages, jagoMonthlyPages]) {
      expect(await readPdf({ getDocument }, writePdf(pages), '')).toEqual(pdfOf(pages));
    }
  });
});
