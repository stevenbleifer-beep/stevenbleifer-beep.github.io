import { plain, renderRich, esc } from './render.js';

// Shared study engine for the REG pages. startApp() supplies the card sets and the storage key.
let SETS, ALL_SET, setById, CFG;

/* ---------- saved progress ---------- */
let KEY;
const blank = () => ({ v: 1, cards: {}, prefs: { front: 'q', learnAnswer: 'a', learnTypes: ['mc', 'written'] }, scope: {}, match: {}, tests: [] });
let S;
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.v === 1) { const b = blank(); return { ...b, ...raw, prefs: { ...b.prefs, ...raw.prefs } }; }
  } catch { /* fall through */ }
  return blank();
}
let saveOk = true;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk = true; } catch { saveOk = false; } }
const rec = id => S.cards[id] || (S.cards[id] = { star: false, lvl: 0, known: 0, seen: 0, miss: 0 });
const peek = id => S.cards[id] || { star: false, lvl: 0, known: 0, seen: 0, miss: 0 };

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const main = $('#app');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const words = s => plain(s).toLowerCase().replace(/[^a-z0-9$%.½\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
const STOP = new Set('the and for are but not you all any can her was one our out has have had his how its may who did get let say she too use that with this from they them then than will what when your into only also each been were more most such some these those which while there their would could should about after before other under over very just like does done'.split(' '));
function overlap(typed, answer) {
  const want = [...new Set(words(answer))]; if (!want.length) return 0;
  const got = new Set(words(typed));
  return want.filter(w => got.has(w) || [...got].some(g => g.length > 4 && (w.startsWith(g) || g.startsWith(w)))).length / want.length;
}
const norm = s => plain(s).toLowerCase().replace(/[^a-z0-9]/g, '');
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain(text).replace(/•/g, ''));
  u.rate = 1.02; speechSynthesis.speak(u);
}
const fmtTime = ms => (ms / 1000).toFixed(1) + 's';
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/* scope = which cards of a set you're studying (topic + starred filter) */
function scopeOf(set) { return S.scope[set.id] || { topic: 'all', starred: false }; }
function scoped(set) {
  const sc = scopeOf(set);
  return set.cards.filter(c => (sc.topic === 'all' || c.topic === sc.topic) && (!sc.starred || peek(c.id).star));
}
function topicsOf(set) { return [...new Set(set.cards.map(c => c.topic))]; }
function mastery(cards) {
  let m = 0, f = 0;
  for (const c of cards) { const l = peek(c.id).lvl; if (l >= 2) m++; else if (l === 1) f++; }
  return { mastered: m, familiar: f, fresh: cards.length - m - f, total: cards.length };
}
function optionsFor(card, pool, field) {
  const val = c => (field === 'q' ? c.q : c.a);
  const same = pool.filter(c => c.id !== card.id && c.topic === card.topic);
  const near = pool.filter(c => c.id !== card.id && c.topic !== card.topic && c.section === card.section);
  const far = pool.filter(c => c.id !== card.id && c.section !== card.section);
  const picks = []; const seen = new Set([norm(val(card))]);
  for (const c of [...shuffle(same), ...shuffle(near), ...shuffle(far)]) {
    const k = norm(val(c)); if (seen.has(k)) continue; seen.add(k); picks.push(c); if (picks.length === 3) break;
  }
  return shuffle([card, ...picks]);
}

/* ---------- router ---------- */
let view = null; // per-mode runtime state
function route() {
  if (!CFG) return; // not started yet (e.g. the import screen is showing)
  if (window.speechSynthesis) speechSynthesis.cancel();
  stopTimers();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const set = parts[0] && setById(parts[0]);
  document.body.dataset.mode = parts[1] || (set ? 'set' : 'home');
  if (!set) return renderHome();
  const m = parts[1];
  if (m === 'flashcards') return startFlash(set);
  if (m === 'learn') return startLearn(set);
  if (m === 'test') return startTest(set);
  if (m === 'match') return startMatch(set);
  return renderSet(set);
}
window.addEventListener('hashchange', route);
const go = h => { if (location.hash === h) route(); else location.hash = h; };

/* ---------- home ---------- */
function setCard(set) {
  const m = mastery(set.cards);
  const stars = set.cards.filter(c => peek(c.id).star).length;
  return `<a class="set-card" href="#/${set.id}">
    <div class="set-top"><span class="set-code">${set.id === 'ALL' ? 'REG' : set.id}</span><span class="set-count">${set.cards.length} cards</span></div>
    <h3>${esc(set.title)}</h3><p>${esc(set.blurb)}</p>
    <div class="bar" aria-label="${m.mastered} of ${m.total} mastered"><i class="b-m" style="width:${pct(m.mastered, m.total)}%"></i><i class="b-f" style="width:${pct(m.familiar, m.total)}%"></i></div>
    <div class="set-meta"><span>${m.mastered} mastered</span><span>${m.familiar} familiar</span>${stars ? `<span>★ ${stars}</span>` : ''}</div>
  </a>`;
}
function renderHome() {
  const m = mastery(ALL_SET.cards);
  main.innerHTML = `
  <section class="hero">
    <p class="eyebrow">${esc(CFG.eyebrow)}</p>
    <h1>${esc(CFG.title)}<span class="cursor" aria-hidden="true">_</span></h1>
    <p class="intro">${CFG.intro(ALL_SET)}</p>
    <div class="hero-stats"><div><b>${m.mastered}</b>mastered</div><div><b>${m.familiar}</b>familiar</div><div><b>${m.fresh}</b>not studied</div></div>
  </section>
  <h2 class="section-h">Study sets</h2>
  <div class="set-grid">${SETS.map(setCard).join('')}</div>
  <h2 class="section-h">Everything at once</h2>
  <div class="set-grid one">${setCard(ALL_SET)}</div>
  ${CFG.homeExtra ? CFG.homeExtra() : ''}
  <section class="tools">
    <button class="quiet" data-act="export">Export progress</button>
    <label class="quiet file">Import progress<input type="file" id="import" accept="application/json,.json"></label>
    <button class="quiet danger-text" data-act="reset-all">Reset all progress…</button>
    <p class="muted">${saveOk ? 'Progress is stored only in this browser — no account, no sync.' : 'This browser is blocking storage, so progress will not be saved.'}</p>
  </section>`;
  $('#import').addEventListener('change', importProgress);
}
async function importProgress(e) {
  const f = e.target.files[0]; if (!f) return;
  try {
    if (f.size > 3e6) throw Error('too large');
    const raw = JSON.parse(await f.text());
    if (!raw || raw.v !== 1 || typeof raw.cards !== 'object') throw Error('not a REG progress file');
    const b = blank(); S = { ...b, ...raw, prefs: { ...b.prefs, ...raw.prefs } }; save(); toast('Progress imported'); route();
  } catch (err) { toast('Could not import: ' + err.message); }
}

