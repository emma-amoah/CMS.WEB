import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import {
  PAYMENT_METHODS,
  type GivingBatch,
  type GivingRecord,
  type GivingRecordInput,
  type GivingType
} from '../api/types';
import { ErrorBanner } from './Feedback';
import { Field } from './Field';
import { humanize, nullIfEmpty } from '../format';

interface Props {
  batch: GivingBatch;
  types: GivingType[];
  /** present when editing an existing record */
  record?: GivingRecord;
  onSaved: () => void;
  onCancel?: () => void;
}

/** Add or edit one contribution in an open batch. Contributions are recorded without a giver. */
export function RecordForm({ batch, types, record, onSaved, onCancel }: Props) {
  const isEdit = !!record;
  const activeTypes = types.filter((t) => t.isActive || t.id === record?.givingTypeId);

  const [typeId, setTypeId] = useState(record?.givingTypeId ?? activeTypes[0]?.id ?? '');
  const [amount, setAmount] = useState(record ? String(record.amount) : '');
  const [method, setMethod] = useState<string>(record?.method ?? 'Cash');
  const [reference, setReference] = useState(record?.reference ?? '');
  const [givenOn, setGivenOn] = useState(record?.givenOn ?? batch.date);
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const conflict = error instanceof ApiError && error.status === 409;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const value = Number.parseFloat(amount);
    if (Number.isNaN(value) || value <= 0) {
      setError(new Error('Enter an amount greater than 0.'));
      return;
    }

    const input: GivingRecordInput = {
      // no giver is captured any more; editing keeps whatever an older record already had
      memberId: record?.memberId ?? null,
      givingTypeId: typeId || null,
      amount: Math.round(value * 100) / 100,
      method: method as GivingRecordInput['method'],
      reference: nullIfEmpty(reference),
      givenOn: nullIfEmpty(givenOn),
      notes: nullIfEmpty(notes)
    };

    setSaving(true);
    try {
      if (record) await api.put(`/giving/records/${record.id}`, { ...input, rowVersion: record.rowVersion });
      else await api.post(`/giving/batches/${batch.id}/records`, input);

      if (!isEdit) {
        // keep the form handy for the next contribution: clear the per-contribution fields only
        setAmount('');
        setReference('');
        setNotes('');
      }
      onSaved();
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2>{isEdit ? 'Edit contribution' : 'Record collections'}</h2>
      <ErrorBanner error={error} />
      {conflict && isEdit && <div className="banner banner-warning">This contribution changed elsewhere. Cancel and reopen it to see the latest.</div>}

      <div className="form-grid">
        <Field label="Giving type" htmlFor="givingType" required errors={fieldErrors.givingTypeId}>
          <select id="givingType" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {activeTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Amount (GHS)" htmlFor="amount" required errors={fieldErrors.amount}>
          <input id="amount" type="number" inputMode="decimal" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Method" htmlFor="method" required errors={fieldErrors.method}>
          <select id="method" value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {humanize(m)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Given on" htmlFor="givenOn" required errors={fieldErrors.givenOn}>
          <input id="givenOn" type="date" value={givenOn} onChange={(e) => setGivenOn(e.target.value)} />
        </Field>
        <Field label="Reference" htmlFor="reference" hint="Cheque number, mobile money ID..." errors={fieldErrors.reference}>
          <input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} />
        </Field>
      </div>

      <Field label="Notes" htmlFor="recordNotes" errors={fieldErrors.notes}>
        <input id="recordNotes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} />
      </Field>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving || activeTypes.length === 0}>
          {saving ? 'Saving...' : isEdit ? 'Save contribution' : 'Add contribution'}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      {activeTypes.length === 0 && <p className="small muted">Create a giving type first (Giving, then Giving types).</p>}
    </form>
  );
}
