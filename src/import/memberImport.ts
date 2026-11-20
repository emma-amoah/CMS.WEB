import { GENDERS, HOUSEHOLD_ROLES, MARITAL_STATUSES, MEMBERSHIP_STATUSES, type Member, type MemberInput } from '../api/types';
import type { CsvRecord } from './parseCsv';

export type ColumnKey =
  | 'firstName'
  | 'otherNames'
  | 'lastName'
  | 'gender'
  | 'dateOfBirth'
  | 'maritalStatus'
  | 'phone'
  | 'email'
  | 'address'
  | 'membershipStatus'
  | 'joinDate'
  | 'baptismDate'
  | 'household'
  | 'householdRole';

export interface ColumnSpec {
  key: ColumnKey;
  header: string;
  required: boolean;
  accepted: string;
  example: string;
  example2: string;
  aliases: string[];
}

const DATE_RULE = 'yyyy-mm-dd (for example 1990-05-14). dd/mm/yyyy also works.';

export const COLUMNS: ColumnSpec[] = [
  { key: 'firstName', header: 'First name', required: true, accepted: 'Text, up to 80 characters', example: 'Ama', example2: 'Kofi', aliases: ['firstname', 'givenname', 'forename'] },
  { key: 'otherNames', header: 'Other names', required: false, accepted: 'Text, up to 80 characters', example: 'Serwaa', example2: '', aliases: ['othernames', 'othername', 'middlename', 'middlenames'] },
  { key: 'lastName', header: 'Last name', required: true, accepted: 'Text, up to 80 characters', example: 'Mensah', example2: 'Mensah', aliases: ['lastname', 'surname', 'familyname'] },
  { key: 'gender', header: 'Gender', required: true, accepted: 'Male or Female', example: 'Female', example2: 'Male', aliases: ['gender', 'sex'] },
  { key: 'dateOfBirth', header: 'Date of birth', required: false, accepted: DATE_RULE, example: '1990-05-14', example2: '', aliases: ['dateofbirth', 'dob', 'birthdate', 'birthday'] },
  { key: 'maritalStatus', header: 'Marital status', required: false, accepted: 'Single, Married, Divorced or Widowed. Empty means Single.', example: 'Married', example2: 'Married', aliases: ['maritalstatus', 'marital'] },
  { key: 'phone', header: 'Phone', required: false, accepted: '7 to 20 digits. Spaces, dashes, brackets and a leading + are allowed.', example: '0244123456', example2: '', aliases: ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'telephone', 'tel', 'contact'] },
  { key: 'email', header: 'Email', required: false, accepted: 'A valid email address. Two members cannot share one.', example: 'ama@example.com', example2: '', aliases: ['email', 'emailaddress'] },
  { key: 'address', header: 'Address', required: false, accepted: 'Text, up to 300 characters', example: '12 Oak Street, Accra', example2: '12 Oak Street, Accra', aliases: ['address', 'residence', 'location'] },
  { key: 'membershipStatus', header: 'Membership status', required: false, accepted: 'Visitor, Active, Inactive, Transferred or Deceased. Empty means Active.', example: 'Active', example2: 'Active', aliases: ['membershipstatus', 'status', 'membership'] },
  { key: 'joinDate', header: 'Join date', required: false, accepted: DATE_RULE, example: '2020-01-12', example2: '2020-01-12', aliases: ['joindate', 'datejoined', 'joined'] },
  { key: 'baptismDate', header: 'Baptism date', required: false, accepted: DATE_RULE, example: '2021-04-04', example2: '', aliases: ['baptismdate', 'datebaptised', 'datebaptized', 'baptised', 'baptized'] },
  { key: 'household', header: 'Household', required: false, accepted: 'The household name. It is matched with an existing household or created.', example: 'Mensah Family', example2: 'Mensah Family', aliases: ['household', 'householdname', 'family'] },
  { key: 'householdRole', header: 'Household role', required: false, accepted: 'Head, Spouse, Child or Other (needs a household). Only one Head per household.', example: 'Spouse', example2: 'Head', aliases: ['householdrole', 'roleinhousehold', 'familyrole'] }
];

export const MAX_ROWS = 1000;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export type HeaderMap = Partial<Record<ColumnKey, number>>;

