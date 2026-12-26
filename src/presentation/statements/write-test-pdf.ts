import type { PlacedText } from '../../domain/statement/statement-fixtures';

const escapeText = (text: string) => text.replaceAll(/[\\()]/g, (char) => `\\${char}`);

// Writes text at fixed positions into a PDF, for tests. pdf.js rebuilds the
// cross-reference table that this leaves out.
export const writePdf = (pages: ReadonlyArray<ReadonlyArray<PlacedText>>): Uint8Array => {
  const pageIds = pages.map((_, index) => 4 + index * 2);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...pages.flatMap((texts, index) => {
      const content = texts
        .map(({ x, y, text }) => `BT /F1 6 Tf ${x} ${y} Td (${escapeText(text)}) Tj ET`)
        .join('\n');
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents ${pageIds[index] + 1} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ];
    }),
  ];
  const body = objects.map((object, index) => `${index + 1} 0 obj\n${object}\nendobj\n`).join('');
  return new TextEncoder().encode(
    `%PDF-1.4\n${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n%%EOF\n`,
  );
};
