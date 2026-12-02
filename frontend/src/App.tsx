import { useEffect } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// Layouts

import DashboardLayout from "./layouts/DashboardLayout";
import AuthLayout from "./layouts/AuthLayout";

// Route protection

import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";

// Authentication pages

import Login from "./pages/Login";
import Register from "./pages/Register";

// Application pages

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
import Settings from "./pages/Settings";
import Notifications from "./pages/Notifications";

// Authentication store

import { useAuthStore } from "./store/auth.store";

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

        {/* Default route */}

        <Route
          path="/"
          element={
            <Navigate to="/dashboard" replace />
          }
        />

        {/* Public authentication routes */}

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

        {/* Protected application routes */}

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/workflows"
              element={<Workflows />}
            />

            <Route
              path="/workflow-editor"
              element={<WorkflowEditor />}
            />

            <Route
              path="/executions"
              element={<Executions />}
            />

            <Route
              path="/ai-generator"
              element={<AIGenerator />}
            />

            <Route
              path="/webhooks"
              element={<Webhooks />}
            />

            <Route
              path="/schedules"
              element={<Schedules />}
            />

            <Route
              path="/integrations"
              element={<Integrations />}
            />

            <Route
              path="/credentials"
              element={<Credentials />}
            />

            <Route
              path="/analytics"
              element={<Analytics />}
            />

            <Route
              path="/notifications"
              element={<Notifications />}
            />

            <Route
              path="/settings"
              element={<Settings />}
            />

          </Route>
        </Route>

        {/* Fallback route */}

        <Route
          path="*"
          element={
            <Navigate to="/dashboard" replace />
          }
        />

      </Routes>
    </BrowserRouter>
  );
}