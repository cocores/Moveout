// Export helpers: print-to-PDF, self-contained HTML packet (shareable file), email draft.

export function printReport() {
  window.print();
}

function collectCss() {
  let css = '';
  for (const sheet of [...document.styleSheets]) {
    try {
      css += [...sheet.cssRules].map((r) => r.cssText).join('\n');
    } catch {
      /* cross-origin sheet: skip */
    }
  }
  return css;
}

/** Builds a standalone HTML file (all photos inlined) from the report element. */
export function buildHtmlPacket(elementId, title) {
  const el = document.getElementById(elementId);
  if (!el) throw new Error('Report not found');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title.replace(/</g, '&lt;')}</title><style>${collectCss()}
body{background:#e2e8f0;margin:0;padding:16px}.report-page{margin:0 auto 16px}</style></head><body>${el.outerHTML}</body></html>`;
}

const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

export async function shareOrDownload(elementId, title) {
  const html = buildHtmlPacket(elementId, title);
  const filename = `${slug(title)}.html`;
  const file = new File([html], filename, { type: 'text/html' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text: title });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

export function mailto(to, subject, body) {
  return `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
