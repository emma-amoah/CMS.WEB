import DOMPurify from 'dompurify';

// Notes are stored as HTML. Whatever is shown or printed goes through here first, so a script or event handler
// put into a note (for example by calling the API directly) can never run in the app.
export function safeHtml(html: string): string {
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'input', 'iframe'] });
}
