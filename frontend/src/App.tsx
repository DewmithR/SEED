import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Assistant from './pages/Assistant';
import PlotSetup from './pages/PlotSetup';
import PlantHealth from './pages/PlantHealth';
import Milestone from './pages/Milestone';
import Officer from './pages/Officer';
import Settings from './pages/Settings';
import { RequireAuth, RequireRole } from './auth/RequireAuth';
import { devPreviewEnabled } from './lib/devPreview';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={devPreviewEnabled ? '/dashboard' : '/login'} replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />
      <Route
        path="/onboarding/plot"
        element={
          <RequireAuth>
            <PlotSetup />
          </RequireAuth>
        }
      />
      <Route
        path="/plant-health"
        element={
          <RequireAuth>
            <PlantHealth />
          </RequireAuth>
        }
      />
      <Route
        path="/assistant"
        element={
          <RequireAuth>
            <Assistant />
          </RequireAuth>
        }
      />
      <Route
        path="/milestone/:planId"
        element={
          <RequireAuth>
            <Milestone />
          </RequireAuth>
        }
      />
      <Route
        path="/settings"
        element={
          <RequireAuth>
            <Settings />
          </RequireAuth>
        }
      />
      <Route
        path="/officer"
        element={
          <RequireAuth>
            <RequireRole role="officer">
              <Officer />
            </RequireRole>
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