/* ---------- set overview ---------- */
function scopeBar(set, label = 'Studying') {
  const sc = scopeOf(set); const n = scoped(set).length;
  return `<div class="scope">
    <label>${label}
      <select data-scope="topic"><option value="all">All topics (${set.cards.length})</option>
        ${topicsOf(set).map(t => `<option value="${esc(t)}" ${sc.topic === t ? 'selected' : ''}>${esc(t)} (${set.cards.filter(c => c.topic === t).length})</option>`).join('')}
      </select></label>
    <label class="check"><input type="checkbox" data-scope="starred" ${sc.starred ? 'checked' : ''}> Starred only</label>
    <span class="muted">${n} card${n === 1 ? '' : 's'} selected</span>
  </div>`;
}
function renderSet(set, query = '') {
  const cards = scoped(set); const m = mastery(cards);
  const q = query.toLowerCase();
  const list = cards.filter(c => !q || (c.q + ' ' + plain(c.a) + ' ' + c.topic + ' ' + c.cue).toLowerCase().includes(q));
  const best = S.match[set.id + '|' + scopeKey(set)];
  const tests = S.tests.filter(t => t.set === set.id).slice(-3).reverse();
  main.innerHTML = `
  <a class="back" href="#/">← All REG sets</a>
  <section class="set-head">
    <div><p class="eyebrow">${set.id === 'ALL' ? 'R1–R6' : set.id} · ${set.cards.length} CARDS</p><h1>${esc(set.title)}</h1><p class="intro">${esc(set.blurb)}</p></div>
  </section>
  ${scopeBar(set)}
  <nav class="modes" aria-label="Study modes">
    <a class="mode" href="#/${set.id}/flashcards"><span class="ico">▤</span><b>Flashcards</b><small>Flip, shuffle, sort into know / still learning</small></a>
    <a class="mode" href="#/${set.id}/learn"><span class="ico">◎</span><b>Learn</b><small>Adaptive rounds: multiple choice, then written</small></a>
    <a class="mode" href="#/${set.id}/test"><span class="ico">✎</span><b>Test</b><small>Graded practice test you configure</small></a>
    <a class="mode" href="#/${set.id}/match"><span class="ico">⧉</span><b>Match</b><small>Race the clock pairing questions and answers${best ? ` · best ${fmtTime(best)}` : ''}</small></a>
  </nav>
  <section class="progress-panel">
    <h2>Your progress</h2>
    <div class="bar big"><i class="b-m" style="width:${pct(m.mastered, m.total)}%"></i><i class="b-f" style="width:${pct(m.familiar, m.total)}%"></i></div>
    <div class="legend"><span><i class="dot b-m"></i>${m.mastered} mastered</span><span><i class="dot b-f"></i>${m.familiar} familiar</span><span><i class="dot b-n"></i>${m.fresh} not studied</span>
    ${tests.length ? `<span class="muted">Recent tests: ${tests.map(t => `${t.score}%`).join(' · ')}</span>` : ''}
    <button class="quiet" data-act="reset-set" data-set="${set.id}">Reset this set…</button></div>
  </section>
  <section class="terms">
    <div class="terms-head"><h2>Terms in this set (${list.length})</h2>
      <input type="search" id="term-search" placeholder="Search questions and answers" value="${esc(query)}" maxlength="120"></div>
    ${list.map(c => termRow(c, set.id === 'ALL')).join('') || '<p class="muted">No cards match.</p>'}
  </section>`;
  const s = $('#term-search');
  s.addEventListener('input', () => { const pos = s.selectionStart; renderSet(set, s.value); const n = $('#term-search'); n.focus(); n.setSelectionRange(pos, pos); });
}
function termRow(c, showSec) {
  const r = peek(c.id);
  const lvl = r.lvl >= 2 ? 'mastered' : r.lvl === 1 ? 'familiar' : '';
  return `<article class="term">
    <div class="t-q"><small>${showSec ? c.section + ' · ' : ''}${esc(c.topic)}${lvl ? ` · <em class="lvl ${lvl}">${lvl}</em>` : ''}</small><p>${esc(c.q)}</p>${c.cue ? `<span class="cue">Mnemonic: ${esc(c.cue)}</span>` : ''}</div>
    <div class="t-a rich">${renderRich(c.a)}</div>
    <div class="t-act"><button class="icon star ${r.star ? 'on' : ''}" data-act="star" data-id="${c.id}" aria-pressed="${r.star}" title="Star">★</button>
    <button class="icon" data-act="speak" data-id="${c.id}" title="Read aloud">🔊</button>${CFG.original ? `<button class="icon" data-act="original" data-id="${c.id}" title="Show the original card">🖼</button>` : ''}</div>
  </article>`;
}
const scopeKey = set => { const sc = scopeOf(set); return sc.topic + (sc.starred ? '*' : ''); };
const cardById = id => ALL_SET.cards.find(c => c.id === id);

