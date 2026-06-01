import { Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { TaxQuestionnaire } from './pages/TaxQuestionnaire';
import { FAQPage } from './pages/FAQPage';
import { SupportPage } from './pages/SupportPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDevicePreviewPage } from './pages/AdminDevicePreviewPage';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="dashboard" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="admin/device-preview" element={<ProtectedRoute requireAdmin><AdminDevicePreviewPage /></ProtectedRoute>} />
        <Route path="calculate" element={<TaxQuestionnaire />} />
        <Route path="faq" element={<FAQPage />} />
        <Route path="support" element={<SupportPage />} />
      </Route>
    </Routes>
  );
}

export default App;
