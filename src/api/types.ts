// Shapes returned by the Church Management API. Enums travel as readable strings,
// dates (DateOnly) as "yyyy-MM-dd".

export const GENDERS = ['Male', 'Female'] as const;
export const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed'] as const;
export const MEMBERSHIP_STATUSES = ['Visitor', 'Active', 'Inactive', 'Transferred', 'Deceased'] as const;
export const HOUSEHOLD_ROLES = ['Head', 'Spouse', 'Child', 'Other'] as const;
export const ROLE_NAMES = ['Admin', 'Pastor', 'Treasurer', 'Secretary', 'Member'] as const;

export type Gender = (typeof GENDERS)[number];
export type MaritalStatus = (typeof MARITAL_STATUSES)[number];
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];
export type HouseholdRole = (typeof HOUSEHOLD_ROLES)[number];
/** SuperAdmin is the platform operator (back office). It is not in ROLE_NAMES, so it can never be picked for a church user. */
export type RoleName = (typeof ROLE_NAMES)[number] | 'SuperAdmin';

export interface Audit {
  createdAt: string;
  createdByName: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  roles: RoleName[];
  createdAt: string;
  /** quick-unlock PIN: whether one is set, and whether this role must set one */
  hasPin: boolean;
  mustSetPin: boolean;
  /** The church role this account holds (built-in or made by the church) and what it allows. */
  roleId?: string | null;
  roleName?: string | null;
  permissions?: string[];
}

/** A role of the church: a named set of abilities. */
export interface ChurchRole {
  id: string;
  name: string;
  description: string | null;
  /** Admin, Pastor, Treasurer, Secretary and Member: abilities can change, name and existence cannot. */
  isSystem: boolean;
  permissions: string[];
  userCount: number;
}

export interface PermissionInfo {
  key: string;
  group: string;
  label: string;
  description: string;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  user: User;
}

export type NotificationType = 'General' | 'GiftConfirmed' | 'GiftRejected' | 'Announcement' | 'Group' | 'Plan';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  isRead: boolean;
}

export interface PastorNoteSummary {
  id: string;
  title: string;
  snippet: string;
  tags: string[];
  isPinned: boolean;
  preachOn: string | null;
  wordCount: number;
  updatedAt: string;
  rowVersion: string;
}

export interface PastorNote {
  id: string;
  title: string;
  body: string;
  tags: string[];
  isPinned: boolean;
  preachOn: string | null;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
  rowVersion: string;
}

