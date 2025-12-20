import { Routes, Route } from 'react-router-dom';
import { useState } from 'react';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { TaxQuestionnaire } from './pages/TaxQuestionnaire';
import { FAQPage } from './pages/FAQPage';
import { SupportPage } from './pages/SupportPage';
import { UserProfile } from '@/types';

function App() {
  const [userProfile, setUserProfile] = useState<UserProfile>({
    country: '',
    incomeType: '',
    employmentStatus: '',
    annualIncome: '',
  });

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="profile" element={<ProfilePage userProfile={userProfile} onUpdateProfile={setUserProfile} />} />
        <Route path="calculate" element={<TaxQuestionnaire initialData={userProfile} onComplete={setUserProfile} />} />
        <Route path="faq" element={<FAQPage />} />
        <Route path="support" element={<SupportPage />} />
      </Route>
    </Routes>
  );
}

export default App;
