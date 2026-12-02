/** The abilities a church role can hold. Keep in step with Permissions.cs in the API. */
export const P = {
  membersView: 'members.view',
  membersEdit: 'members.edit',
  membersAdmin: 'members.admin',
  membersLookup: 'members.lookup',
  householdsManage: 'households.manage',
  attendanceManage: 'attendance.manage',
  eventsManage: 'events.manage',
  announcementsManage: 'announcements.manage',
  ministriesManage: 'ministries.manage',
  givingManage: 'giving.manage',
  givingReopen: 'giving.reopen',
  reportsView: 'reports.view',
  reportsAttendance: 'reports.attendance',
  smsSend: 'sms.send',
  usersManage: 'users.manage',
  rolesManage: 'roles.manage',
  churchProfile: 'church.profile',
  pastorNotesUse: 'pastornotes.use'
} as const;

export type Permission = (typeof P)[keyof typeof P];
