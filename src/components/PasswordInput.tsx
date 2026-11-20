interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  show: boolean;
  autoFocus?: boolean;
}

/** A password box whose visibility is controlled by the form (one "Show passwords" checkbox for all boxes). */
export function PasswordInput({ id, value, onChange, autoComplete, show, autoFocus }: Props) {
  return (
    <input
      id={id}
      type={show ? 'text' : 'password'}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={100}
    />
  );
}

export const MIN_PASSWORD_LENGTH = 10;

/** Client-side checks that save a round trip; the API remains the authority. */
export function checkNewPassword(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password !== confirm) return 'The two new passwords do not match.';
  return null;
}
