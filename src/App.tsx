import { Link, Route, Routes } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import DeclarationPage from "./pages/DeclarationPage";

export default function App() {
  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="brand">Declaration Service</div>
          <nav className="nav">
            <Link to="/dashboard">Панель</Link>
          </nav>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/declarations/:id" element={<DeclarationPage />} />
      </Routes>
    </div>
  );
}
