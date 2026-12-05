import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Placeholder from './pages/Placeholder';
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
            <Placeholder title="Grower Dashboard" note="Port of grower_dashboard_agrova_style.html — next milestone (live Firestore reads + weather + AI chat)." />
          </RequireAuth>
        }
      />
      <Route
        path="/onboarding/plot"
        element={
          <RequireAuth>
            <Placeholder title="AI Plot Setup" note="Port of seed_sri_lanka_ai_plot_setup.html — next milestone (growing_spaces + recommend-crops + blueprint)." />
          </RequireAuth>
        }
      />
      <Route
        path="/plant-health"
        element={
          <RequireAuth>
            <Placeholder title="Plant Health" note="Port of seed_sri_lanka_3d_plant_health_ai.html — next milestone (photo AI + health_investigations)." />
          </RequireAuth>
        }
      />
      <Route
        path="/settings"
        element={
          <RequireAuth>
            <Placeholder title="Settings & Account" note="Port of seed_sri_lanka_settings_account.html — next milestone." />
          </RequireAuth>
        }
      />
      <Route
        path="/milestone/:planId"
        element={
          <RequireAuth>
            <Placeholder title="Milestone Check-In" note="New screen — live camera + GPS + milestone_verifications + backend AI check." />
          </RequireAuth>
        }
      />
      <Route
        path="/officer"
        element={
          <RequireAuth>
            <RequireRole role="officer">
              <Placeholder title="Officer Portal" note="New screen — regional queue + map + approve/flag + export; officer role required." />
            </RequireRole>
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
