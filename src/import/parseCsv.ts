export interface CsvRecord {
  /** 1-based position in the file, header included, so it matches the row number in Excel */
  row: number;
  cells: string[];
}

function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (const c of text) {
    if (c === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (c === '\n' || c === '\r') break; // the header line decides
      if (c in counts) counts[c] += 1;
    }
  }
  // Excel in some regions saves "CSV" with semicolons
  const [best, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return count > 0 ? best : ',';
}

/** Small RFC 4180 style parser: quoted fields, escaped quotes, line breaks inside quotes, BOM, comma/semicolon/tab. */
export function parseCsv(input: string): CsvRecord[] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const delimiter = detectDelimiter(text);

  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let field = '';
  let inQuotes = false;
  let recordNumber = 1;

  const endRecord = () => {
    cells.push(field);
    field = '';
    if (cells.some((c) => c.trim() !== '')) records.push({ row: recordNumber, cells });
    cells = [];
    recordNumber += 1;
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field === '') {
      inQuotes = true;
    } else if (c === delimiter) {
      cells.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      endRecord();
    } else field += c;
  }
  if (field !== '' || cells.length > 0) endRecord();

  return records;
}
