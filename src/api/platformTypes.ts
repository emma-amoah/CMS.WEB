// Back office (platform) shapes. The API answers these under /platform.

export type EffectiveStatus = 'Trial' | 'Active' | 'PastDue' | 'Expired' | 'Suspended' | 'Cancelled';
export const STATUS_LABEL: Record<EffectiveStatus, string> = {
  Trial: 'Trial',
  Active: 'Active',
  PastDue: 'Past due',
  Expired: 'Expired',
  Suspended: 'Suspended',
  Cancelled: 'Cancelled'
};
export type BillingCycle = 'Monthly' | 'Yearly';
export const PAYMENT_METHODS = ['MobileMoney', 'BankTransfer', 'Cash', 'Card', 'Other'] as const;
export const METHOD_LABEL: Record<string, string> = {
  MobileMoney: 'Mobile money',
  BankTransfer: 'Bank transfer',
  Cash: 'Cash',
  Card: 'Card',
  Other: 'Other'
};

export interface Plan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  /** A lower price for the first paid months (for example 150 for 6 months, then monthlyPrice). */
  introPrice: number | null;
  introMonths: number | null;
  currency: string;
  maxMembers: number | null;
  maxUsers: number | null;
  allowMessaging: boolean;
  allowCustomBranding: boolean;
  /** The church can make its own roles on top of the built-in ones. */
  allowCustomRoles: boolean;
  /** Churches on this plan can have their own text-message sender ID. */
  allowCustomSenderId: boolean;
  /** Text messages a month (a long message counts as several). null = no limit. */
  monthlySmsLimit: number | null;
  isActive: boolean;
  sortOrder: number;
  churchCount: number;
}

export interface ChurchRow {
  id: string;
  name: string;
  code: string;
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  status: string;
  effectiveStatus: EffectiveStatus;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  contactName: string | null;
  contactEmail: string | null;
  isDefault: boolean;
  /** When the church joined Overseer. */
  createdAt: string;
  foundedOn: string | null;
  region: string | null;
  town: string | null;
}

export interface Payment {
  id: string;
  amount: number;
  currency: string;
  method: string;
  reference: string | null;
  paidAt: string;
  billingCycle: BillingCycle;
  periodStart: string;
  periodEnd: string;
  note: string | null;
}

export interface ChurchDetail extends ChurchRow {
  planId: string;
  area: string | null;
  memberIdPrefix: string | null;
  /** Told to us at self sign-up. */
  structure: 'Independent' | 'Branch' | null;
  parentDenomination: string | null;
  contactRole: string | null;
  authorityConfirmedAt: string | null;
  contactPhone: string | null;
  notes: string | null;
  suspendedReason: string | null;
  /** What the next monthly payment should be (the intro price while it lasts), and how the intro is going. */
  nextMonthlyPrice: number;
  paidMonths: number;
  introMonthsLeft: number;
  /** The church's own sender ID, used only once approved and while the plan includes it. */
  smsSenderId: string | null;
  smsSenderApproved: boolean;
  planAllowsCustomSenderId: boolean;
  planMonthlySmsLimit: number | null;
  smsUsedThisMonth: number;
  /** Prepaid text credit the church has left. */
  smsCredits: number;
  payments: Payment[];
}

export interface PlatformSummary {
  totalChurches: number;
  byStatus: Record<string, number>;
  monthlyRecurring: number;
  currency: string;
  endingSoon: ChurchRow[];
  recentPayments: { churchName: string; amount: number; currency: string; paidAt: string }[];
}

/** What the signed-in church's plan allows (GET /entitlements). */
export interface Entitlements {
  planCode: string;
  planName: string;
  churchName: string;
  status: EffectiveStatus;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  graceEndsAt: string | null;
  readOnly: boolean;
  allowMessaging: boolean;
  allowCustomBranding: boolean;
  allowCustomRoles: boolean;
  maxMembers: number | null;
  maxUsers: number | null;
  memberCount: number | null;
  userCount: number | null;
}

// ----- activity log (back office troubleshooting) -----

export type ActivityLevel = 'Info' | 'Warning' | 'Error';
export type ActivityCategory = 'Request' | 'Auth' | 'Data' | 'User' | 'System';

export interface ActivityLine {
  id: string;
  at: string;
  tenantId: string | null;
  churchName: string | null;
  userId: string | null;
  userName: string | null;
  category: ActivityCategory;
  level: ActivityLevel;
  summary: string;
  method: string | null;
  path: string | null;
  statusCode: number | null;
  durationMs: number | null;
  traceId: string | null;
}

export interface ActivityDetail extends ActivityLine {
  route: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  details: string | null;
  related: ActivityLine[];
}

export interface ActivitySummary {
  retentionDays: number;
  total: number;
  errors: number;
  warnings: number;
  failedSignIns: number;
  lastActivityAt: string | null;
  days: { date: string; total: number; errors: number }[];
  troubleSpots: { route: string; failures: number; serverErrors: number; lastAt: string; lastTraceId: string | null }[];
}

export interface ChurchSmsUsage {
  id: string;
  name: string;
  planName: string;
  /** Message parts sent this month (a long text counts as several) */
  used: number;
  /** null = no limit */
  limit: number | null;
  /** The church's own approved sender ID; null = it uses the shared default */
  senderId: string | null;
}

export interface PlatformSms {
  providerConfigured: boolean;
  providerBalance: number | null;
  providerBonus: number | null;
  balanceError: string | null;
  /** The level the owner chose, or the default when none was chosen */
  lowBalanceWarning: number;
  defaultLowBalanceWarning: number;
  warningIsCustom: boolean;
  isLow: boolean;
  totalUsedThisMonth: number;
  churches: ChurchSmsUsage[];
}

export type PlanRequestStatus = 'Pending' | 'Approved' | 'Declined' | 'Cancelled';

/** A church asking to move to another plan, as the back office sees it. */
export interface PlanRequest {
  id: string;
  churchId: string;
  churchName: string;
  churchCode: string;
  churchStatus: string;
  fromPlanName: string;
  planName: string;
  monthlyPrice: number | null;
  currency: string;
  status: PlanRequestStatus;
  requestedAt: string;
  requestedByName: string | null;
  requestedByEmail: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  /** things to look at before approving */
  warnings: string[];
}

/** A plan a church can choose. */
export interface OfferedPlan {
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  introPrice: number | null;
  introMonths: number | null;
  currency: string;
  maxMembers: number | null;
  maxUsers: number | null;
  allowMessaging: boolean;
  allowCustomBranding: boolean;
  allowCustomRoles: boolean;
  allowCustomSenderId: boolean;
  monthlySmsLimit: number | null;
}

/** The church's own plan, what it has used and any request waiting for an answer. */
export interface PlanOverview {
  currentPlanCode: string;
  currentPlanName: string;
  status: EffectiveStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  usage: {
    members: number;
    maxMembers: number | null;
    users: number;
    maxUsers: number | null;
    allowMessaging: boolean;
    textsThisMonth: number;
    maxTextsPerMonth: number | null;
    textCredit: number;
  };
  plans: OfferedPlan[];
  pending: { planCode: string; planName: string; requestedAt: string } | null;
}
