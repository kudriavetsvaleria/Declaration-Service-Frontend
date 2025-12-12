import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createDeclaration, listDeclarations } from "../api/declarations";
import type { DeclarationDto } from "../api/declarations";

function statusUa(status: string) {
  if (status === "Draft") return "Чернетка";
  if (status === "Completed") return "Зафіксовано";
  return status;
}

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
    <div className="container">
      <div className="stack">
        <div className="card">
          <div className="stack">
            <div>
              <h1 className="h1">Панель</h1>
              <div className="muted">Керуйте чернетками та зафіксованими деклараціями.</div>
            </div>

            <div className="row">
              <button className="btn btn-primary" onClick={onCreate} disabled={loading}>
                {loading ? "Створюємо..." : "Створити декларацію"}
              </button>
              <button className="btn" onClick={load}>
                Оновити список
              </button>
            </div>

            {error && (
              <div className="alert">
                <b>Помилка:</b> {error}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="stack">
            <h2 className="h2">Мої декларації</h2>

            {items.length === 0 ? (
              <div className="muted">Поки що немає декларацій. Натисніть «Створити декларацію».</div>
            ) : (
              <ul className="list">
                {items.map((x) => (
                  <li key={x.id} style={{ marginBottom: 10 }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <Link to={`/declarations/${x.id}`}>
                        {x.countryCode} {x.taxYear}
                      </Link>
                      <span className="badge">{statusUa(x.status)}</span>
                    </div>
                    <div className="small">{x.id}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
