import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Member } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { LinkUserPanel } from '../components/LinkUserPanel';
import { MemberPhoto } from '../components/MemberPhoto';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatDateTime } from '../format';

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd>{value || <span className="muted">—</span>}</dd>
    </div>
  );
}

export function MemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data: m, error, loading, reload } = useAsync(() => api.get<Member>(`/members/${id}`), [id]);

  if (loading && !m) return <Spinner />;
  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  if (!m) return null;

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/members" className="small">
            ← Members
          </Link>
          <h1>{m.fullName}</h1>
        </div>
        {can(P.membersEdit) && (
          <Link to={`/members/${m.id}/edit`} className="btn btn-primary">
            Edit
          </Link>
        )}
      </header>

      {m.isArchived && <div className="banner banner-warning">This member is archived.</div>}

      <div className="detail-layout">
        <div className="side-stack">
          <div className="card">
            <MemberPhoto basePath={`/members/${m.id}`} name={m.fullName} hasPhoto={m.hasPhoto} canEdit={can(P.membersEdit)} onChanged={reload} />
          </div>
          {can(P.membersAdmin) && <LinkUserPanel member={m} onChanged={reload} />}
        </div>

        <div className="card">
          <dl className="detail-list">
            <Row label="Member ID" value={m.memberNumber} />
            <Row label="Status" value={m.membershipStatus} />
            <Row label="Gender" value={m.gender} />
            <Row label="Date of birth" value={formatDate(m.dateOfBirth)} />
            <Row label="Marital status" value={m.maritalStatus} />
            <Row label="Phone" value={m.phone} />
            <Row label="Email" value={m.email} />
            <Row label="Address" value={m.address} />
            <Row label="Household" value={m.householdName} />
            <Row label="Household role" value={m.householdRole} />
            <Row label="Joined" value={formatDate(m.joinDate)} />
            <Row label="Baptised" value={formatDate(m.baptismDate)} />
            <Row label="Created" value={`${formatDateTime(m.audit.createdAt)}${m.audit.createdByName ? ` by ${m.audit.createdByName}` : ''}`} />
            {m.audit.updatedAt && (
              <Row
                label="Last updated"
                value={`${formatDateTime(m.audit.updatedAt)}${m.audit.updatedByName ? ` by ${m.audit.updatedByName}` : ''}`}
              />
            )}
          </dl>
        </div>
      </div>
    </>
  );
}