export interface PastorNoteTag {
  tag: string;
  count: number;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface Member {
  id: string;
  memberNumber: string | null;
  firstName: string;
  otherNames: string | null;
  lastName: string;
  fullName: string;
  gender: Gender;
  dateOfBirth: string | null;
  maritalStatus: MaritalStatus;
  phone: string | null;
  email: string | null;
  address: string | null;
  membershipStatus: MembershipStatus;
  joinDate: string | null;
  baptismDate: string | null;
  householdId: string | null;
  householdName: string | null;
  householdRole: HouseholdRole | null;
  userId: string | null;
  hasPhoto: boolean;
  isArchived: boolean;
  rowVersion: string;
  audit: Audit;
}

// Body of POST /members (and PUT /members/{id}, which also needs rowVersion)
export interface MemberInput {
  firstName: string;
  otherNames: string | null;
  lastName: string;
  gender: Gender;
  dateOfBirth: string | null;
  maritalStatus: MaritalStatus;
  phone: string | null;
  email: string | null;
  address: string | null;
  membershipStatus: MembershipStatus;
  joinDate: string | null;
  baptismDate: string | null;
  householdId: string | null;
  householdRole: HouseholdRole | null;
}

export interface MyProfileInput {
  phone: string | null;
  email: string | null;
  address: string | null;
  rowVersion: string;
}

export interface Household {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  memberCount: number;
  rowVersion: string;
}

export interface Dashboard {
  activeMembers: number;
  visitors: number;
  households: number;
  activeMinistries: number;
  volunteersServing: number;
  gatheringsLast30Days: number;
  averageSundayAttendance: number;
  givingThisMonth: number;
  givingLastMonth: number;
  currency: string;
}

// ---------- gatherings / attendance ----------
export const GATHERING_TYPES = ['SundayService', 'Midweek', 'Prayer', 'Youth', 'Special'] as const;
export type GatheringType = (typeof GATHERING_TYPES)[number];

export interface Gathering {
  id: string;
  title: string;
  type: GatheringType;
  date: string; // yyyy-MM-dd
  startTime: string | null; // HH:mm:ss
  location: string | null;
  notes: string | null;
  memberAttendanceCount: number;
  visitorCount: number;
  totalAttendance: number;
  rowVersion: string;
  audit: Audit;
}

export interface GatheringInput {
  title: string;
  type: GatheringType;
  date: string | null;
  startTime: string | null;
  location: string | null;
  notes: string | null;
}

export interface Attendee {
  memberId: string;
  fullName: string;
  markedAt: string;
}

export interface AttendanceResult {
  memberAttendanceCount: number;
  visitorCount: number;
  added: number;
  removed: number;
  rowVersion: string;
}

export interface MyAttendance {
  gatheringId: string;
  title: string;
  type: GatheringType;
  date: string;
}

// ---------- ministries ----------
export const MINISTRY_ROLES = ['Leader', 'Assistant', 'Volunteer'] as const;
export type MinistryRole = (typeof MINISTRY_ROLES)[number];

export interface MemberLookup {
  id: string;
  fullName: string;
}

export type MinistryKind = 'Ministry' | 'SpecialGroup';

export interface Ministry {
  id: string;
  name: string;
  kind: MinistryKind;
  endsOn: string | null;
  description: string | null;
  isActive: boolean;
  activeMemberCount: number;
  leaders: MemberLookup[];
  rowVersion: string;
  audit: Audit;
}

export interface MinistryInput {
  name: string;
  kind: MinistryKind;
  endsOn: string | null;
  description: string | null;
  isActive: boolean;
}

export interface MinistryMember {
  memberId: string;
  fullName: string;
  phone: string | null;
  role: MinistryRole;
  joinedOn: string;
  leftOn: string | null;
  rowVersion: string;
}

export interface MyMinistry {
  ministryId: string;
  ministryName: string;
  kind: MinistryKind;
  role: MinistryRole;
  joinedOn: string;
}

// ---------- giving ----------
export const PAYMENT_METHODS = ['Cash', 'MobileMoney', 'Cheque', 'BankTransfer', 'Card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const BATCH_STATUSES = ['Open', 'Closed'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface GivingType {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  rowVersion: string;
}

export interface GivingBatch {
  id: string;
  date: string;
  description: string | null;
  gatheringId: string | null;
  declaredTotal: number;
  recordsTotal: number;
  recordCount: number;
  difference: number;
  status: BatchStatus;
  closedAt: string | null;
  closedByName: string | null;
  bankedOn: string | null;
  bankedReference: string | null;
  bankedByName: string | null;
  isBanked: boolean;
  rowVersion: string;
  audit: Audit;
}

export interface GivingBatchInput {
  date: string | null;
  description: string | null;
  gatheringId: string | null;
  declaredTotal: number;
}

export interface GivingRecord {
  id: string;
  batchId: string;
  memberId: string | null;
  memberName: string | null;
  givingTypeId: string;
  givingTypeName: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  reference: string | null;
  givenOn: string;
  notes: string | null;
  rowVersion: string;
  audit: Audit;
}

export interface GivingRecordInput {
  memberId: string | null;
  givingTypeId: string | null;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  givenOn: string | null;
  notes: string | null;
}

// ---------- reports ----------
export interface AttendanceSummaryRow {
  gatheringId: string;
  title: string;
  type: string;
  date: string;
  memberAttendance: number;
  visitors: number;
  totalAttendance: number;
}

export interface AttendanceSummary {
  from: string;
  to: string;
  gatherings: AttendanceSummaryRow[];
  totalAttendance: number;
  averageAttendance: number;
}

export interface GivingSummaryRow {
  givingTypeId: string;
  givingType: string;
  recordCount: number;
  totalAmount: number;
  distinctGivers: number;
}

export interface GivingSummary {
  from: string;
  to: string;
  types: GivingSummaryRow[];
  grandTotal: number;
  currency: string;
}

/** Giving per day, or per week for long ranges (GET /reports/giving-timeline). */
export interface GivingTimeline {
  bucket: 'day' | 'week';
  currency: string;
  points: { date: string; total: number }[]; // date = first day of the bucket, yyyy-MM-dd
}

export interface MonthlyTrendPoint {
  month: string; // first day of the month, yyyy-MM-dd
  // counts at the end of the month (today for the current month)
  activeMembers: number;
  visitors: number;
  households: number;
  activeMinistries: number;
  giving: number;
  contributions: number;
}

export interface Trends {
  months: number;
  points: MonthlyTrendPoint[];
  currency: string;
}

// ---------- events (church calendar) ----------
export interface ChurchEvent {
  id: string;
  title: string;
  date: string; // yyyy-MM-dd
  description: string | null;
  rowVersion: string;
  audit: Audit;
}

export interface ChurchEventInput {
  title: string;
  date: string | null;
  description: string | null;
}

// ---------- text messages (SMS) ----------
export const SMS_AUDIENCE_KINDS = ['ActiveMembers', 'FirstTimeVisitors', 'Ministry', 'SelectedMembers'] as const;
export type SmsAudienceKind = (typeof SMS_AUDIENCE_KINDS)[number];

export interface SmsStatus {
  configured: boolean;
  /** The sender ID this church's texts go out under right now. */
  senderId: string | null;
  /** True when that is the platform's default sender, not the church's own. */
  usingDefaultSender: boolean;
  maxRecipientsPerBroadcast: number;
  usedThisMonth: number;
  /** The plan's text messages a month; null = no limit. */
  monthlyLimit: number | null;
  remainingThisMonth: number | null;
  /** Prepaid text credit (message parts) that covers texts beyond the plan's monthly limit. */
  walletCredits: number;
  /** The credit level at or below which the church is warned. */
  lowCreditWarning?: number;
}

export interface SmsCreditEntry {
  id: string;
  createdAt: string;
  kind: 'TopUp' | 'Adjustment' | 'Spend' | 'Refund';
  /** Plus = credit added, minus = credit used. */
  amount: number;
  note: string | null;
}

export interface SmsWallet {
  credits: number;
  entries: SmsCreditEntry[];
}

export interface SmsPackInfo {
  id: string;
  credits: number;
  price: number;
  pricePerText: number;
}

export interface SmsPacks {
  enabled: boolean;
  packs: SmsPackInfo[];
}

export interface SmsPurchaseStarted {
  reference: string;
  paymentUrl: string;
}

export interface SmsPurchaseResult {
  reference: string;
  status: 'Pending' | 'Paid' | 'Failed';
  credits: number;
}

export interface SmsAudience {
  kind: SmsAudienceKind;
  ministryId?: string | null;
  memberIds?: string[] | null;
  addedWithinDays?: number | null;
}

export interface SmsPreview {
  audienceLabel: string;
  eligibleCount: number;
  noPhoneCount: number;
  invalidPhoneCount: number;
  duplicatePhoneCount: number;
  characters: number;
  segments: number;
  maxRecipients: number;
  samples: { recipientName: string; phone: string; content: string }[];
}

export type SmsBroadcastStatus = 'Queued' | 'Sending' | 'Completed';
export type SmsRecipientStatus = 'Pending' | 'Sent' | 'Failed';

export interface SmsBroadcast {
  id: string;
  message: string;
  audienceLabel: string;
  status: SmsBroadcastStatus;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  pendingCount: number;
  createdAt: string;
  createdByName: string | null;
}

export interface SmsRecipient {
  id: string;
  memberId: string | null;
  recipientName: string;
  phone: string;
  status: SmsRecipientStatus;
  error: string | null;
  sentAt: string | null;
}

// Mobile money gifts
export const GIFT_NETWORKS = ['MTN', 'Telecel', 'AirtelTigo', 'Other'] as const;
export type GiftClaimStatus = 'Pending' | 'Confirmed' | 'Rejected';
export const GIFT_CLAIM_STATUSES: GiftClaimStatus[] = ['Pending', 'Confirmed', 'Rejected'];

export interface MomoAccount {
  number: string | null;
  accountName: string | null;
  /** Members are texted when their gift is confirmed or rejected */
  smsOnReview: boolean;
  /** The short code the member writes in the payment note */
  myReference: string | null;
  types: { id: string; name: string }[];
}

export interface GiftClaim {
  id: string;
  memberId: string;
  memberName: string;
  memberPhone: string | null;
  givingTypeId: string;
  givingTypeName: string;
  amount: number;
  sentOn: string;
  transactionId: string;
  note: string | null;
  network: string | null;
  status: GiftClaimStatus;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  rowVersion: string;
}

// Statement import (suggestions only, nothing is stored)
export interface StatementLine {
  at: string;
  fromNumber: string;
  fromName: string;
  amount: number;
  transactionId: string;
  note: string | null;
  isInteroperability: boolean;
}

export interface StatementMatch {
  claim: GiftClaim;
  line: StatementLine;
  level: 'TransactionId' | 'Phone' | 'Possible';
  amountDiffers: boolean;
}

export interface DeskBatch {
  id: string;
  date: string;
  description: string | null;
  declaredTotal: number;
  recordsTotal: number;
  state: 'OutOfBalance' | 'ReadyToClose' | 'NotBanked';
}

export interface TreasurerDesk {
  currency: string;
  pendingClaimCount: number;
  pendingClaimAmount: number;
  oldestPendingSentOn: string | null;
  notBankedCount: number;
  notBankedAmount: number;
  oldestNotBankedDate: string | null;
  openBatchCount: number;
  confirmedMomoThisMonth: number;
  bankedThisMonth: number;
  batches: DeskBatch[];
}

export interface StatementPreview {
  walletNumber: string;
  rowCount: number;
  incomingCount: number;
  /** Payments already in the books; the server leaves them out of the lists. */
  alreadyRecordedCount: number;
  matches: StatementMatch[];
  pendingWithoutPayment: GiftClaim[];
  unclaimedLines: StatementLine[];
}