export interface HeaderCheck {
  map: HeaderMap;
  /** header names of required columns that are not in the file */
  missingRequired: string[];
  /** columns in the file that are not recognised (they are ignored) */
  ignored: string[];
}

export function mapHeaders(header: string[]): HeaderCheck {
  const map: HeaderMap = {};
  const ignored: string[] = [];

  header.forEach((raw, index) => {
    const n = norm(raw);
    if (!n) return;
    const spec = COLUMNS.find((c) => c.aliases.includes(n));
    if (spec && map[spec.key] === undefined) map[spec.key] = index;
    else ignored.push(raw.trim());
  });

  const missingRequired = COLUMNS.filter((c) => c.required && map[c.key] === undefined).map((c) => c.header);
  return { map, missingRequired, ignored };
}

export type ImportInput = Omit<MemberInput, 'householdId'> & { householdName: string | null };
export type RowStatus = 'ready' | 'duplicate' | 'error';

export interface ParsedRow {
  row: number;
  raw: Record<ColumnKey, string>;
  name: string;
  input: ImportInput | null;
  errors: string[];
  /** set when the person looks like an existing or earlier member (same name) */
  duplicateNote: string | null;
  status: RowStatus;
}

function matchEnum<T extends string>(value: string, options: readonly T[]): T | null {
  const v = norm(value);
  return options.find((o) => norm(o) === v) ?? null;
}

/** Accepts yyyy-mm-dd and day-first dd/mm/yyyy (also - or .). Returns yyyy-MM-dd. */
export function parseDate(value: string): { value: string | null; error?: string } {
  const v = value.trim();
  if (!v) return { value: null };

  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (dayFirst) [d, m, y] = [Number(dayFirst[1]), Number(dayFirst[2]), Number(dayFirst[3])];
  else return { value: null, error: `"${v}" is not a date. Use yyyy-mm-dd.` };

  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return { value: null, error: `"${v}" is not a real calendar date.` };
  }
  return { value: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
}

const PHONE = /^\+?[0-9 ()-]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emptyRaw(): Record<ColumnKey, string> {
  return Object.fromEntries(COLUMNS.map((c) => [c.key, ''])) as Record<ColumnKey, string>;
}

/** Checks every data row on its own. Cross-row and existing-member checks happen in checkDuplicates. */
export function parseRows(records: CsvRecord[], map: HeaderMap): ParsedRow[] {
  return records.map((rec) => {
    const raw = emptyRaw();
    for (const c of COLUMNS) {
      const idx = map[c.key];
      raw[c.key] = idx === undefined ? '' : (rec.cells[idx] ?? '').trim();
    }

    const errors: string[] = [];

    if (!raw.firstName) errors.push('First name is required.');
    else if (raw.firstName.length > 80) errors.push('First name is longer than 80 characters.');
    if (!raw.lastName) errors.push('Last name is required.');
    else if (raw.lastName.length > 80) errors.push('Last name is longer than 80 characters.');
    if (raw.otherNames.length > 80) errors.push('Other names are longer than 80 characters.');

    let gender: ImportInput['gender'] | null = null;
    const g = norm(raw.gender);
    if (!g) errors.push('Gender is required (Male or Female).');
    else if (g === 'm') gender = 'Male';
    else if (g === 'f') gender = 'Female';
    else {
      gender = matchEnum(raw.gender, GENDERS);
      if (!gender) errors.push(`Gender "${raw.gender}" is not Male or Female.`);
    }

    const dob = parseDate(raw.dateOfBirth);
    if (dob.error) errors.push(`Date of birth: ${dob.error}`);
    const joined = parseDate(raw.joinDate);
    if (joined.error) errors.push(`Join date: ${joined.error}`);
    const baptised = parseDate(raw.baptismDate);
    if (baptised.error) errors.push(`Baptism date: ${baptised.error}`);

    let marital: ImportInput['maritalStatus'] = 'Single';
    if (raw.maritalStatus) {
      const found = matchEnum(raw.maritalStatus, MARITAL_STATUSES);
      if (found) marital = found;
      else errors.push(`Marital status "${raw.maritalStatus}" is not Single, Married, Divorced or Widowed.`);
    }

    let membership: ImportInput['membershipStatus'] = 'Active';
    if (raw.membershipStatus) {
      const found = matchEnum(raw.membershipStatus, MEMBERSHIP_STATUSES);
      if (found) membership = found;
      else errors.push(`Membership status "${raw.membershipStatus}" is not one of ${MEMBERSHIP_STATUSES.join(', ')}.`);
    }

    if (raw.phone && !PHONE.test(raw.phone)) errors.push('Phone must be 7 to 20 digits (spaces, dashes, brackets and a leading + are allowed).');
    if (raw.email && (raw.email.length > 256 || !EMAIL.test(raw.email))) errors.push(`Email "${raw.email}" is not valid.`);
    if (raw.address.length > 300) errors.push('Address is longer than 300 characters.');

    let role: ImportInput['householdRole'] = null;
    if (raw.householdRole) {
      const found = matchEnum(raw.householdRole, HOUSEHOLD_ROLES);
      if (!found) errors.push(`Household role "${raw.householdRole}" is not Head, Spouse, Child or Other.`);
      else if (!raw.household) errors.push('A household role needs a household name in the same row.');
      else role = found;
    }
    if (raw.household && (raw.household.length < 2 || raw.household.length > 150)) {
      errors.push('Household name must be 2 to 150 characters.');
    }

    const name = `${raw.firstName} ${raw.lastName}`.trim();
    const ok = errors.length === 0 && gender !== null;

    const input: ImportInput | null = ok
      ? {
          firstName: raw.firstName,
          otherNames: raw.otherNames || null,
          lastName: raw.lastName,
          gender: gender as NonNullable<typeof gender>,
          dateOfBirth: dob.value,
          maritalStatus: marital,
          phone: raw.phone || null,
          email: raw.email || null,
          address: raw.address || null,
          membershipStatus: membership,
          joinDate: joined.value,
          baptismDate: baptised.value,
          householdName: raw.household || null,
          householdRole: role
        }
      : null;

    return { row: rec.row, raw, name, input, errors, duplicateNote: null, status: errors.length ? 'error' : 'ready' };
  });
}