/* ---------- flashcards ---------- */
function startFlash(set) {
  const cards = scoped(set);
  view = { kind: 'flash', set, base: cards.map(c => c.id), order: cards.map(c => c.id), i: 0, flipped: false, shuffled: false, track: !!S.prefs.track, know: [], learning: [], auto: null };
  renderFlash();
}
function renderFlash() {
  const v = view, set = v.set;
  if (!v.order.length) return emptyScope(set, 'Flashcards');
  if (v.i >= v.order.length) return flashSummary();
  const c = cardById(v.order[v.i]); const r = peek(c.id);
  const front = S.prefs.front === 'a' ? 'a' : 'q';
  const faceQ = `<div class="face-label">Question</div><div class="face-topic">${esc(c.topic)}</div><p class="big-q">${esc(c.q)}</p>${c.cue ? `<div class="cue">Mnemonic: ${esc(c.cue)}</div>` : ''}`;
  const faceA = `<div class="face-label">Answer</div><div class="rich">${renderRich(c.a)}</div>`;
  main.innerHTML = `
  ${modeHead(set, 'Flashcards')}
  ${scopeBar(set)}
  <div class="flash-wrap">
    <div class="counter">${v.i + 1} / ${v.order.length}${v.track ? ` · <span class="k-learning">${v.learning.length} still learning</span> · <span class="k-know">${v.know.length} know</span>` : ''}</div>
    <div class="bar thin"><i class="b-m" style="width:${pct(v.i, v.order.length)}%"></i></div>
    <div class="flashcard ${v.flipped ? 'flipped' : ''}" id="fc" tabindex="0" role="button" aria-label="Flashcard — press space to flip">
      <div class="fc-inner">
        <div class="fc-face fc-front">${front === 'q' ? faceQ : faceA}</div>
        <div class="fc-face fc-back">${front === 'q' ? faceA : faceQ}</div>
      </div>
      <div class="fc-tools"><button class="icon star ${r.star ? 'on' : ''}" data-act="star" data-id="${c.id}" title="Star (S)">★</button><button class="icon" data-act="speak-face" title="Read aloud">🔊</button>${CFG.original ? `<button class="icon" data-act="original" data-id="${c.id}" title="Show the original card (O)">🖼</button>` : ''}</div>
    </div>
    ${v.track
      ? `<div class="flash-nav track"><button class="learning" data-act="fc-mark" data-k="learning">✕ Still learning <kbd>1</kbd></button><button data-act="fc-prev" title="Undo (←)">↶</button><button class="know" data-act="fc-mark" data-k="know">Know ✓ <kbd>2</kbd></button></div>`
      : `<div class="flash-nav"><button data-act="fc-prev" aria-label="Previous card">←</button><button class="primary" data-act="fc-flip">Flip <kbd>space</kbd></button><button data-act="fc-next" aria-label="Next card">→</button></div>`}
    <div class="flash-opts">
      <label class="check"><input type="checkbox" data-act="fc-track" ${v.track ? 'checked' : ''}> Track progress</label>
      <button class="quiet ${v.shuffled ? 'on' : ''}" data-act="fc-shuffle">⤮ Shuffle ${v.shuffled ? 'on' : 'off'}</button>
      <button class="quiet ${v.auto ? 'on' : ''}" data-act="fc-auto">▶ Autoplay ${v.auto ? 'on' : 'off'}</button>
      <button class="quiet" data-act="fc-front">Front: ${front === 'q' ? 'question' : 'answer'}</button>
      <button class="quiet" data-act="fc-restart">↺ Restart</button>
    </div>
    <p class="keys muted">Keys: space flip · ← → move · 1 still learning · 2 know · S star</p>
  </div>`;
  rec(c.id).seen++; save();
}
function flashSummary() {
  const v = view, set = v.set;
  main.innerHTML = `${modeHead(set, 'Flashcards')}
  <section class="summary">
    <h2>${v.track ? 'Round complete' : 'You went through every card'}</h2>
    ${v.track ? `<div class="sum-stats"><div class="k-know"><b>${v.know.length}</b>know</div><div class="k-learning"><b>${v.learning.length}</b>still learning</div></div>` : ''}
    <div class="actions">
      ${v.track && v.learning.length ? `<button class="primary" data-act="fc-again-missed">Keep reviewing ${v.learning.length} still-learning</button>` : ''}
      <button ${v.track && v.learning.length ? '' : 'class="primary"'} data-act="fc-restart">Restart all ${v.base.length}</button>
      <a class="btn" href="#/${set.id}/learn">Practice in Learn →</a>
    </div>
  </section>`;
}
function flashAct(act, el) {
  const v = view; if (!v || v.kind !== 'flash') return;
  if (act === 'fc-flip') { v.flipped = !v.flipped; $('#fc')?.classList.toggle('flipped', v.flipped); return; }
  if (act === 'fc-next') { if (v.i < v.order.length) { v.i++; v.flipped = false; renderFlash(); } return; }
  if (act === 'fc-prev') {
    if (v.i > 0) { v.i--; v.flipped = false; const id = v.order[v.i]; v.know = v.know.filter(x => x !== id); v.learning = v.learning.filter(x => x !== id); renderFlash(); }
    return;
  }
  if (act === 'fc-mark') {
    const id = v.order[v.i]; const r = rec(id);
    if (el.dataset.k === 'know') { v.know.push(id); r.known = 1; } else { v.learning.push(id); r.known = -1; r.miss++; }
    save(); v.i++; v.flipped = false; renderFlash(); return;
  }
  if (act === 'fc-track') { v.track = el.checked; S.prefs.track = v.track; save(); renderFlash(); return; }
  if (act === 'fc-shuffle') {
    v.shuffled = !v.shuffled; const rest = v.order.slice(v.i);
    v.order = [...v.order.slice(0, v.i), ...(v.shuffled ? shuffle(rest) : v.base.filter(id => rest.includes(id)))];
    v.flipped = false; renderFlash(); return;
  }
  if (act === 'fc-front') { S.prefs.front = S.prefs.front === 'a' ? 'q' : 'a'; save(); v.flipped = false; renderFlash(); return; }
  if (act === 'fc-restart') { v.order = v.shuffled ? shuffle(v.base) : [...v.base]; v.i = 0; v.know = []; v.learning = []; v.flipped = false; renderFlash(); return; }
  if (act === 'fc-again-missed') { v.order = v.shuffled ? shuffle(v.learning) : v.base.filter(id => v.learning.includes(id)); v.i = 0; v.know = []; v.learning = []; v.flipped = false; renderFlash(); return; }
  if (act === 'fc-auto') {
    if (v.auto) { clearInterval(v.auto); v.auto = null; }
    else v.auto = setInterval(() => {
      if (!view || view !== v) return;
      if (!v.flipped) { v.flipped = true; $('#fc')?.classList.add('flipped'); }
      else if (v.i < v.order.length - 1) { v.i++; v.flipped = false; renderFlash(); }
      else { clearInterval(v.auto); v.auto = null; renderFlash(); }
    }, 4500);
    renderFlash(); return;
  }
  if (act === 'speak-face') {
    const c = cardById(v.order[v.i]); const showingQ = (S.prefs.front === 'a') === v.flipped;
    speak(showingQ ? c.q : c.a);
  }
}

