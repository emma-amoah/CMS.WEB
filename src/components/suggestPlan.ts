/** The smallest plan that fits: enough members (with some room to grow) and enough staff accounts. Plans are in price order. */
export function suggestPlan<T extends { code: string; maxMembers: number | null; maxUsers: number | null }>(
  plans: T[],
  members: number,
  staffAccounts = 0,
  headroom = 1
): T | undefined {
  const need = Math.ceil(members * headroom);
  const fits = plans.find((p) => (p.maxMembers === null || p.maxMembers >= need) && (p.maxUsers === null || p.maxUsers >= staffAccounts));
  // nothing is big enough: the biggest plan is the closest
  return fits ?? plans[plans.length - 1];
}

/** How big the church is, in the words people use. The number is the top of the range. */
export const CHURCH_SIZES = [
  { label: 'Up to 100 members', members: 100 },
  { label: 'About 100 to 400 members', members: 400 },
  { label: 'About 400 to 1,500 members', members: 1500 },
  { label: 'More than 1,500 members', members: 2000 }
] as const;
