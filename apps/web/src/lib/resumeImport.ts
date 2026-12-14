import type { ResumeFormat } from '@hailmary/types/src/candidate';

export async function extractResume(file: File): Promise<{ text: string; format: ResumeFormat }> {
  if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Choose a non-empty file up to 5 MB.');
  const extension = file.name.split('.').pop()?.toLowerCase();
  let text: string;
  let format: ResumeFormat;
  if (extension === 'pdf') {
    format = 'pdf';
    const data = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(data.slice(0, 5)) !== '%PDF-') throw new Error('Invalid PDF file.');
    const [pdf, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    const loading = pdf.getDocument({ data, disableFontFace: true, useSystemFonts: false, stopAtErrors: true });
    try {
      const document = await loading.promise;
      if (document.numPages > 20) throw new Error('Resume PDFs can have at most 20 pages.');
      const pages: string[] = [];
      for (let number = 1; number <= document.numPages; number++) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        pages.push(content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join(''));
        if (pages.join('\n').length > 18000) throw new Error('Extracted text exceeds 18,000 characters. Paste the relevant sections instead.');
      }
      text = pages.join('\n');
    } finally { await loading.destroy(); }
  } else if (extension === 'docx') {
    format = 'docx';
    const { unzipSync, strFromU8 } = await import('fflate');
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: entry => entry.name === 'word/document.xml' && entry.originalSize <= 2 * 1024 * 1024,
    });
    if (!files['word/document.xml']) throw new Error('Invalid or oversized DOCX document.');
    const xml = strFromU8(files['word/document.xml']);
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unsupported XML document.');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Could not read DOCX text.');
    const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    text = Array.from(doc.getElementsByTagNameNS(namespace, 'p')).map(p =>
      Array.from(p.getElementsByTagNameNS(namespace, 't')).map(t => t.textContent ?? '').join('')).join('\n');
  } else if (extension === 'txt') {
    format = 'text';
    text = await file.text();
  } else throw new Error('Choose PDF, DOCX or plain text.');
  if (text.trim().length < 40) throw new Error('Little readable text was found. Scanned documents may require OCR elsewhere; paste corrected text here.');
  if (text.length > 18000) throw new Error('Extracted text exceeds 18,000 characters. Paste the relevant sections instead.');
  return { text, format };
}
