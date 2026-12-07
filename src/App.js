import React, { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  Navigate,
  useLocation,
} from "react-router-dom";

import TopHeader from "./components/screens/TopHeader";
import Footer from "./components/screens/Footer";
import Home from "./components/screens/Home";
import SignIn from "./components/screens/SignIn";
import ForgotPassword from "./components/screens/ForgotPassword";
import ResetPassword from "./components/screens/ResetPassword";
import SignUp from "./components/screens/SignUp";
import VerifyAccount from "./components/screens/VerifyAccount";
import AgentRegister from "./components/screens/AgentRegister";
import AgentRegisterVerify from "./components/screens/AgentRegisterVerify";
import MyProfile from "./components/screens/MyProfile";
import MicrosoftCallback from "./components/screens/MicrosoftCallback";
import Reports from "./components/screens/admin/Reports";
import Security from "./components/screens/admin/Security";
import ChangePassword from "./components/screens/ChangePassword";
import "./App.css";
import { getHomeRoute, ROLES, STAFF_ROLES } from "./const/roles";
import ProtectedRoute from "./components/ProtectedRoute";
import SideNav from "./components/SideNav";
import "./components/styles/sideNav.css";
import RoleDashboard from "./components/screens/RoleDashboard";
import Invitations from "./components/screens/admin/Invitations";
import Users from "./components/screens/admin/Users";
import Agreements from "./components/screens/admin/Agreements";
import AgreementDetail from "./components/screens/admin/AgreementDetail";
import AgreementTemplate from "./components/screens/admin/AgreementTemplate";
import Settings from "./components/screens/admin/Settings";
import Courses from "./components/screens/admin/Courses";
import ApplicationSettings from "./components/screens/admin/ApplicationSettings";
import StudentApplicationQueue from "./components/screens/staff/StudentApplicationQueue";
import StudentApplicationReport from "./components/screens/staff/StudentApplicationReport";
import StudentApplicationDetail from "./components/screens/staff/StudentApplicationDetail";
import StudentApplications from "./components/screens/agent/StudentApplications";
import StudentApplicationForm from "./components/screens/agent/StudentApplicationForm";
import MyAgreement from "./components/screens/agent/MyAgreement";
import MyInduction from "./components/screens/agent/MyInduction";
import MyApplication from "./components/screens/agent/MyApplication";
import AgentRegisterList from "./components/screens/staff/AgentRegister";
import AgentRecord from "./components/screens/staff/AgentRecord";
import InductionContent from "./components/screens/staff/InductionContent";
import Broadcasts from "./components/screens/staff/Broadcasts";
import MyLeads from "./components/screens/agent/MyLeads";
import MyCommunications from "./components/screens/agent/MyCommunications";
import MyStudents from "./components/screens/agent/MyStudents";
import MyCommission from "./components/screens/agent/MyCommission";
import MyMonitoring from "./components/screens/agent/MyMonitoring";
import StaffCommission from "./components/screens/staff/StaffCommission";
import PortfolioImport from "./components/screens/staff/PortfolioImport";
import Holidays from "./components/screens/staff/Holidays";
import AuditLog from "./components/screens/staff/AuditLog";
import TaskBoard from "./components/screens/staff/TaskBoard";
import ReferenceForm from "./components/screens/ReferenceForm";

import LoadingSpinner from "./components/screens/LoadingSpinner";
import GlobalBusy from "./components/screens/GlobalBusy";
import { AppTheme } from "./components/ui";

import { get_token, getProfile } from "./services/authService";

// =======================
// Theme default
// =======================
if (!document.documentElement.getAttribute("data-theme")) {
  // remembered choice from the theme button, default light
  document.documentElement.setAttribute(
    "data-theme",
    localStorage.getItem("theme") === "dark" ? "dark" : "light",
  );
}