const nameKey = (first: string, last: string) => `${first.trim().toLowerCase()}|${last.trim().toLowerCase()}`;

/**
 * Cross-row and existing-member checks:
 *  - the same email twice in the file, or already used by a member  -> error (the API would refuse it)
 *  - two Heads in one household within the file                      -> error
 *  - same first and last name as an existing member or an earlier row -> "possible duplicate" (skipped by default)
 */
export function checkDuplicates(rows: ParsedRow[], existing: Pick<Member, 'firstName' | 'lastName' | 'email'>[]): ParsedRow[] {
  const existingEmails = new Set(existing.filter((m) => m.email).map((m) => m.email!.toLowerCase()));
  const existingNames = new Set(existing.map((m) => nameKey(m.firstName, m.lastName)));

  const emailRows = new Map<string, number>();
  const nameRows = new Map<string, number>();
  const headRows = new Map<string, number>();

  return rows.map((r) => {
    const errors = [...r.errors];
    let duplicateNote: string | null = null;

    const email = r.raw.email.toLowerCase();
    if (email && !errors.some((e) => e.startsWith('Email'))) {
      if (existingEmails.has(email)) errors.push(`Email ${r.raw.email} is already used by an existing member.`);
      else if (emailRows.has(email)) errors.push(`Same email as row ${emailRows.get(email)}.`);
      else emailRows.set(email, r.row);
    }

    if (r.raw.household && r.input?.householdRole === 'Head') {
      const key = r.raw.household.toLowerCase();
      if (headRows.has(key)) errors.push(`${r.raw.household} already has a Head in row ${headRows.get(key)}.`);
      else headRows.set(key, r.row);
    }

    if (r.raw.firstName && r.raw.lastName) {
      const key = nameKey(r.raw.firstName, r.raw.lastName);
      if (existingNames.has(key)) duplicateNote = 'A member with this name already exists.';
      else if (nameRows.has(key)) duplicateNote = `Same name as row ${nameRows.get(key)}.`;
      else nameRows.set(key, r.row);
    }

    const status: RowStatus = errors.length ? 'error' : duplicateNote ? 'duplicate' : 'ready';
    return { ...r, errors, duplicateNote, status };
  });
}

/** Header row plus two example rows, for the downloadable template and the on-screen preview. */
export function templateRows(): string[][] {
  return [COLUMNS.map((c) => c.header), COLUMNS.map((c) => c.example), COLUMNS.map((c) => c.example2)];
}
