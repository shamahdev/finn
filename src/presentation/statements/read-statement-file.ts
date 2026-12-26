import type { StatementFile } from '../../domain/statement/statement';
import { readPdf } from './read-pdf';

// Loaded on first use, and never in the Worker, whose bundle has a size limit.
const loadPdfJs = async () => {
  if (import.meta.env.SSR) {
    throw new Error('Statements are read in the browser.');
  }
  const [pdfJs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfJs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfJs;
};

export const readStatementFile = async (file: File, password: string): Promise<StatementFile> => {
  const data = new Uint8Array(await file.arrayBuffer());
  const start = new TextDecoder().decode(data.subarray(0, 1024));
  return start.includes('%PDF-')
    ? readPdf(await loadPdfJs(), data, password)
    : { kind: 'csv', text: new TextDecoder().decode(data) };
};
