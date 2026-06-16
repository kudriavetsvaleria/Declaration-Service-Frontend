import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';

const HomePage             = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })));
const ProfilePage          = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })));
const TaxQuestionnaire     = lazy(() => import('./pages/TaxQuestionnaire').then(m => ({ default: m.TaxQuestionnaire })));
const FAQPage              = lazy(() => import('./pages/FAQPage').then(m => ({ default: m.FAQPage })));
const SupportPage          = lazy(() => import('./pages/SupportPage').then(m => ({ default: m.SupportPage })));
const LoginPage            = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage         = lazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const AdminValidationPage  = lazy(() => import('./pages/AdminValidationPage').then(m => ({ default: m.AdminValidationPage })));
const AdminDevicePreviewPage = lazy(() => import('./pages/AdminDevicePreviewPage').then(m => ({ default: m.AdminDevicePreviewPage })));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[40vh] text-muted-foreground text-sm">
      Завантаження…
    </div>
  );
}

function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login"    element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="profile"   element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="dashboard" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="admin/device-preview" element={<ProtectedRoute requireAdmin><AdminDevicePreviewPage /></ProtectedRoute>} />
          <Route path="admin/validation"     element={<ProtectedRoute requireAdmin><AdminValidationPage /></ProtectedRoute>} />
          <Route path="calculate" element={<TaxQuestionnaire />} />
          <Route path="faq"       element={<FAQPage />} />
          <Route path="support"   element={<SupportPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;
