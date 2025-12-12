import { Link, Route, Routes } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import DeclarationPage from "./pages/DeclarationPage";

export default function App() {
  return (
    <div>
      <header style={{ padding: 16, borderBottom: "1px solid #333" }}>
        <div style={{ maxWidth: 720, margin: "0 auto", display: "flex", gap: 12 }}>
          <Link to="/dashboard">Dashboard</Link>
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
