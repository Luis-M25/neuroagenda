import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { pipeline } from 'stream/promises';

export async function savePdf(doc: PDFKit.PDFDocument, outputPath: string): Promise<string> {
  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
  const tempPath = `${outputPath}.${randomUUID()}.tmp`;
  try {
    const escritura = pipeline(doc, fs.createWriteStream(tempPath, { mode: 0o600 }));
    doc.end();
    await escritura;
    await fs.promises.rename(tempPath, outputPath);
    return outputPath;
  } finally {
    await fs.promises.rm(tempPath, { force: true });
  }
}
