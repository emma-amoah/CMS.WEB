import { useState } from 'react';
import { api } from '../api/client';
import type { Dashboard } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Icon } from '../components/Icons';
import { firstName, greetingFor } from '../utils/greeting';
import { useAsync } from '../hooks/useAsync';
import { AttendanceTab } from './dashboard/AttendanceTab';
import { CongregationTab } from './dashboard/CongregationTab';
import { DeskTab } from './dashboard/DeskTab';
import { GivingTab } from './dashboard/GivingTab';

type TabId = 'desk' | 'congregation' | 'attendance' | 'giving';

export function DashboardPage() {
  const { user, can, hasAnyRole } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.get<Dashboard>('/reports/dashboard'), []);
  // The treasurer's desk is for the treasurer only; the Admin and others see Congregation, Attendance and Giving
  const isFinance = can(P.givingManage) && hasAnyRole('Treasurer') && !hasAnyRole('Admin');
  // It comes first for a treasurer who cannot see the congregation
  const [tab, setTab] = useState<TabId>(isFinance && !can(P.membersView) ? 'desk' : 'congregation');
  const [refresh, setRefresh] = useState(0);

  const tabs: { id: TabId; label: string }[] = [
    ...(isFinance ? [{ id: 'desk' as const, label: 'Treasurer desk' }] : []),
    { id: 'congregation', label: 'Congregation' },
    ...(can(P.reportsAttendance) ? [{ id: 'attendance' as const, label: 'Attendance' }] : []),
    { id: 'giving', label: 'Giving' }
  ];

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <>
      <header className="page-header">
        <div>
          <p className="greeting">
            {greetingFor()}
            {firstName(user?.fullName) && `, ${firstName(user?.fullName)}`}
          </p>
          <h1>Dashboard</h1>
        </div>
        <button
          type="button"
          className="btn btn-small btn-refresh"
          onClick={() => {
            reload();
            setRefresh((n) => n + 1);
          }}
        >
          <Icon name="refresh" />
          Refresh
        </button>
      </header>

      <div className="dash-tabs" role="tablist" aria-label="Dashboard sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="dash-panel"
            className={tab === t.id ? 'active' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="dash-panel" className="panel-in" role="tabpanel" aria-labelledby={`tab-${tab}`} key={`${tab}-${refresh}`}>
        {tab === 'desk' && <DeskTab />}
        {tab === 'congregation' && <CongregationTab data={data} />}
        {tab === 'attendance' && <AttendanceTab data={data} />}
        {tab === 'giving' && <GivingTab data={data} />}
      </div>
    </>
  );
}
