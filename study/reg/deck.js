import r1 from './deck-r1.js';
import r2 from './deck-r2.js';
import r3 from './deck-r3.js';
import r4 from './deck-r4.js';
import r5 from './deck-r5.js';
import r6 from './deck-r6.js';

export const SECTIONS = [
  { id: 'R1', title: 'Individual Taxation', blurb: 'Filing status, gross income, adjustments, deductions, QBI, credits', src: r1 },
  { id: 'R2', title: 'Property Transactions', blurb: 'Basis, holding period, gains and losses, cost recovery', src: r2 },
  { id: 'R3', title: 'Entity Taxation', blurb: 'C corps, book vs. tax, S corps, partnerships, LLCs, exempt orgs', src: r3 },
  { id: 'R4', title: 'Ethics, Responsibilities & Tax Procedures', blurb: 'Circular 230, preparer penalties, IRS procedure, CPA liability', src: r4 },
  { id: 'R5', title: 'Contracts, Agency & Secured Transactions', blurb: 'Contracts, UCC sales, agency, suretyship, Article 9', src: r5 },
  { id: 'R6', title: 'Bankruptcy, Federal Law & Business Structures', blurb: 'Bankruptcy, FICA/FUTA, partnerships, LLCs, corporations', src: r6 },
];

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

// Plain text version of an answer (for matching, search, speech, and multiple-choice length checks).
export function plain(text) {
  return text
    .split('\n')
    .map(l => l.replace(/^!?\|\s*/, '').replace(/\s*\|\s*$/, '').replace(/\s*\|\s*/g, ' — ')
      .replace(/^\s*-\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '$1'))
    .join('\n').replace(/\n{2,}/g, '\n').trim();
}

const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b class="mn">$1</b>');

// Render the answer markup to HTML: paragraphs, bullets (2 levels), numbered lists, tables, **bold**.
export function renderRich(text) {
  const lines = text.split('\n');
  let html = '', i = 0;
  const cells = l => l.replace(/^!?\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim());
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^!?\|/.test(l)) {
      html += '<table>';
      while (i < lines.length && /^!?\|/.test(lines[i])) {
        const head = lines[i].startsWith('!');
        const tag = head ? 'th' : 'td';
        html += '<tr>' + cells(lines[i]).map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>';
        i++;
      }
      html += '</table>'; continue;
    }
    if (/^\s*-\s/.test(l)) {
      html += '<ul>';
      while (i < lines.length && /^\s*-\s/.test(lines[i])) {
        const top = lines[i].replace(/^-\s+/, '');
        i++;
        let sub = '';
        while (i < lines.length && /^\s{2,}-\s/.test(lines[i])) { sub += `<li>${inline(lines[i].replace(/^\s+-\s+/, ''))}</li>`; i++; }
        html += `<li>${inline(top)}${sub ? `<ul>${sub}</ul>` : ''}</li>`;
      }
      html += '</ul>'; continue;
    }
    if (/^\d+\.\s/.test(l)) {
      html += '<ol>';
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) { html += `<li>${inline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`; i++; }
      html += '</ol>'; continue;
    }
    html += `<p>${inline(l)}</p>`; i++;
  }
  return html;
}
export { esc, inline };
