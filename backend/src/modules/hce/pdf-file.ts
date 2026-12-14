import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { pipeline } from 'stream/promises';

export async function publicarPdfOriginal(outputPath: string, escribir: (ruta: string) => Promise<unknown>): Promise<string> {
  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
  const tempPath = `${outputPath}.${randomUUID()}.tmp`;
  try {
    await escribir(tempPath);
    try {
      await fs.promises.link(tempPath, outputPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    return outputPath;
  } finally {
    await fs.promises.rm(tempPath, { force: true });
  }
}

export function savePdf(doc: PDFKit.PDFDocument, outputPath: string): Promise<string> {
  return publicarPdfOriginal(outputPath, (ruta) => {
    const escritura = pipeline(doc, fs.createWriteStream(ruta, { mode: 0o600 }));
    doc.end();
    return escritura;
  });
}
