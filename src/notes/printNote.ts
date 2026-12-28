import { safeHtml } from './safeHtml';
import { formatDate } from '../format';

/**
 * Opens the note in a clean page and starts the browser's print dialog, where "Save as PDF" makes the PDF.
 * `html` is what the editor itself produced (its schema only allows a fixed set of tags), never raw text from elsewhere.
 */
export function printNote(title: string, html: string, preachOn: string | null): boolean {
  const w = window.open('', '_blank');
  if (!w) return false; // pop-up blocked

  const doc = w.document;
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent = `
    body { font-family: Georgia, 'Times New Roman', serif; font-size: 12.5pt; line-height: 1.55; color: #111; margin: 2cm; }
    h1 { font-size: 20pt; margin: 0 0 0.2em; }
    h2 { font-size: 14pt; margin: 1.2em 0 0.3em; }
    h3 { font-size: 12.5pt; margin: 1em 0 0.2em; }
    .meta { color: #555; font-size: 10pt; margin-bottom: 1.2em; }
    blockquote { margin: 0.8em 0; padding-left: 1em; border-left: 3px solid #bbb; color: #333; }
    hr { border: 0; border-top: 1px solid #bbb; margin: 1.2em 0; }
    ul, ol { padding-left: 1.4em; }
    @page { margin: 1.5cm; }
  `;
  doc.head.appendChild(style);

  const h1 = doc.createElement('h1');
  h1.textContent = title;
  doc.body.appendChild(h1);
  if (preachOn) {
    const meta = doc.createElement('div');
    meta.className = 'meta';
    meta.textContent = formatDate(preachOn);
    doc.body.appendChild(meta);
  }
  const content = doc.createElement('div');
  content.innerHTML = safeHtml(html);
  doc.body.appendChild(content);

  w.focus();
  w.print();
  return true;
}
