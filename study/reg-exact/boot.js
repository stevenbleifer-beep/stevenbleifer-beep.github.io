import { startApp } from '../reg/core.js';
import { SECTION_META } from '../reg/sections.js';
import { esc } from '../reg/render.js';
import { parseDeckPdf, renderOriginal, kvGet, kvSet, kvClear, fileKey } from './importer.js';

const main = document.querySelector('#app');

function buildSets(cards) {
  const sets = SECTION_META.map(m => ({
    ...m,
    cards: cards.filter(c => c.section === m.id).sort((a, b) => a.n - b.n),
  })).filter(s => s.cards.length);
  const all = { id: 'ALL', title: 'All of REG', blurb: 'Every imported card in one set', cards: sets.flatMap(s => s.cards) };
  return { SETS: sets, ALL_SET: all, setById: id => (id === 'ALL' ? all : sets.find(s => s.id === id)) };
}

function importScreen(again) {
  document.body.dataset.mode = 'import';
  main.innerHTML = `
  <section class="hero">
    <p class="eyebrow">CPA EXAM · TAXATION & REGULATION · EXACT WORDING</p>
    <h1>REG — Becker Cards<span class="cursor" aria-hidden="true">_</span></h1>
    <p class="intro">Load your Becker REG flashcard PDFs (REG-01 through REG-06) and this page rebuilds every card word for word, with Flashcards, Learn, Test, and Match.</p>
  </section>
  <section class="import-box">
    <h2>${again ? 'Re-import your PDFs' : 'Import your flashcard PDFs'}</h2>
    <p class="muted">Your files are read right here in your browser. Nothing is uploaded — the cards are saved only on this device. Do this once per browser — you can add files in batches.</p>
    <label class="drop" id="drop">Drop the PDFs here, or <u>choose files</u><input type="file" id="pdfs" accept="application/pdf,.pdf" multiple></label>
    <div class="import-log" id="log" aria-live="polite"></div>
    ${again ? '<p><a href="./">Cancel</a></p>' : ''}
  </section>
  <p class="crosslink">No PDFs on this device? <a href="../reg/">Use the reworded REG flashcards →</a></p>`;
  const drop = document.querySelector('#drop'), input = document.querySelector('#pdfs');
  input.addEventListener('change', () => run([...input.files]));
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); run([...e.dataTransfer.files]); });
}

async function run(files) {
  const log = document.querySelector('#log');
  const say = (msg, cls = '') => { log.innerHTML += `<div class="${cls}">${esc(msg)}</div>`; };
  files = files.filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
  if (!files.length) return say('Those weren’t PDF files.', 'warn');
  document.querySelector('#pdfs').disabled = true;
  const cards = [], keep = [];
  for (const f of files) {
    if (f.size > 40e6) { say(`${f.name}: skipped (over 40 MB)`, 'warn'); continue; }
    const line = document.createElement('div'); line.textContent = `${f.name}: reading…`; log.append(line);
    try {
      const bytes = await f.arrayBuffer();
      const key = await fileKey(bytes);
      const found = await parseDeckPdf(bytes, key, (p, n) => { line.textContent = `${f.name}: page ${p} of ${n}…`; });
      if (!found.length) { line.textContent = `${f.name}: no Becker flashcards found — skipped`; line.className = 'warn'; continue; }
      const secs = [...new Set(found.map(c => c.section || '?'))].join(', ');
      line.textContent = `${f.name}: ${found.length} cards (${secs})`; line.className = 'ok';
      cards.push(...found); keep.push({ key, bytes, name: f.name });
    } catch (err) { line.textContent = `${f.name}: could not read (${err.message})`; line.className = 'warn'; }
  }
  // merge with cards already in this browser; a re-imported card replaces its old copy
  const seen = new Map();
  for (const c of (await kvGet('cards').catch(() => null)) || []) seen.set(c.id, c);
  const before = seen.size;
  for (const c of cards) { if (!c.section) continue; c.id = `${c.section}-${c.fc}`; seen.set(c.id, c); }
  const unique = [...seen.values()];
  if (!keep.length || !unique.length) { say('No cards were imported.', 'warn'); document.querySelector('#pdfs').disabled = false; return; }
  for (const k of keep) await kvSet('pdf:' + k.key, k.bytes);
  await kvSet('cards', unique);
  const old = (await kvGet('meta').catch(() => null)) || { files: [] };
  await kvSet('meta', { at: Date.now(), files: [...new Set([...(old.files || []), ...keep.map(k => k.name)])] });
  say(`Saved — ${unique.length} cards in this browser${before ? ` (${unique.length - before} new)` : ''}. Opening…`, 'ok');
  setTimeout(() => { location.hash = ''; location.reload(); }, 700);
}

async function boot() {
  let cards = null, meta = null;
  try { [cards, meta] = await Promise.all([kvGet('cards'), kvGet('meta')]); }
  catch { main.innerHTML = '<p class="summary">This browser is blocking local storage (IndexedDB), so imported cards can’t be kept. Try a normal (non-private) window.</p>'; return; }
  if (location.hash === '#import' || !Array.isArray(cards) || !cards.length) return importScreen(Array.isArray(cards) && cards.length > 0);
  const { SETS, ALL_SET, setById } = buildSets(cards);
  startApp({
    SETS, ALL_SET, setById,
    key: 'steven-reg-exact-v1',
    exportName: 'reg-exact-progress.json',
    eyebrow: 'CPA EXAM · TAXATION & REGULATION · EXACT WORDING',
    title: 'REG — Becker Cards',
    intro: all => `${all.cards.length} cards imported from your PDFs${meta?.at ? ` on ${new Date(meta.at).toLocaleDateString()}` : ''} — Becker's exact wording, stored only in this browser. Tap 🖼 on any card to see the original.`,
    homeExtra: () => `<section class="tools import-tools"><a class="btn" href="#import" data-act="reimport">Re-import PDFs</a>
      <button class="quiet danger-text" data-act="forget">Remove imported cards from this browser…</button>
      <a class="quiet" href="../reg/">Reworded REG cards →</a></section>`,
    original: renderOriginal,
    onAction: async act => {
      if (act === 'reimport') { location.hash = '#import'; location.reload(); }
      if (act === 'forget' && confirm('Remove the imported cards and stored PDFs from this browser? Your study progress is kept.')) { await kvClear(); location.hash = ''; location.reload(); }
    },
  });
}
boot();
