export interface BibleBook {
  /** 1 to 66, also the file name (public/bible/kjv/01.json) */
  number: number;
  name: string;
  /** Short form used in references and links */
  abbr: string;
  chapters: number;
  testament: 'OT' | 'NT';
  /** Other ways people write it (lower case, no dots or spaces) */
  aliases: string[];
}

// [name, abbr, chapters, aliases]
const RAW: [string, string, number, string[]][] = [
  ['Genesis', 'Gen', 50, ['ge', 'gn']],
  ['Exodus', 'Exod', 40, ['ex', 'exo', 'exd']],
  ['Leviticus', 'Lev', 27, ['le', 'lv']],
  ['Numbers', 'Num', 36, ['nu', 'nm', 'nb']],
  ['Deuteronomy', 'Deut', 34, ['de', 'dt']],
  ['Joshua', 'Josh', 24, ['jos', 'jsh']],
  ['Judges', 'Judg', 21, ['jdg', 'jg', 'jdgs']],
  ['Ruth', 'Ruth', 4, ['ru', 'rth']],
  ['1 Samuel', '1 Sam', 31, ['1sa', '1sm', '1s', 'isamuel']],
  ['2 Samuel', '2 Sam', 24, ['2sa', '2sm', '2s', 'iisamuel']],
  ['1 Kings', '1 Kgs', 22, ['1ki', '1k', 'ikings']],
  ['2 Kings', '2 Kgs', 25, ['2ki', '2k', 'iikings']],
  ['1 Chronicles', '1 Chr', 29, ['1ch', '1chron', 'ichronicles']],
  ['2 Chronicles', '2 Chr', 36, ['2ch', '2chron', 'iichronicles']],
  ['Ezra', 'Ezra', 10, ['ezr']],
  ['Nehemiah', 'Neh', 13, ['ne']],
  ['Esther', 'Esth', 10, ['es', 'est']],
  ['Job', 'Job', 42, ['jb']],
  ['Psalms', 'Ps', 150, ['psalm', 'psa', 'pss', 'psm', 'pslm']],
  ['Proverbs', 'Prov', 31, ['pr', 'prv', 'pro']],
  ['Ecclesiastes', 'Eccl', 12, ['ec', 'ecc', 'eccles', 'qoh']],
  ['Song of Solomon', 'Song', 8, ['sos', 'ss', 'song', 'songofsongs', 'canticles', 'sg']],
  ['Isaiah', 'Isa', 66, ['is']],
  ['Jeremiah', 'Jer', 52, ['je', 'jr']],
  ['Lamentations', 'Lam', 5, ['la']],
  ['Ezekiel', 'Ezek', 48, ['eze', 'ezk']],
  ['Daniel', 'Dan', 12, ['da', 'dn']],
  ['Hosea', 'Hos', 14, ['ho']],
  ['Joel', 'Joel', 3, ['jl']],
  ['Amos', 'Amos', 9, ['am']],
  ['Obadiah', 'Obad', 1, ['ob', 'oba']],
  ['Jonah', 'Jonah', 4, ['jon', 'jnh']],
  ['Micah', 'Mic', 7, ['mi']],
  ['Nahum', 'Nah', 3, ['na']],
  ['Habakkuk', 'Hab', 3, ['hb']],
  ['Zephaniah', 'Zeph', 3, ['zep', 'zp']],
  ['Haggai', 'Hag', 2, ['hg']],
  ['Zechariah', 'Zech', 14, ['zec', 'zc']],
  ['Malachi', 'Mal', 4, ['ml']],
  ['Matthew', 'Matt', 28, ['mt', 'mat']],
  ['Mark', 'Mark', 16, ['mk', 'mr', 'mrk']],
  ['Luke', 'Luke', 24, ['lk', 'luk']],
  ['John', 'John', 21, ['jn', 'jhn']],
  ['Acts', 'Acts', 28, ['ac', 'act']],
  ['Romans', 'Rom', 16, ['ro', 'rm']],
  ['1 Corinthians', '1 Cor', 16, ['1co', 'icorinthians']],
  ['2 Corinthians', '2 Cor', 13, ['2co', 'iicorinthians']],
  ['Galatians', 'Gal', 6, ['ga']],
  ['Ephesians', 'Eph', 6, ['ep', 'ephes']],
  ['Philippians', 'Phil', 4, ['php', 'pp', 'philip']],
  ['Colossians', 'Col', 4, ['co']],
  ['1 Thessalonians', '1 Thess', 5, ['1th', '1thes', 'ithessalonians']],
  ['2 Thessalonians', '2 Thess', 3, ['2th', '2thes', 'iithessalonians']],
  ['1 Timothy', '1 Tim', 6, ['1ti', 'itimothy']],
  ['2 Timothy', '2 Tim', 4, ['2ti', 'iitimothy']],
  ['Titus', 'Titus', 3, ['tit', 'ti']],
  ['Philemon', 'Phlm', 1, ['phm', 'philem']],
  ['Hebrews', 'Heb', 13, ['he']],
  ['James', 'Jas', 5, ['jm', 'jam']],
  ['1 Peter', '1 Pet', 5, ['1pe', '1pt', 'ipeter']],
  ['2 Peter', '2 Pet', 3, ['2pe', '2pt', 'iipeter']],
  ['1 John', '1 John', 5, ['1jn', '1jo', '1j', 'ijohn']],
  ['2 John', '2 John', 1, ['2jn', '2jo', '2j', 'iijohn']],
  ['3 John', '3 John', 1, ['3jn', '3jo', '3j', 'iiijohn']],
  ['Jude', 'Jude', 1, ['jud', 'jd']],
  ['Revelation', 'Rev', 22, ['re', 'rv', 'revelations', 'apocalypse']]
];

export const BOOKS: BibleBook[] = RAW.map(([name, abbr, chapters, aliases], i) => ({
  number: i + 1,
  name,
  abbr,
  chapters,
  testament: i < 39 ? 'OT' : 'NT',
  aliases
}));

export function bookByNumber(n: number): BibleBook | undefined {
  return BOOKS[n - 1];
}
