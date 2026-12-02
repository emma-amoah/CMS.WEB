import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { DateRangeBar } from '../components/DateRangeBar';
import { ErrorBanner } from '../components/Feedback';
import { GivingSummarySection } from '../components/GivingSummarySection';
import { daysAgo, isoDate } from '../format';
import { GivingPage } from './GivingPage';

/** Admin and Treasurer manage batches; a Pastor sees the totals only (the API hides individual contributions from them). */
function GivingTotalsPage() {
  const [from, setFrom] = useState(daysAgo(90));
  const [to, setTo] = useState(isoDate(new Date()));
  const rangeError = from > to ? new Error('The start date must be on or before the end date.') : null;

  return (
    <>
      <header className="page-header">
        <h1>Giving</h1>
      </header>
      <DateRangeBar
        from={from}
        to={to}
        onChange={(f, t) => {
          setFrom(f);
          setTo(t);
        }}
      />
      <ErrorBanner error={rangeError} />
      <GivingSummarySection from={from} to={to} disabled={!!rangeError} />
    </>
  );
}

export function GivingHome() {
  const { can } = useAuth();
  return can(P.givingManage) ? <GivingPage /> : <GivingTotalsPage />;
}
