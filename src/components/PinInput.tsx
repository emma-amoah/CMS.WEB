interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
  autoFocus?: boolean;
  disabled?: boolean;
}

/** A 4-digit PIN box: digits only, masked, numeric keypad on phones. */
export function PinInput({ id, value, onChange, label, autoFocus, disabled }: Props) {
  return (
    <input
      id={id}
      className="pin-input"
      type="password"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      aria-label={label}
      autoFocus={autoFocus}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
    />
  );
}

/** Same checks the API makes, to save a round trip. The API stays the authority. */
export function checkNewPin(pin: string, confirm: string): string | null {
  if (!/^\d{4}$/.test(pin)) return 'The PIN must be exactly 4 digits.';
  if (/^(\d)\1{3}$/.test(pin)) return 'Choose a PIN that is not all the same digit.';
  if ('0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'Choose a PIN that is not a simple run of numbers such as 1234.';
  if (pin !== confirm) return 'The two PINs do not match.';
  return null;
}
