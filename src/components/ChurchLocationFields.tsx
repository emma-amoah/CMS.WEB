import { Field } from './Field';

/** Ghana's 16 regions. The API has the same list. */
export const GHANA_REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East',
  'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North'
];

export interface ChurchLocation {
  foundedOn: string;
  region: string;
  town: string;
  area: string;
}

export const EMPTY_LOCATION: ChurchLocation = { foundedOn: '', region: '', town: '', area: '' };

/** What the API expects: empty boxes are sent as nothing. */
export function locationPayload(v: ChurchLocation) {
  return {
    foundedOn: v.foundedOn || null,
    region: v.region || null,
    town: v.town.trim() || null,
    area: v.area.trim() || null
  };
}

interface Props {
  idPrefix: string;
  value: ChurchLocation;
  onChange: (value: ChurchLocation) => void;
  required?: boolean;
  errors?: Record<string, string[] | undefined>;
  /** The API calls the date "dateFounded" at sign-up and "foundedOn" elsewhere. */
  dateErrorKey?: string;
}

/** Date founded, region, town and area. Used at sign-up, in Settings and in the back office. */
export function ChurchLocationFields({ idPrefix, value, onChange, required, errors = {}, dateErrorKey = 'foundedOn' }: Props) {
  const set = (patch: Partial<ChurchLocation>) => onChange({ ...value, ...patch });
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Field label="Date founded" htmlFor={`${idPrefix}-founded`} required={required} errors={errors[dateErrorKey]} hint="When the church began.">
        <input id={`${idPrefix}-founded`} type="date" min="1800-01-01" max={today} value={value.foundedOn} onChange={(e) => set({ foundedOn: e.target.value })} />
      </Field>
      <Field label="Region" htmlFor={`${idPrefix}-region`} required={required} errors={errors.region}>
        <select id={`${idPrefix}-region`} value={value.region} onChange={(e) => set({ region: e.target.value })}>
          <option value="">Choose a region</option>
          {GHANA_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Town or city" htmlFor={`${idPrefix}-town`} required={required} errors={errors.town}>
        <input id={`${idPrefix}-town`} value={value.town} maxLength={80} onChange={(e) => set({ town: e.target.value })} />
      </Field>
      <Field label="Area or landmark" htmlFor={`${idPrefix}-area`} errors={errors.area} hint="Optional.">
        <input id={`${idPrefix}-area`} value={value.area} maxLength={120} onChange={(e) => set({ area: e.target.value })} />
      </Field>
    </>
  );
}
