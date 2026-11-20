import { useState, type KeyboardEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { ApiError, api } from '../api/client';
import type { Household } from '../api/types';
import { nullIfEmpty } from '../format';
import { ErrorBanner } from './Feedback';
import { Field } from './Field';

interface Props {
  defaultName: string;
  defaultAddress: string;
  onCreated: (household: Household) => void;
  onCancel: () => void;
}

/**
 * Inline "create a household" box used inside the member form.
 * It is a <div>, not a <form>, because forms cannot be nested; Enter creates the household instead of submitting the member.
 */
export function NewHouseholdPanel({ defaultName, defaultAddress, onCreated, onCancel }: Props) {
  const { toast } = useFeedback();
  const [name, setName] = useState(defaultName);
  const [address, setAddress] = useState(defaultAddress);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function create() {
    setError(null);
    setSaving(true);
    try {
      const created = await api.post<Household>('/households', {
        name: name.trim(),
        address: nullIfEmpty(address),
        phone: nullIfEmpty(phone)
      });
      toast.success('Household created.');
      onCreated(created);
    } catch (e) {
      setError(e as Error);
      setSaving(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
      e.preventDefault();
      if (!saving) void create();
    }
    if (e.key === 'Escape') onCancel();
  }

  return (
    <div className="inline-panel" onKeyDown={onKeyDown} role="group" aria-label="New household">
      <h2>New household</h2>
      <ErrorBanner error={error} />

      <div className="form-grid">
        <Field label="Household name" htmlFor="hhName" required errors={fieldErrors.name} hint="For example: Mensah Family">
          <input id="hhName" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoFocus />
        </Field>
        <Field label="Address" htmlFor="hhAddress" errors={fieldErrors.address}>
          <input id="hhAddress" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} />
        </Field>
        <Field label="Phone" htmlFor="hhPhone" errors={fieldErrors.phone} hint="10-14 digits">
          <input id="hhPhone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
        </Field>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={saving} onClick={create}>
          {saving ? 'Creating...' : 'Create household'}
        </button>
        <button type="button" className="btn" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
