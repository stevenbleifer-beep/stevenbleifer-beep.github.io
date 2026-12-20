// Pure helpers shared by both REG pages: answer markup → HTML / plain text.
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
