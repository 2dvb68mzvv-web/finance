// Ouvre un PDF sur l'appareil et en sort les mots avec leur position.
// La bibliothèque (pdf.js, Mozilla) n'est chargée que lorsqu'on choisit un PDF.

import './compat.js';

let lib = null;
export async function loadPdfJs() {
  if (!lib) {
    lib = await import('../vendor/pdfjs/pdf.js');
    lib.GlobalWorkerOptions.workerSrc = new URL('./pdf-worker.js', import.meta.url).href;
  }
  return lib;
}

/** → [ [ { s, x, y, w, h } ] ] : une liste de textes par page, y vers le haut. */
export async function pdfItems(buffer, password) {
  const { getDocument } = await loadPdfJs();
  const doc = await getDocument({ data: new Uint8Array(buffer), password, isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise;
  try {
    const pages = [];
    for (let n = 1; n <= Math.min(doc.numPages, 60); n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      pages.push(items.filter(i => i.str?.trim() && Math.abs(i.transform[1]) < 0.01).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: i.height || Math.abs(i.transform[3]) || 9 })));
    }
    return pages;
  } finally { doc.loadingTask?.destroy?.(); }
}