// =======================
// Layout Wrapper
// =======================
const MainBodyWrapper = ({ children, isSignedIn, role, user, onSignOut }) => {
  const location = useLocation();

  const isAuthPage =
    location.pathname.startsWith("/signin") ||
    location.pathname.startsWith("/signup") ||
    location.pathname.startsWith("/register") ||
    location.pathname.startsWith("/verify") ||
    location.pathname.startsWith("/reference") ||
    location.pathname.startsWith("/forgot-password") ||
    location.pathname.startsWith("/reset-password");

  // Signed in (and not on a sign-in style page): side menu + page
  const showSideNav = isSignedIn && !isAuthPage;

  return (
    <div className="mainBody signedIn">
      {showSideNav ? (
        <div className="app-shell">
          <SideNav role={role} user={user} onSignOut={onSignOut} />
          <main className="app-main">{children}</main>
        </div>
      ) : (
        children
      )}
    </div>
  );
};

// =======================
// App
// =======================
const App = () => {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [role, setRole] = useState(null);
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  // =======================
  // Session check
  // =======================
  useEffect(() => {
    const restoreSession = async () => {
      const savedToken = localStorage.getItem("Token");
      const timestamp = localStorage.getItem("sessionTimestamp");
      const now = new Date().getTime();

      if (!savedToken || !timestamp) {
        setIsLoading(false);
        return;
      }

      const diff = now - parseInt(timestamp, 10);
      const hours = diff / (1000 * 60 * 60);

      if (hours >= 24) {
        handleSignOut();
        setIsLoading(false);
        return;
      }

      setIsSignedIn(true);
      setToken(savedToken);

      try {
        const res = await getProfile(savedToken);

        if (res.success) {
          setRole(res.user.role);
          setUser(res.user);
        } else {
          handleSignOut();
        }
      } catch (err) {
        console.error(err);
        handleSignOut();
        setIsLoading(false);
      }

      setIsLoading(false);
    };

    restoreSession();
  }, []);

  // =======================
  // Auth handlers
  // =======================
  // Returns the user's role so SignIn can redirect to the right dashboard
  const handleSignIn = async () => {
    setIsSignedIn(true);
    return await fetchUserData();
  };

  const fetchUserData = async () => {
    const saved_token = await get_token();
    if (!saved_token) return null;

    try {
      const res = await getProfile(saved_token);

      if (res.success) {
        const user = res.user;
        setRole(user.role);
        setUser(user);
        setToken(saved_token);
        return user.role;
      }

      setRole(null);
      setToken(null);
      return null;
    } catch (err) {
      console.error(err);
      setRole(null);
      setToken(null);
      return null;
    }
  };

  const handleSignOut = () => {
    // keep the saved theme, only remove the session
    localStorage.removeItem("Token");
    localStorage.removeItem("sessionTimestamp");
    setIsSignedIn(false);
    setUser(null);
    setRole(null);
    setToken(null);
  };

  // Signed in -> role home, signed out -> sign in
  const startPath = isSignedIn ? getHomeRoute(role) : "/signin";

  if (isLoading) return <LoadingSpinner open={isLoading} />;

  if (isSignedIn && token && role === null)
    return <LoadingSpinner open={isLoading} />;

  return (
    <AppTheme>
    <GlobalBusy />
    <Router>
      <TopHeader onSignOut={handleSignOut} isSignedIn={isSignedIn} />

      <MainBodyWrapper
        isSignedIn={isSignedIn}
        role={role}
        user={user}
        onSignOut={handleSignOut}
      >
        <Routes>
          <Route path="/" element={<Navigate to={startPath} replace />} />
          {/* /home forwards to the signed-in user's own home page */}
          <Route
            path="/home"
            element={
              <Home
                isSignedIn={isSignedIn}
                role={role}
                onSignOut={handleSignOut}
              />
            }
          />

          {/* One protected home page per role */}
          {Object.values(ROLES).map((r) => (
            <Route
              key={r}
              path={`/${r}`}
              element={
                <ProtectedRoute
                  isSignedIn={isSignedIn}
                  token={token}
                  role={role}
                  allowedRoles={[r]}
                >
                  <RoleDashboard role={r} user={user} />
                </ProtectedRoute>
              }
            />
          ))}
          {/* Marketing & Sales (all college staff) */}
          <Route
            path="/coms/agents"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <AgentRegisterList role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/agents/:id"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <AgentRecord role={role} user={user} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/broadcasts"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN, ROLES.CEO, ROLES.DIRECTOR, ROLES.MARKETING]}>
                <Broadcasts role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/applications"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <StudentApplicationQueue role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/application-report"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <StudentApplicationReport role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/applications/:id"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <StudentApplicationDetail role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/induction"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <InductionContent role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/tasks"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <TaskBoard role={role} user={user} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/holidays"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <Holidays role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/audit"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.ADMIN, ROLES.COMPLIANCE, ROLES.CEO]}
              >
                <AuditLog role={role} />
              </ProtectedRoute>
            }
          />

          {/* Admin pages */}
          <Route
            path="/admin/invitations"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.ADMIN]}
              >
                <Invitations role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.ADMIN]}
              >
                <Users role={role} user={user} />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/agreements"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.ADMIN, ROLES.CEO]}
              >
                <Agreements role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN]}>
                <Courses role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/application-settings"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN]}>
                <ApplicationSettings role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN]}>
                <Reports role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/security"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN]}>
                <Security role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN]}>
                <Settings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/agreements/template"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.ADMIN]}
              >
                <AgreementTemplate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/agreements/:id"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.ADMIN, ROLES.CEO]}
              >
                <AgreementDetail />
              </ProtectedRoute>
            }
          />
          {/* Agent pages */}
          <Route
            path="/agent/application"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.AGENT]}
              >
                <MyApplication role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/agreement"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.AGENT]}
              >
                <MyAgreement role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/applications"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <StudentApplications role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/applications/:id"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <StudentApplicationForm role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/students"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <MyStudents role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/commission"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <MyCommission role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/monitoring"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <MyMonitoring role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/commission"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={STAFF_ROLES}>
                <StaffCommission role={role} user={user} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/coms/student-import"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.ADMIN, ROLES.DIRECTOR, ROLES.COE_ADMIN, ROLES.COMPLIANCE]}>
                <PortfolioImport role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/leads"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <MyLeads role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/communications"
            element={
              <ProtectedRoute isSignedIn={isSignedIn} token={token} role={role} allowedRoles={[ROLES.AGENT]}>
                <MyCommunications role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/induction"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={[ROLES.AGENT]}
              >
                <MyInduction role={role} />
              </ProtectedRoute>
            }
          />

          <Route
            path="/account/profile"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={Object.values(ROLES)}
              >
                <MyProfile role={role} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/password"
            element={
              <ProtectedRoute
                isSignedIn={isSignedIn}
                token={token}
                role={role}
                allowedRoles={Object.values(ROLES)}
              >
                <ChangePassword role={role} />
              </ProtectedRoute>
            }
          />

          <Route path="/signin" element={<SignIn onSignIn={handleSignIn} />} />
          <Route path="/auth/microsoft/callback" element={<MicrosoftCallback onSignIn={handleSignIn} />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/signup/:token" element={<SignUp />} />
          <Route path="/register/agent" element={<AgentRegister />} />
          <Route path="/register/agent/verify/:token" element={<AgentRegisterVerify />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route
            path="/reset-password"
            element={<ResetPassword onSignOut={handleSignOut} />}
          />
          <Route path="/verify/:token" element={<VerifyAccount />} />
          <Route path="/reference/:token" element={<ReferenceForm />} />
          <Route path="*" element={<Navigate to={startPath} replace />} />
        </Routes>
      </MainBodyWrapper>

      <Footer />
    </Router>
    </AppTheme>
  );
};

export default App;
