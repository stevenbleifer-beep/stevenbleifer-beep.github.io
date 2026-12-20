// Reads Becker REG flashcard PDFs in the browser and rebuilds each card with its exact wording.
// Nothing is uploaded anywhere: the PDF bytes and the extracted cards stay in this browser (IndexedDB).
const PDFJS = new URL('./vendor/pdf.min.mjs', import.meta.url).href;
const WORKER = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
let lib;
async function pdfjs() {
  if (!lib) { lib = await import(PDFJS); lib.GlobalWorkerOptions.workerSrc = WORKER; }
  return lib;
}
export async function openPdf(bytes) {
  const { getDocument } = await pdfjs();
  return getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false }).promise;
}

/* ---------- tiny IndexedDB key/value store ---------- */
const DB = 'steven-reg-exact', STORE = 'kv';
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
export async function kvGet(k) { const d = await db(); return new Promise((res, rej) => { const q = d.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
export async function kvSet(k, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
export async function kvClear() { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).clear(); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }

/* ---------- card layout (points, top-down) ---------- */
// Each landscape page holds two cards: question on the left half, answer on the right half.
const HALF = 288, SPLIT = 420;
const COL = { q: { base: 42, right: 410 }, a: { base: 427, right: 800 } };
const CROP = [[30, 30, 812, 290], [30, 288, 812, 548]];

async function renderPage(page, scale) {
  const vp = page.getViewport({ scale });
  const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return { c, ctx };
}

// Bullets are drawn shapes, not text, so look for ink just left of an indented line.
function hasBullet(ctx, scale, x0, baseTop, side) {
  const from = Math.max(x0 - 20, COL[side].base + 2), to = x0 - 4;
  if (to - from < 3) return false;
  const x = Math.round(from * scale), w = Math.round((to - from) * scale);
  const y = Math.round((baseTop - 7) * scale), h = Math.round(6 * scale);
  const px = ctx.getImageData(x, y, w, h).data;
  let ink = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i] < 170 && px[i + 1] < 170 && px[i + 2] < 170) ink++;
  return ink >= 3;
}

function linesOf(items) {
  const rows = [];
  for (const it of [...items].sort((a, b) => a.base - b.base || a.x - b.x)) {
    const row = rows.find(r => Math.abs(r.base - it.base) < 3);
    if (row) row.items.push(it); else rows.push({ base: it.base, items: [it] });
  }
  rows.sort((a, b) => a.base - b.base);
  return rows.map(r => {
    r.items.sort((a, b) => a.x - b.x);
    let text = '', end = null;
    for (const it of r.items) {
      if (end != null) {
        const gap = it.x - end;
        if (gap > 12) text = text.replace(/\s+$/, '') + ' | ';
        else if (gap > 1.2 && !/\s$/.test(text) && !/^\s/.test(it.str)) text += ' ';
      }
      text += it.str; end = it.x + it.w;
    }
    return { base: r.base, x0: r.items[0].x, x1: end, text: text.replace(/\s+/g, ' ').trim() };
  }).filter(l => l.text);
}

// Turn positioned lines into the shared card markup: paragraphs, "- " bullets, "  - " sub-bullets.
function toMarkup(lines, side, ctx, scale, label) {
  if (lines[0] && lines[0].text === label) lines = lines.slice(1);
  const out = []; let prev = null;
  for (const l of lines) {
    const off = l.x0 - COL[side].base;
    const bullet = off > 10 && hasBullet(ctx, scale, l.x0, l.base, side);
    const level = off > 36 ? 2 : 1;
    const gap = prev ? l.base - prev.base : 0;
    const wrapped = prev && !bullet && gap <= 16 && prev.x1 > COL[side].right - 75 && l.x0 >= prev.textX - 4;
    if (wrapped) { out[out.length - 1] += ' ' + l.text; }
    else {
      if (prev && gap > 18) out.push('');
      out.push(bullet ? (level === 2 ? '  - ' : '- ') + l.text : l.text);
    }
    prev = { base: l.base, x1: l.x1, textX: wrapped ? prev.textX : l.x0 };
  }
  return out;
}

/* ---------- parse one PDF ---------- */
export async function parseDeckPdf(bytes, fileKey, onPage) {
  const doc = await openPdf(bytes);
  const cards = []; const scale = 1.5;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const H = page.getViewport({ scale: 1 }).height;
    const { ctx } = await renderPage(page, scale);
    const tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => {
      const [a, b, c, d, e, f] = i.transform;
      const size = Math.hypot(c, d) || Math.hypot(a, b);
      return { str: i.str, x: e, base: H - f, size, w: i.width };
    });
    for (let h = 0; h < 2; h++) {
      const mine = items.filter(i => (i.base - i.size < HALF) === (h === 0));
      const fc = mine.find(i => /^FC-\d+/.test(i.str.trim()));
      if (!fc) continue;
      const num = mine.find(i => /^#\d+$/.test(i.str.trim()));
      const sec = mine.find(i => i.size > 25 && /^R\d$/.test(i.str.trim()));
      const topic = mine.filter(i => i.size > 10 && i.size < 14).sort((a, b) => a.base - b.base || a.x - b.x).map(i => i.str.trim()).join(' ');
      const body = mine.filter(i => i.size > 8 && i.size < 10);
      const qLines = linesOf(body.filter(i => i.x < SPLIT));
      const aLines = linesOf(body.filter(i => i.x >= SPLIT));
      let q = toMarkup(qLines, 'q', ctx, scale, 'Question').filter(Boolean);
      let cue = '';
      if (q.length > 1 && /^[A-Z][A-Z\- ]{1,14}$/.test(q[q.length - 1])) cue = q.pop();
      const a = toMarkup(aLines, 'a', ctx, scale, 'Answer').join('\n').replace(/\n{3,}/g, '\n\n').trim();
      cards.push({
        fc: fc.str.trim(), n: num ? +num.str.trim().slice(1) : cards.length + 1,
        section: sec ? sec.str.trim() : '', topic, q: q.join(' ').trim(), cue, a,
        src: { f: fileKey, p, h },
      });
    }
    onPage?.(p, doc.numPages);
  }
  await doc.destroy();
  return cards;
}

/* ---------- draw the original card ---------- */
const docCache = new Map();
export async function renderOriginal(card) {
  let doc = docCache.get(card.src.f);
  if (!doc) {
    const bytes = await kvGet('pdf:' + card.src.f);
    if (!bytes) throw Error('the PDF is no longer stored in this browser — re-import it');
    doc = await openPdf(bytes); docCache.set(card.src.f, doc);
  }
  const page = await doc.getPage(card.src.p);
  const scale = 2.2; const { c } = await renderPage(page, scale);
  const [x0, y0, x1, y1] = CROP[card.src.h];
  const out = document.createElement('canvas');
  out.width = Math.round((x1 - x0) * scale); out.height = Math.round((y1 - y0) * scale);
  out.getContext('2d').drawImage(c, x0 * scale, y0 * scale, out.width, out.height, 0, 0, out.width, out.height);
  out.setAttribute('role', 'img'); out.setAttribute('aria-label', `Original card: ${card.q}`);
  return out;
}

export async function fileKey(bytes) {
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}
