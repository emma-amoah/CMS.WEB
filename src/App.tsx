import { Suspense, lazy } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Spinner } from "./components/Feedback";
import { useAuth } from "./auth/AuthContext";
import { RequireAuth } from "./auth/RequireAuth";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { MemberHomePage } from "./pages/MemberHomePage";
import { LoginPage } from "./pages/LoginPage";
import { MemberDetailPage } from "./pages/MemberDetailPage";
import { MemberFormPage } from "./pages/MemberFormPage";
import { MemberImportPage } from "./pages/MemberImportPage";
import { MembersPage } from "./pages/MembersPage";
import { MyProfilePage } from "./pages/MyProfilePage";
import { AttendancePage } from "./pages/AttendancePage";
import { GatheringFormPage } from "./pages/GatheringFormPage";
import { GatheringsPage } from "./pages/GatheringsPage";
import { MinistriesPage } from "./pages/MinistriesPage";
import { MinistryDetailPage } from "./pages/MinistryDetailPage";
import { MinistryFormPage } from "./pages/MinistryFormPage";
import { UserFormPage } from "./pages/UserFormPage";
import { P } from './auth/permissions';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { RolesPage } from './pages/RolesPage';
import { UsersPage } from "./pages/UsersPage";
import { SettingsPage } from "./pages/SettingsPage";
import { CalendarPage } from "./pages/CalendarPage";
import { BiblePage } from "./pages/BiblePage";
import { MessageDetailPage } from "./pages/MessageDetailPage";
import { MessagesPage } from "./pages/MessagesPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { BatchDetailPage } from "./pages/BatchDetailPage";
import { BatchFormPage } from "./pages/BatchFormPage";
import { GivePage, GiveSentPage } from "./pages/GivePage";
import { GiftClaimsPage } from "./pages/GiftClaimsPage";
import { GivingHome } from "./pages/GivingHome";
import { GivingTypesPage } from "./pages/GivingTypesPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ReportsPage } from "./pages/ReportsPage";
import { PlatformLayout } from "./platform/PlatformLayout";
import { PlanRequestsPage } from './platform/PlanRequestsPage';
import { OverviewPage } from "./platform/OverviewPage";
import { ChurchesPage } from "./platform/ChurchesPage";
import { ChurchFormPage } from "./platform/ChurchFormPage";
import { ChurchDetailPage } from "./platform/ChurchDetailPage";
import { PlansPage } from "./platform/PlansPage";
import { SmsCreditPage } from "./platform/SmsCreditPage";
import { TermsPage } from "./legal/TermsPage";
import { PrivacyPage } from "./legal/PrivacyPage";
import { RefundsPage } from "./legal/RefundsPage";
import { ActivityPage } from "./platform/ActivityPage";

const NotesPage = lazy(() => import("./pages/NotesPage").then((m) => ({ default: m.NotesPage })));
const NoteEditorPage = lazy(() => import("./pages/NoteEditorPage").then((m) => ({ default: m.NoteEditorPage })));

/** People who may see the church reports land on the dashboard; everyone else gets the member home page. */
function Home() {
  const { hasAnyRole, can } = useAuth();
  if (hasAnyRole("SuperAdmin")) return <Navigate to="/platform" replace />;
  // The dashboard is built from the church reports
  return can(P.reportsView) ? (
    <DashboardPage />
  ) : (
    <MemberHomePage />
  );
}

/** The platform owner has no church of their own, so church pages (other than Settings) send them to the back office. */
function ChurchOnly() {
  const { hasAnyRole } = useAuth();
  const { pathname } = useLocation();
  if (hasAnyRole("SuperAdmin") && pathname !== "/settings")
    return <Navigate to="/platform" replace />;
  return <Outlet />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/refunds" element={<RefundsPage />} />

      <Route element={<RequireAuth roles={["SuperAdmin"]} />}>
        <Route path="platform" element={<PlatformLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="churches" element={<ChurchesPage />} />
          <Route path="churches/new" element={<ChurchFormPage />} />
          <Route path="churches/:id" element={<ChurchDetailPage />} />
          <Route path="plans" element={<PlansPage />} />
          <Route path="requests" element={<PlanRequestsPage />} />
          <Route path="sms" element={<SmsCreditPage />} />
          <Route path="activity" element={<ActivityPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<ChurchOnly />}>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="me" element={<MyProfilePage />} />

            <Route element={<RequireAuth can={[P.membersView]} />}>
              <Route path="members" element={<MembersPage />} />
              <Route path="members/:id" element={<MemberDetailPage />} />
            </Route>
            <Route element={<RequireAuth can={[P.membersEdit]} />}>
              <Route path="members/new" element={<MemberFormPage />} />
              <Route path="members/import" element={<MemberImportPage />} />
              <Route path="members/:id/edit" element={<MemberFormPage />} />
            </Route>
            <Route element={<RequireAuth can={[P.attendanceManage]} />}>
              <Route path="gatherings" element={<GatheringsPage />} />
              <Route path="gatherings/new" element={<GatheringFormPage />} />
              <Route
                path="gatherings/:id/attendance"
                element={<AttendancePage />}
              />
              <Route
                path="gatherings/:id/edit"
                element={<GatheringFormPage />}
              />
            </Route>
            <Route element={<RequireAuth can={[P.ministriesManage]} />}>
              <Route path="ministries/new" element={<MinistryFormPage />} />
              <Route
                path="ministries/:id/edit"
                element={<MinistryFormPage />}
              />
            </Route>

            <Route path="give" element={<GivePage />} />
            <Route path="give/sent" element={<GiveSentPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="bible" element={<BiblePage />} />

            {/* The private notepad: only roles with the pastoral notes ability (Pastor by default, not Admin), loaded on demand because of the editor */}
            <Route element={<RequireAuth can={[P.pastorNotesUse]} />}>
              <Route path="notes" element={<Suspense fallback={<Spinner />}><NotesPage /></Suspense>} />
              <Route path="notes/:id" element={<Suspense fallback={<Spinner />}><NoteEditorPage /></Suspense>} />
            </Route>
            <Route
              path="me/password"
              element={<Navigate to="/settings" replace />}
            />

            <Route element={<RequireAuth can={[P.givingManage]} />}>
              <Route path="giving/types" element={<GivingTypesPage />} />
              <Route path="giving/claims" element={<GiftClaimsPage />} />
              <Route path="giving/batches/new" element={<BatchFormPage />} />
              <Route path="giving/batches/:id" element={<BatchDetailPage />} />
              <Route
                path="giving/batches/:id/edit"
                element={<BatchFormPage />}
              />
            </Route>

            <Route
              element={<RequireAuth can={[P.givingManage, P.reportsView]} />}
            >
              <Route path="giving" element={<GivingHome />} />
            </Route>
            <Route
              element={<RequireAuth can={[P.reportsView, P.reportsAttendance]} />}
            >
              <Route path="reports" element={<ReportsPage />} />
            </Route>

            <Route path="ministries" element={<MinistriesPage />} />
            <Route path="ministries/:id" element={<MinistryDetailPage />} />

            <Route element={<RequireAuth can={[P.usersManage]} />}>
              <Route path="users" element={<UsersPage />} />
              <Route path="users/new" element={<UserFormPage />} />
            </Route>
            <Route element={<RequireAuth can={[P.rolesManage]} />}>
              <Route path="roles" element={<RolesPage />} />
            </Route>
            <Route element={<RequireAuth can={[P.smsSend]} />}>
              <Route path="messages" element={<MessagesPage />} />
              <Route path="messages/:id" element={<MessageDetailPage />} />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
