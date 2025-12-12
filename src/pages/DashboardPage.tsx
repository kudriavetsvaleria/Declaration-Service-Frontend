import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createDeclaration, listDeclarations } from "../api/declarations";
import type { DeclarationDto } from "../api/declarations";

export default function DashboardPage() {
  const nav = useNavigate();
  const [items, setItems] = useState<DeclarationDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setError(null);
    try {
      const data = await listDeclarations();
      setItems(data);
    } catch (e: any) {
      setError(e?.message ?? "Помилка завантаження");
    }
  }

  async function onCreate() {
    setLoading(true);
    setError(null);
    try {
      const created = await createDeclaration();
      await load();
      nav(`/declarations/${created.id}`);
    } catch (e: any) {
      setError(e?.message ?? "Помилка створення декларації");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <h1>Панель</h1>

      <button onClick={onCreate} disabled={loading} style={{ padding: "10px 14px" }}>
        {loading ? "Створюємо..." : "Створити декларацію"}
      </button>

      <button onClick={load} style={{ padding: "10px 14px", marginLeft: 8 }}>
        Оновити список
      </button>

      {error && (
        <div style={{ marginTop: 16, color: "crimson" }}>
          <b>Помилка:</b> {error}
        </div>
      )}

      <h3 style={{ marginTop: 16 }}>Мої декларації</h3>

      {items.length === 0 ? (
        <p>Поки що немає декларацій. Натисніть «Створити декларацію».</p>
      ) : (
        <ul>
          {items.map((x) => (
            <li key={x.id}>
              <Link to={`/declarations/${x.id}`}>
                {x.countryCode} {x.taxYear}
              </Link>{" "}
              — {x.status}
              <div style={{ fontSize: 12, opacity: 0.8 }}>{x.id}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
