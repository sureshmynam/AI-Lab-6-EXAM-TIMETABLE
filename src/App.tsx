import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppDataProvider} from './hooks/useAppData';
import {AppLayout} from './layouts/AppLayout';
import {AnalyticsPage} from './pages/AnalyticsPage';
import {DashboardPage} from './pages/DashboardPage';
import {ExamSetupPage} from './pages/ExamSetupPage';
import {GenerateTimetablePage} from './pages/GenerateTimetablePage';
import {RoomsPage} from './pages/RoomsPage';
import {SettingsPage} from './pages/SettingsPage';
import {SubjectsPage} from './pages/SubjectsPage';
import {VisualizerPage} from './pages/VisualizerPage';

export default function App() {
  return (
    <AppDataProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/setup" element={<ExamSetupPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/rooms" element={<RoomsPage />} />
            <Route path="/generate" element={<GenerateTimetablePage />} />
            <Route path="/visualizer" element={<VisualizerPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppDataProvider>
  );
}