/* ---------- learn ---------- */
const ROUND = 7;
function startLearn(set) {
  const cards = scoped(set);
  view = { kind: 'learn', set, ids: cards.map(c => c.id), round: [], ri: 0, roundNo: 0, results: [], q: null, done: false };
  if (!cards.length) return emptyScope(set, 'Learn');
  nextRound();
}
function learnTypes() { const t = S.prefs.learnTypes.filter(x => x === 'mc' || x === 'written'); return t.length ? t : ['mc', 'written']; }
function nextRound() {
  const v = view;
  const open = v.ids.filter(id => peek(id).lvl < 2);
  if (!open.length) { v.done = true; return renderLearnDone(); }
  // Missed cards first, then cards in progress, then new ones — in set order within each group.
  const rank = id => { const r = peek(id); return r.miss && r.lvl === 0 ? 0 : r.lvl === 1 ? 1 : 2; };
  v.round = [...open].sort((a, b) => rank(a) - rank(b)).slice(0, ROUND);
  v.round = shuffle(v.round); v.ri = 0; v.results = []; v.roundNo++;
  askLearn();
}
function askLearn() {
  const v = view; const id = v.round[v.ri]; const c = cardById(id); const r = peek(id);
  const types = learnTypes();
  const type = types.length === 1 ? types[0] : r.lvl >= 1 ? 'written' : 'mc';
  const ansField = S.prefs.learnAnswer === 'q' ? 'q' : 'a';
  const pool = v.set.id === 'ALL' ? ALL_SET.cards : v.set.cards;
  v.q = { id, type, ansField, options: type === 'mc' ? optionsFor(c, pool, ansField).map(o => o.id) : [], answered: null };
  renderLearn();
}
function learnHeader() {
  const v = view; const m = mastery(v.ids.map(cardById));
  return `${modeHead(v.set, 'Learn', `<button class="quiet" data-act="learn-options">⚙ Options</button>`)}
  <div class="learn-progress">
    <div class="bar big"><i class="b-m" style="width:${pct(m.mastered, m.total)}%"></i><i class="b-f" style="width:${pct(m.familiar, m.total)}%"></i></div>
    <div class="legend"><span><i class="dot b-m"></i>${m.mastered} mastered</span><span><i class="dot b-f"></i>${m.familiar} familiar</span><span><i class="dot b-n"></i>${m.fresh} new</span><span class="muted">Round ${v.roundNo} · question ${Math.min(v.ri + 1, v.round.length)} of ${v.round.length}</span></div>
  </div>`;
}
function renderLearn() {
  const v = view, q = v.q, c = cardById(q.id);
  const prompt = q.ansField === 'a'
    ? `<div class="face-label">Question · ${esc(c.topic)}</div><p class="big-q">${esc(c.q)}</p>${c.cue ? `<div class="cue">Mnemonic: ${esc(c.cue)}</div>` : ''}`
    : `<div class="face-label">Answer · ${esc(c.topic)}</div><div class="rich">${renderRich(c.a)}</div>`;
  const correctText = q.ansField === 'a' ? c.a : c.q;
  let body = '';
  if (q.type === 'mc') {
    body = `<p class="ask">Choose the matching ${q.ansField === 'a' ? 'answer' : 'question'}</p><div class="choices">` +
      q.options.map((oid, n) => {
        const o = cardById(oid); const txt = q.ansField === 'a' ? o.a : o.q;
        let cls = '';
        if (q.answered) { if (oid === q.id) cls = 'right'; else if (oid === q.answered.pick) cls = 'wrong'; else cls = 'dim'; }
        return `<button class="choice ${cls}" data-act="learn-pick" data-id="${oid}" ${q.answered ? 'disabled' : ''}><kbd>${n + 1}</kbd><div class="rich">${q.ansField === 'a' ? renderRich(txt) : `<p>${esc(txt)}</p>`}</div></button>`;
      }).join('') + `</div>`;
    if (!q.answered) body += `<button class="quiet" data-act="learn-dunno">Don't know?</button>`;
  } else {
    if (!q.answered) {
      body = `<p class="ask">Type the ${q.ansField === 'a' ? 'answer' : 'question'} from memory</p>
      <textarea id="typed" rows="5" placeholder="Type your answer — key terms and numbers count most" maxlength="4000"></textarea>
      <div class="actions"><button class="primary" data-act="learn-submit">Answer <kbd>⌘↵</kbd></button><button class="quiet" data-act="learn-dunno">Don't know</button></div>`;
    } else {
      const a = q.answered; const short = norm(correctText).length < 40;
      body = `<div class="compare">
        <div><h4>You said</h4><div class="yours">${a.typed ? esc(a.typed).replace(/\n/g, '<br>') : '<em>Nothing — skipped</em>'}</div></div>
        <div><h4>Correct answer</h4><div class="rich">${q.ansField === 'a' ? renderRich(correctText) : `<p>${esc(correctText)}</p>`}</div></div></div>
        ${a.graded == null
          ? `<p class="ask">${short ? '' : `About ${Math.round(a.score * 100)}% of the key terms matched. `}Did you get it right?</p>
             <div class="actions"><button class="know" data-act="learn-self" data-ok="1">I got it right <kbd>2</kbd></button><button class="learning" data-act="learn-self" data-ok="0">I got it wrong <kbd>1</kbd></button></div>`
          : ''}`;
    }
  }
  const fb = q.answered && q.answered.graded != null
    ? `<div class="feedback ${q.answered.graded ? 'ok' : 'no'}"><b>${q.answered.graded ? pick(['Nice!', 'You got it!', 'Correct!', 'Great recall!']) : 'Not quite — study this one.'}</b>
       ${q.answered.graded && q.type === 'written' ? '' : q.answered.graded ? '' : '<span>It will come back later in this session.</span>'}
       ${q.type === 'written' && !q.answered.override ? `<button class="quiet" data-act="learn-override">Override: I was ${q.answered.graded ? 'wrong' : 'right'}</button>` : ''}
       <button class="primary" data-act="learn-next">Continue <kbd>↵</kbd></button></div>`
    : '';
  main.innerHTML = `${learnHeader()}<section class="learn-card ${q.type}">${prompt}</section><section class="learn-answer">${body}${fb}</section>`;
  if (q.type === 'written' && !q.answered) $('#typed')?.focus();
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function gradeLearn(ok) {
  const v = view, q = v.q; const r = rec(q.id);
  if (!q.prev) q.prev = { lvl: r.lvl, miss: r.miss };
  q.answered.graded = ok;
  if (ok) r.lvl = Math.min(2, r.lvl + 1);
  else { r.lvl = 0; r.miss++; }
  save();
}
function learnAct(act, el) {
  const v = view; if (!v || v.kind !== 'learn') return;
  const q = v.q;
  if (act === 'learn-pick' && !q.answered) { q.answered = { pick: el.dataset.id }; gradeLearn(el.dataset.id === q.id); return renderLearn(); }
  if (act === 'learn-dunno' && !q.answered) { q.answered = { pick: null, typed: '' }; if (q.type === 'mc') { gradeLearn(false); } else { q.answered.score = 0; gradeLearn(false); } return renderLearn(); }
  if (act === 'learn-submit' && !q.answered) {
    const typed = ($('#typed')?.value || '').trim(); if (!typed) return $('#typed')?.focus();
    const c = cardById(q.id); const correct = q.ansField === 'a' ? c.a : c.q;
    q.answered = { typed, score: overlap(typed, correct), graded: null };
    if (norm(correct).length < 40) gradeLearn(norm(typed) === norm(correct) || q.answered.score >= 0.8);
    return renderLearn();
  }
  if (act === 'learn-self' && q.answered && q.answered.graded == null) { gradeLearn(el.dataset.ok === '1'); q.answered.override = true; return renderLearn(); }
  if (act === 'learn-override' && q.answered) {
    // undo the automatic grade, then apply the opposite one
    const r = rec(q.id); r.lvl = q.prev.lvl; r.miss = q.prev.miss;
    gradeLearn(!q.answered.graded); q.answered.override = true; return renderLearn();
  }
  if (act === 'learn-next' && q.answered && q.answered.graded != null) {
    v.results.push({ id: q.id, ok: q.answered.graded });
    v.ri++;
    if (v.ri < v.round.length) return askLearn();
    return renderRoundSummary();
  }
  if (act === 'learn-continue') return nextRound();
  if (act === 'learn-options') return learnOptions();
  if (act === 'learn-save-options') {
    const types = [...document.querySelectorAll('[name=ltype]:checked')].map(i => i.value);
    S.prefs.learnTypes = types.length ? types : ['mc', 'written'];
    S.prefs.learnAnswer = document.querySelector('[name=lans]:checked')?.value || 'a';
    save(); $('#opts')?.close(); return askLearn();
  }
  if (act === 'learn-reset') {
    for (const id of v.ids) { const r = rec(id); r.lvl = 0; r.miss = 0; }
    save(); $('#opts')?.close(); view.roundNo = 0; return nextRound();
  }
}
function renderRoundSummary() {
  const v = view; const ok = v.results.filter(r => r.ok).length; const m = mastery(v.ids.map(cardById));
  main.innerHTML = `${learnHeader()}
  <section class="summary">
    <h2>Round ${v.roundNo} done — ${ok} of ${v.results.length} correct</h2>
    <p class="muted">${m.mastered} of ${m.total} cards mastered so far. Multiple choice moves a card to familiar; recalling it in writing masters it.</p>
    <ul class="round-list">${v.results.map(r => { const c = cardById(r.id); return `<li class="${r.ok ? 'ok' : 'no'}"><span>${r.ok ? '✓' : '✕'}</span>${esc(clip(c.q, 140))}</li>`; }).join('')}</ul>
    <div class="actions"><button class="primary" data-act="learn-continue">Continue to round ${v.roundNo + 1} <kbd>↵</kbd></button></div>
  </section>`;
}
function renderLearnDone() {
  const v = view;
  main.innerHTML = `${learnHeader()}
  <section class="summary"><h2>All ${v.ids.length} cards mastered 🎉</h2>
  <p>Every card in this selection has been recalled correctly in writing. Take a test to check yourself, or reset to go again.</p>
  <div class="actions"><a class="btn primary" href="#/${v.set.id}/test">Take a practice test</a><button data-act="learn-reset">Reset Learn progress for these cards</button></div></section>`;
}
function learnOptions() {
  const t = learnTypes();
  const d = $('#opts');
  d.innerHTML = `<h2>Learn options</h2>
  <fieldset><legend>Question types</legend>
    <label class="check"><input type="checkbox" name="ltype" value="mc" ${t.includes('mc') ? 'checked' : ''}> Multiple choice</label>
    <label class="check"><input type="checkbox" name="ltype" value="written" ${t.includes('written') ? 'checked' : ''}> Written</label></fieldset>
  <fieldset><legend>Answer with</legend>
    <label class="check"><input type="radio" name="lans" value="a" ${S.prefs.learnAnswer !== 'q' ? 'checked' : ''}> Answer (prompt shows the question)</label>
    <label class="check"><input type="radio" name="lans" value="q" ${S.prefs.learnAnswer === 'q' ? 'checked' : ''}> Question (prompt shows the answer)</label></fieldset>
  <div class="actions"><button class="primary" data-act="learn-save-options">Save</button><button data-act="close-dialog">Cancel</button><button class="danger" data-act="learn-reset">Reset Learn progress</button></div>`;
  d.showModal();
}

/* ---------- test ---------- */
function startTest(set) {
  const cards = scoped(set);
  view = { kind: 'test', set, ids: cards.map(c => c.id), stage: 'setup', items: [], submitted: false };
  if (!cards.length) return emptyScope(set, 'Test');
  renderTestSetup();
}
function renderTestSetup() {
  const v = view; const max = v.ids.length; const def = Math.min(20, max);
  main.innerHTML = `${modeHead(v.set, 'Test')}${scopeBar(v.set)}
  <section class="test-setup">
    <h2>Set up your test</h2>
    <label>Questions <span class="muted">(max ${max})</span><input type="number" id="t-count" min="1" max="${max}" value="${def}"></label>
    <fieldset><legend>Question types</legend>
      <label class="check"><input type="checkbox" name="ttype" value="tf" checked> True / False</label>
      <label class="check"><input type="checkbox" name="ttype" value="mc" checked> Multiple choice</label>
      <label class="check"><input type="checkbox" name="ttype" value="match" checked> Matching</label>
      <label class="check"><input type="checkbox" name="ttype" value="written"> Written</label>
    </fieldset>
    <fieldset><legend>Answer with</legend>
      <label class="check"><input type="radio" name="tans" value="a" checked> Answer</label>
      <label class="check"><input type="radio" name="tans" value="q"> Question</label>
    </fieldset>
    <button class="primary" data-act="test-create">Create test</button>
  </section>`;
}
function buildTest() {
  const v = view;
  const n = Math.max(1, Math.min(v.ids.length, parseInt($('#t-count').value, 10) || 1));
  let types = [...document.querySelectorAll('[name=ttype]:checked')].map(i => i.value); if (!types.length) types = ['mc'];
  const ans = document.querySelector('[name=tans]:checked')?.value || 'a';
  const pool = v.set.id === 'ALL' ? ALL_SET.cards : v.set.cards;
  const chosen = shuffle(v.ids).slice(0, n).map(cardById);
  // split cards across the chosen types, keeping each type's questions together like a printed test
  const buckets = Object.fromEntries(types.map(t => [t, []]));
  chosen.forEach((c, i) => buckets[types[i % types.length]].push(c));
  if (buckets.match && buckets.match.length < 2) { (buckets.mc || buckets.tf || buckets.written || (buckets.mc = [])).push(...buckets.match); delete buckets.match; }
  const items = [];
  for (const t of ['tf', 'mc', 'match', 'written']) {
    const list = buckets[t]; if (!list) continue;
    if (t === 'tf') for (const c of list) {
      const truth = Math.random() < 0.5; let shown = c;
      if (!truth) { const others = optionsFor(c, pool, ans).filter(o => o.id !== c.id); if (others.length) shown = others[0]; }
      items.push({ t, id: c.id, shown: shown.id, truth: shown.id === c.id, resp: null });
    }
    if (t === 'mc') for (const c of list) items.push({ t, id: c.id, options: optionsFor(c, pool, ans).map(o => o.id), resp: null });
    if (t === 'match') for (let i = 0; i < list.length; i += 5) {
      let group = list.slice(i, i + 5); if (group.length === 1 && items.length) { const last = items[items.length - 1]; if (last.t === 'match') { last.ids.push(group[0].id); last.order = shuffle(last.ids); continue; } }
      const ids = group.map(c => c.id); items.push({ t, ids, order: shuffle(ids), resp: {} });
    }
    if (t === 'written') for (const c of list) items.push({ t, id: c.id, resp: '', ok: null });
  }
  v.items = items; v.ans = ans; v.stage = 'take'; v.submitted = false;
  renderTest();
}
function renderTest() {
  const v = view; const A = v.ans; let num = 0;
  const val = c => (A === 'a' ? c.a : c.q);
  const showVal = c => (A === 'a' ? `<div class="rich">${renderRich(c.a)}</div>` : `<p>${esc(c.q)}</p>`);
  const prompt = c => (A === 'a' ? `<p class="big-q">${esc(c.q)}</p>` : `<div class="rich">${renderRich(c.a)}</div>`);
  const sections = { tf: 'True / False', mc: 'Multiple choice', match: 'Matching', written: 'Written' };
  let lastT = null, html = '';
  v.items.forEach((it, idx) => {
    if (it.t !== lastT) { html += `<h2 class="t-sec">${sections[it.t]}</h2>`; lastT = it.t; }
    const sub = v.submitted;
    if (it.t === 'tf') {
      num++; const c = cardById(it.id), s = cardById(it.shown); const ok = it.resp === it.truth;
      html += `<article class="tq ${sub ? (ok ? 'ok' : 'no') : ''}"><div class="tq-n">${num}</div><div class="tq-b">
        <div class="tf-grid"><div>${prompt(c)}</div><div class="tf-shown">${showVal(s)}</div></div>
        <div class="seg">${[true, false].map(b => `<button class="${it.resp === b ? 'sel' : ''} ${sub && b === it.truth ? 'right' : ''}" data-act="test-tf" data-i="${idx}" data-v="${b}" ${sub ? 'disabled' : ''}>${b ? 'True' : 'False'}</button>`).join('')}</div>
        ${sub && !ok ? `<div class="fix">Correct ${A === 'a' ? 'answer' : 'question'}:${showVal(c)}</div>` : ''}</div></article>`;
    }
    if (it.t === 'mc') {
      num++; const c = cardById(it.id); const ok = it.resp === it.id;
      html += `<article class="tq ${sub ? (ok ? 'ok' : 'no') : ''}"><div class="tq-n">${num}</div><div class="tq-b">${prompt(c)}
        <div class="choices">${it.options.map((oid, n) => { const o = cardById(oid); let cls = it.resp === oid ? 'sel' : ''; if (sub) cls += oid === it.id ? ' right' : it.resp === oid ? ' wrong' : ' dim';
          return `<button class="choice ${cls}" data-act="test-mc" data-i="${idx}" data-id="${oid}" ${sub ? 'disabled' : ''}><kbd>${'ABCD'[n]}</kbd>${showVal(o)}</button>`; }).join('')}</div></div></article>`;
    }
    if (it.t === 'match') {
      const letters = 'ABCDEFGHIJ';
      html += `<article class="tq match-block"><div class="tq-b">
        <p class="muted">Match each item to a lettered ${A === 'a' ? 'answer' : 'question'} on the right.</p>
        <div class="match-grid"><ol class="m-left">${it.ids.map(id => { num++; const c = cardById(id); const pickd = it.resp[id]; const ok = pickd === id;
          return `<li class="${sub ? (ok ? 'ok' : 'no') : ''}"><span class="tq-n">${num}</span><select data-act="test-match" data-i="${idx}" data-id="${id}" ${sub ? 'disabled' : ''}><option value="">—</option>${it.order.map((oid, k) => `<option value="${oid}" ${pickd === oid ? 'selected' : ''}>${letters[k]}</option>`).join('')}</select>
          <div>${A === 'a' ? `<p>${esc(c.q)}</p>` : `<div class="rich">${renderRich(c.a)}</div>`}${sub && !ok ? `<div class="fix">Answer: ${letters[it.order.indexOf(id)]}</div>` : ''}</div></li>`; }).join('')}</ol>
        <ol class="m-right">${it.order.map((oid, k) => `<li><b>${letters[k]}</b>${showVal(cardById(oid))}</li>`).join('')}</ol></div></div></article>`;
    }
    if (it.t === 'written') {
      num++; const c = cardById(it.id);
      html += `<article class="tq ${sub ? (it.ok ? 'ok' : 'no') : ''}"><div class="tq-n">${num}</div><div class="tq-b">${prompt(c)}
        ${sub ? `<div class="compare"><div><h4>You said</h4><div class="yours">${it.resp ? esc(it.resp).replace(/\n/g, '<br>') : '<em>No answer</em>'}</div></div><div><h4>Correct</h4>${showVal(c)}</div></div>
          <div class="seg"><span class="muted">Graded ${it.ok ? 'correct' : 'incorrect'} (${Math.round((it.score || 0) * 100)}% key-term match).</span><button data-act="test-flip" data-i="${idx}">Mark ${it.ok ? 'incorrect' : 'correct'}</button></div>`
          : `<textarea data-act="test-written" data-i="${idx}" rows="4" maxlength="4000" placeholder="Type your answer">${esc(it.resp)}</textarea>`}</div></article>`;
    }
  });
  const total = countQs(), score = v.submitted ? scoreTest() : 0;
  main.innerHTML = `${modeHead(v.set, 'Test')}
  ${v.submitted ? `<section class="score-card"><div class="ring" style="--p:${pct(score, total)}"><b>${pct(score, total)}%</b></div><div><h2>${score} of ${total} correct</h2><p class="muted">Written answers are graded on key-term overlap — flip any grade you disagree with and the score updates.</p>
    <div class="actions"><button class="primary" data-act="test-new">New test</button><button data-act="test-retry-missed" ${score === total ? 'disabled' : ''}>Study missed in Learn</button></div></div></section>` : ''}
  <section class="test">${html}</section>
  ${v.submitted ? '' : `<div class="submit-bar"><span class="muted">${answeredCount()} of ${total} answered</span><button class="primary" data-act="test-submit">Submit test</button></div>`}`;
}
function countQs() { return view.items.reduce((n, it) => n + (it.t === 'match' ? it.ids.length : 1), 0); }
function answeredCount() { return view.items.reduce((n, it) => n + (it.t === 'match' ? Object.values(it.resp).filter(Boolean).length : it.t === 'written' ? (it.resp.trim() ? 1 : 0) : it.resp != null ? 1 : 0), 0); }
function scoreTest() {
  return view.items.reduce((n, it) => n + (it.t === 'tf' ? +(it.resp === it.truth) : it.t === 'mc' ? +(it.resp === it.id) : it.t === 'match' ? it.ids.filter(id => it.resp[id] === id).length : +!!it.ok), 0);
}
function missedIds() {
  const out = [];
  for (const it of view.items) {
    if (it.t === 'tf' && it.resp !== it.truth) out.push(it.id);
    if (it.t === 'mc' && it.resp !== it.id) out.push(it.id);
    if (it.t === 'match') for (const id of it.ids) if (it.resp[id] !== id) out.push(id);
    if (it.t === 'written' && !it.ok) out.push(it.id);
  }
  return out;
}
function recordTest() {
  const v = view; const total = countQs(); const score = scoreTest();
  const last = S.tests[S.tests.length - 1];
  const entry = { set: v.set.id, score: pct(score, total), n: total, at: Date.now() };
  if (v.recorded && last && last.at === v.recorded) S.tests[S.tests.length - 1] = { ...entry, at: v.recorded };
  else { S.tests.push(entry); v.recorded = entry.at; }
  S.tests = S.tests.slice(-60);
  for (const id of missedIds()) rec(id).miss++;
  save();
}
function testAct(act, el) {
  const v = view; if (!v || v.kind !== 'test') return;
  const it = el?.dataset?.i != null ? v.items[+el.dataset.i] : null;
  if (act === 'test-create') return buildTest();
  if (act === 'test-tf' && !v.submitted) { it.resp = el.dataset.v === 'true'; return renderKeepScroll(); }
  if (act === 'test-mc' && !v.submitted) { it.resp = el.dataset.id; return renderKeepScroll(); }
  if (act === 'test-submit') {
    if (answeredCount() < countQs() && !confirm('Some questions are unanswered. Submit anyway?')) return;
    for (const w of v.items.filter(x => x.t === 'written')) { const c = cardById(w.id); const correct = v.ans === 'a' ? c.a : c.q; w.score = overlap(w.resp, correct); w.ok = norm(correct).length < 40 ? (norm(w.resp) === norm(correct) || w.score >= 0.8) : w.score >= 0.5; }
    v.submitted = true; recordTest(); renderTest(); window.scrollTo({ top: 0, behavior: 'smooth' }); return;
  }
  if (act === 'test-flip') { it.ok = !it.ok; recordTest(); return renderKeepScroll(); }
  if (act === 'test-new') { v.stage = 'setup'; v.recorded = null; return renderTestSetup(); }
  if (act === 'test-retry-missed') {
    const ids = new Set(missedIds()); for (const id of ids) { rec(id).lvl = 0; } save();
    view = { kind: 'learn', set: v.set, ids: [...ids], round: [], ri: 0, roundNo: 0, results: [], q: null };
    history.replaceState(null, '', `#/${v.set.id}/learn`); document.body.dataset.mode = 'learn'; return nextRound();
  }
}
function renderKeepScroll() { const y = window.scrollY; renderTest(); window.scrollTo(0, y); }

/* ---------- match ---------- */
let timers = [];
function stopTimers() { timers.forEach(clearInterval); timers = []; }
function startMatch(set) {
  const cards = scoped(set);
  view = { kind: 'match', set, ids: cards.map(c => c.id), state: 'intro' };
  if (cards.length < 2) return emptyScope(set, 'Match', 'Match needs at least two cards.');
  renderMatchIntro();
}
function renderMatchIntro() {
  const v = view; const best = S.match[v.set.id + '|' + scopeKey(v.set)];
  main.innerHTML = `${modeHead(v.set, 'Match')}${scopeBar(v.set)}
  <section class="summary"><h2>Ready to play?</h2><p>Match each question with its answer as fast as you can. A wrong pair adds a 1-second penalty.</p>
  ${best ? `<p class="best">Your best time: <b>${fmtTime(best)}</b></p>` : ''}
  <div class="actions"><button class="primary" data-act="match-start">Start game</button></div></section>`;
}
function matchStart() {
  const v = view; const picks = shuffle(v.ids).slice(0, Math.min(6, v.ids.length));
  v.tiles = shuffle(picks.flatMap(id => [{ id, side: 'q', key: id + 'q' }, { id, side: 'a', key: id + 'a' }]));
  v.gone = new Set(); v.sel = null; v.penalty = 0; v.t0 = performance.now(); v.state = 'play'; v.bad = null;
  renderMatch();
  timers.push(setInterval(() => { const t = $('#m-time'); if (t && view === v && v.state === 'play') t.textContent = fmtTime(performance.now() - v.t0 + v.penalty); }, 100));
}
function renderMatch() {
  const v = view;
  main.innerHTML = `${modeHead(v.set, 'Match', `<span class="m-time" id="m-time">${fmtTime(performance.now() - v.t0 + v.penalty)}</span>`)}
  <div class="m-grid">${v.tiles.map(t => {
    const c = cardById(t.id); const txt = t.side === 'q' ? c.q : plain(c.a);
    const cls = [v.gone.has(t.key) ? 'gone' : '', v.sel === t.key ? 'sel' : '', v.bad && v.bad.includes(t.key) ? 'bad' : '', t.side].join(' ');
    return `<button class="m-tile ${cls}" data-act="match-tile" data-k="${t.key}" ${v.gone.has(t.key) ? 'disabled aria-hidden="true"' : ''}><span>${esc(clip(txt, t.side === 'q' ? 170 : 230))}</span></button>`;
  }).join('')}</div>`;
}
function matchTile(key) {
  const v = view; if (v.state !== 'play' || v.gone.has(key)) return;
  if (!v.sel) { v.sel = key; v.bad = null; return renderMatch(); }
  if (v.sel === key) { v.sel = null; return renderMatch(); }
  const a = v.tiles.find(t => t.key === v.sel), b = v.tiles.find(t => t.key === key);
  if (a.id === b.id && a.side !== b.side) {
    v.gone.add(a.key); v.gone.add(b.key); v.sel = null;
    if (v.gone.size === v.tiles.length) return matchDone();
  } else { v.penalty += 1000; v.bad = [a.key, b.key]; v.sel = null; setTimeout(() => { if (view === v) { v.bad = null; renderMatch(); } }, 450); }
  renderMatch();
}
function matchDone() {
  const v = view; stopTimers(); v.state = 'done';
  const time = performance.now() - v.t0 + v.penalty; const k = v.set.id + '|' + scopeKey(v.set);
  const prev = S.match[k]; const record = !prev || time < prev; if (record) { S.match[k] = Math.round(time); save(); }
  main.innerHTML = `${modeHead(v.set, 'Match')}
  <section class="summary"><h2>${record ? 'New best time!' : 'Nice matching!'}</h2>
  <p class="big-time">${fmtTime(time)}</p><p class="muted">${v.penalty ? `Includes ${v.penalty / 1000}s of penalties. ` : ''}${prev && !record ? `Best: ${fmtTime(prev)}` : ''}</p>
  <div class="actions"><button class="primary" data-act="match-start">Play again</button><a class="btn" href="#/${v.set.id}/learn">Go to Learn</a></div></section>`;
}

/* ---------- shared bits ---------- */
function modeHead(set, mode, extra = '') {
  const modes = [['flashcards', 'Flashcards'], ['learn', 'Learn'], ['test', 'Test'], ['match', 'Match']];
  return `<div class="mode-head"><a class="back" href="#/${set.id}">← ${set.id === 'ALL' ? 'All of REG' : set.id + ' · ' + esc(set.title)}</a>
  <nav class="mode-tabs">${modes.map(([k, l]) => `<a href="#/${set.id}/${k}" ${l === mode ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>${extra}</div>`;
}
function emptyScope(set, mode, msg) {
  main.innerHTML = `${modeHead(set, mode)}${scopeBar(set)}<section class="summary"><h2>No cards to study</h2><p>${msg || 'Nothing matches this selection — pick another topic, or turn off “Starred only”.'}</p></section>`;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) {
    if (e.target.closest('#fc') && view?.kind === 'flash') flashAct('fc-flip');
    return;
  }
  const act = el.dataset.act;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') return;
  if (act === 'star') { const r = rec(el.dataset.id); r.star = !r.star; save(); el.classList.toggle('on', r.star); el.setAttribute('aria-pressed', r.star); e.stopPropagation(); return; }
  if (act === 'speak') { speak(cardById(el.dataset.id).q + '. ' + cardById(el.dataset.id).a); return; }
  if (act === 'export') { const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = CFG.exportName || 'reg-study-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return; }
  if (act === 'reset-all') { if (confirm('Erase all REG progress, stars, test scores, and match times in this browser?')) { S = blank(); save(); route(); toast('Progress reset'); } return; }
  if (act === 'reset-set') { const set = setById(el.dataset.set); if (confirm(`Reset Learn progress, stars and flashcard marks for ${set.title}?`)) { for (const c of set.cards) delete S.cards[c.id]; S.tests = S.tests.filter(t => t.set !== set.id); save(); route(); } return; }
  if (act === 'close-dialog') { el.closest('dialog')?.close(); return; }
  if (act === 'original' && CFG.original) { e.stopPropagation(); showOriginal(cardById(el.dataset.id)); return; }
  if (act.startsWith('fc-') || act === 'speak-face') return flashAct(act, el);
  if (act.startsWith('learn-')) return learnAct(act, el);
  if (act.startsWith('test-')) return testAct(act, el);
  if (act === 'match-start') return matchStart();
  if (act === 'match-tile') return matchTile(el.dataset.k);
  if (CFG.onAction) CFG.onAction(act, el);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.scope) {
    const set = setById(location.hash.replace(/^#\/?/, '').split('/')[0]); if (!set) return;
    const sc = { ...scopeOf(set) };
    if (el.dataset.scope === 'topic') sc.topic = el.value; else sc.starred = el.checked;
    S.scope[set.id] = sc; save(); route(); return;
  }
  if (el.dataset.act === 'fc-track') return flashAct('fc-track', el);
  if (el.dataset.act === 'test-match' && view?.kind === 'test') { view.items[+el.dataset.i].resp[el.dataset.id] = el.value || undefined; const b = $('.submit-bar .muted'); if (b) b.textContent = `${answeredCount()} of ${countQs()} answered`; }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.act === 'test-written' && view?.kind === 'test') { view.items[+el.dataset.i].resp = el.value; const b = $('.submit-bar .muted'); if (b) b.textContent = `${answeredCount()} of ${countQs()} answered`; }
});
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) {
    if (e.key === 'Enter' && view?.kind === 'learn' && !view.q?.answered) { e.preventDefault(); learnAct('learn-submit'); }
    return;
  }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (typing || $('dialog[open]')) return;
  const v = view; if (!v) return;
  if (v.kind === 'flash' && document.body.dataset.mode === 'flashcards') {
    const k = e.key;
    if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); flashAct('fc-flip'); }
    else if (k === 'ArrowRight') { if (v.track) flashAct('fc-mark', { dataset: { k: 'know' } }); else flashAct('fc-next'); }
    else if (k === 'ArrowLeft') flashAct('fc-prev');
    else if (k === '1' && v.track && v.i < v.order.length) flashAct('fc-mark', { dataset: { k: 'learning' } });
    else if (k === '2' && v.track && v.i < v.order.length) flashAct('fc-mark', { dataset: { k: 'know' } });
    else if (k.toLowerCase() === 's' && v.i < v.order.length) { const b = $('.fc-tools .star'); b?.click(); }
    else if (k.toLowerCase() === 'o' && CFG.original && v.i < v.order.length) showOriginal(cardById(v.order[v.i]));
  }
  if (v.kind === 'learn') {
    const q = v.q;
    if (main.querySelector('[data-act=learn-continue]') && e.key === 'Enter') return learnAct('learn-continue');
    if (!q) return;
    if (q.type === 'mc' && !q.answered && /^[1-4]$/.test(e.key)) { const b = main.querySelectorAll('.choice')[+e.key - 1]; b?.click(); }
    else if (q.answered && q.answered.graded == null && (e.key === '1' || e.key === '2')) learnAct('learn-self', { dataset: { ok: e.key === '2' ? '1' : '0' } });
    else if (q.answered && q.answered.graded != null && e.key === 'Enter') learnAct('learn-next');
  }
});

async function showOriginal(card) {
  const d = $('#opts');
  d.innerHTML = `<h2>Original card</h2><p class="muted">${esc(card.section)} · ${esc(card.topic)}</p><div class="orig">Loading…</div><div class="actions"><button class="primary" data-act="close-dialog">Close</button></div>`;
  d.classList.add('wide'); d.addEventListener('close', () => d.classList.remove('wide'), { once: true });
  d.showModal();
  try { const node = await CFG.original(card); const box = d.querySelector('.orig'); if (box) { box.textContent = ''; box.append(node); } }
  catch (err) { const box = d.querySelector('.orig'); if (box) box.textContent = 'Could not draw the original card: ' + err.message; }
}

export function startApp(cfg) {
  CFG = { eyebrow: 'CPA EXAM · TAXATION & REGULATION', title: 'REG Flashcards', intro: () => '', ...cfg };
  ({ SETS, ALL_SET, setById } = cfg); KEY = cfg.key;
  S = load();
  route();
}
