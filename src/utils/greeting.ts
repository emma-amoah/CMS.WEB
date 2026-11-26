/** "Good morning" before noon, "Good afternoon" until 5 pm, "Good evening" after that (the device's own clock). */
export function greetingFor(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** The first word of a full name: "Grace Admin" becomes "Grace". */
export function firstName(fullName: string | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] ?? '';
}
