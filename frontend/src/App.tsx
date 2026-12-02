import { useEffect } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// ==========================================
// LAYOUTS
// ==========================================

import DashboardLayout from "./layouts/DashboardLayout";
import AuthLayout from "./layouts/AuthLayout";

// ==========================================
// ROUTE PROTECTION
// ==========================================

import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";

// ==========================================
// AUTHENTICATION PAGES
// ==========================================

import Login from "./pages/Login";
import Register from "./pages/Register";

// ==========================================
// APPLICATION PAGES
// ==========================================

import Dashboard from "./pages/Dashboard";
import Workflows from "./pages/Workflows";
import Executions from "./pages/Executions";
import AIGenerator from "./pages/AIGenerator";
import WorkflowEditor from "./pages/WorkflowEditor";
import Webhooks from "./pages/Webhooks";
import Schedules from "./pages/Schedules";
import Credentials from "./pages/Credentials";
import Integrations from "./pages/Integrations";
import Analytics from "./pages/Analytics";
import ComingSoon from "./pages/ComingSoon";

// ==========================================
// AUTHENTICATION STORE
// ==========================================

import { useAuthStore } from "./store/auth.store";

// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {

  const initialize = useAuthStore(
    (state) => state.initialize
  );

  useEffect(() => {

    void initialize();

  }, [initialize]);

  return (

    <BrowserRouter>

      <Routes>

        {/* Default Route */}

        <Route
          path="/"
          element={
            <Navigate
              to="/dashboard"
              replace
            />
          }
        />

        {/* Public Authentication Routes */}

        <Route element={<PublicRoute />}>

          <Route element={<AuthLayout />}>

            <Route
              path="/login"
              element={<Login />}
            />

            <Route
              path="/register"
              element={<Register />}
            />

          </Route>

        </Route>

        {/* Protected Application Routes */}

        <Route element={<ProtectedRoute />}>

          <Route element={<DashboardLayout />}>

            {/* Dashboard */}

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            {/* Workflow Management */}

            <Route
              path="/workflows"
              element={<Workflows />}
            />

            {/* Visual Workflow Editor */}

            <Route
              path="/workflow-editor"
              element={<WorkflowEditor />}
            />

            {/* Workflow Executions */}

            <Route
              path="/executions"
              element={<Executions />}
            />

            {/* AI Workflow Generator */}

            <Route
              path="/ai-generator"
              element={<AIGenerator />}
            />

            {/* Webhook Management */}

            <Route
              path="/webhooks"
              element={<Webhooks />}
            />

            {/* Schedule Management */}

            <Route
              path="/schedules"
              element={<Schedules />}
            />

            {/* External Integrations */}

            <Route
              path="/integrations"
              element={<Integrations />}
            />

            {/* Credential Management */}

            <Route
              path="/credentials"
              element={<Credentials />}
            />

            {/* Analytics Dashboard */}

            <Route
              path="/analytics"
              element={<Analytics />}
            />

            {/* Settings */}

            <Route
              path="/settings"
              element={
                <ComingSoon
                  title="Settings"
                  description="Manage your account, preferences and workspace settings."
                />
              }
            />

          </Route>

        </Route>

        {/* Fallback Route */}

        <Route
          path="*"
          element={
            <Navigate
              to="/dashboard"
              replace
            />
          }
        />

      </Routes>

    </BrowserRouter>
  );
}