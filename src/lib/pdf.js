// Builds a real, attachable PDF from the on-screen report pages.
// Each .report-page is rendered at a fixed letter-size width, then split across PDF pages at
// natural breaks (never through a photo, table row or signature block).
import { jsPDF } from 'jspdf';
import { toCanvas } from 'html-to-image';

const PAGE_W_IN = 8.5;
const PAGE_H_IN = 11;
const MARGIN_IN = 0.5;
const CSS_PX_PER_IN = 96;
const CONTENT_W = (PAGE_W_IN - MARGIN_IN * 2) * CSS_PX_PER_IN; // 720 css px
const CONTENT_H = (PAGE_H_IN - MARGIN_IN * 2) * CSS_PX_PER_IN; // 960 css px
const SCALE = 2;

function breakPoints(el, totalH) {
  const top0 = el.getBoundingClientRect().top;
  const blocks = [...el.querySelectorAll('.avoid-break, tr, figure, p, h2, header, footer')].map((n) => {
    const r = n.getBoundingClientRect();
    return [r.top - top0, r.bottom - top0];
  });
  const headings = [...el.querySelectorAll('h2')].map((n) => n.getBoundingClientRect().top - top0);
  const cuts = [];
  let start = 0;
  while (totalH - start > CONTENT_H) {
    const limit = start + CONTENT_H;
    const crossing = blocks.filter(([t, b]) => t < limit && b > limit && t > start + 80 && b - t < CONTENT_H);
    let cut = crossing.length ? Math.min(...crossing.map(([t]) => t)) - 8 : limit;
    // Never leave a section heading stranded at the bottom of a page.
    const orphan = headings.filter((t) => t < cut && t > cut - 90 && t > start + 80);
    if (orphan.length) cut = Math.min(...orphan) - 8;
    cuts.push(cut);
    start = cut;
  }
  return cuts;
}

export async function buildPdf(rootId, { title = 'Report', author = 'Deposit Shield' } = {}) {
  const root = document.getElementById(rootId);
  if (!root) throw new Error('Report not found');
  await document.fonts?.ready;

  const host = document.createElement('div');
  host.className = 'pdf-render';
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${CONTENT_W}px;background:#fff;`;
  document.body.appendChild(host);

  const pdf = new jsPDF({ unit: 'in', format: 'letter', compress: true });
  pdf.setProperties({ title, author, creator: 'Deposit Shield' });
  let first = true;

  try {
    for (const page of root.querySelectorAll('.report-page')) {
      const clone = page.cloneNode(true);
      host.replaceChildren(clone);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const totalH = clone.scrollHeight;
      const cuts = breakPoints(clone, totalH);
      const canvas = await toCanvas(clone, { pixelRatio: SCALE, backgroundColor: '#ffffff', width: CONTENT_W, height: totalH, cacheBust: false });

      const bounds = [0, ...cuts, totalH];
      for (let i = 0; i < bounds.length - 1; i++) {
        const y0 = bounds[i];
        const h = bounds[i + 1] - y0;
        if (h < 4) continue;
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = Math.ceil(h * SCALE);
        const ctx = slice.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, -y0 * SCALE);
        if (!first) pdf.addPage('letter');
        first = false;
        pdf.addImage(slice.toDataURL('image/jpeg', 0.88), 'JPEG', MARGIN_IN, MARGIN_IN, PAGE_W_IN - MARGIN_IN * 2, h / CSS_PX_PER_IN, undefined, 'FAST');
      }
    }
    const total = pdf.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      pdf.setPage(i);
      pdf.setFontSize(7);
      pdf.setTextColor(140);
      pdf.text(`${title}  ·  Page ${i} of ${total}`, MARGIN_IN, PAGE_H_IN - 0.25);
    }
  } finally {
    host.remove();
  }
  return pdf.output('blob');
}
