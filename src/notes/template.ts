/** A starting outline for a sermon. Plain headings and lists, so it can be edited freely. */
export const SERMON_TEMPLATE = `
<h2>Text</h2>
<p></p>
<h2>Big idea</h2>
<p></p>
<h2>Introduction</h2>
<p></p>
<h2>Point 1</h2>
<p></p>
<h2>Point 2</h2>
<p></p>
<h2>Point 3</h2>
<p></p>
<h2>Application</h2>
<ul><li><p></p></li></ul>
<h2>Conclusion and prayer</h2>
<p></p>
`;

/** The coming Sunday as an ISO date (today if it is Sunday) */
export function nextSunday(from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Spoken words per minute used for the time estimate (a calm preaching pace) */
export const WORDS_PER_MINUTE = 130;

export function speakingMinutes(words: number): number {
  return Math.max(0, Math.round(words / WORDS_PER_MINUTE));
}
