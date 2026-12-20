import r1 from './deck-r1.js';
import r2 from './deck-r2.js';
import r3 from './deck-r3.js';
import r4 from './deck-r4.js';
import r5 from './deck-r5.js';
import r6 from './deck-r6.js';
import { SECTION_META } from './sections.js';

const SRC = { R1: r1, R2: r2, R3: r3, R4: r4, R5: r5, R6: r6 };
export const SECTIONS = SECTION_META.map(m => ({ ...m, src: SRC[m.id] }));

// Parse the small card format used in deck-r*.js:
//   ## Topic          Q: question (may wrap)     Cue: mnemonic     A: answer lines…
export function parseDeck(section, src) {
  const cards = [];
  let topic = '', cur = null, mode = null;
  const finish = () => {
    if (!cur) return;
    cur.q = cur.q.trim(); cur.a = cur.a.replace(/\s+$/, '').replace(/^\n+/, '');
    cards.push(cur); cur = null;
  };
  for (const raw of src.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (line.startsWith('## ')) { finish(); topic = line.slice(3).trim(); mode = null; continue; }
    if (line.startsWith('Q: ')) {
      finish();
      cur = { id: `${section}-${String(cards.length + 1).padStart(3, '0')}`, section, topic, q: line.slice(3), a: '', cue: '' };
      mode = 'q'; continue;
    }
    if (!cur) continue;
    if (mode === 'q' && line.startsWith('Cue: ')) { cur.cue = line.slice(5).trim(); continue; }
    if (line === 'A:') { mode = 'a'; continue; }
    if (mode === 'q') { if (line) cur.q += ' ' + line.trim(); }
    else if (mode === 'a') cur.a += line + '\n';
  }
  finish();
  return cards;
}

export const SETS = SECTIONS.map(s => ({ ...s, cards: parseDeck(s.id, s.src) }));
export const ALL_CARDS = SETS.flatMap(s => s.cards);
export const ALL_SET = { id: 'ALL', title: 'All of REG', blurb: 'Every card from R1–R6 in one set', cards: ALL_CARDS };
export const setById = id => (id === 'ALL' ? ALL_SET : SETS.find(s => s.id === id));

export { plain, renderRich, esc, inline } from './render.js';
