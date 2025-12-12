import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getDeclaration } from "../api/declarations";
import type { DeclarationDto } from "../api/declarations";

export default function DeclarationPage() {
  const { id } = useParams();
  const [item, setItem] = useState<DeclarationDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setError(null);
      try {
        const data = await getDeclaration(id);
        setItem(data);
      } catch (e: any) {
        setError(e?.message ?? "Ошибка загрузки");
      }
    }
    load();
  }, [id]);

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <Link to="/dashboard">← Назад</Link>
      <h1 style={{ marginTop: 12 }}>Декларация</h1>

      {error && (
        <div style={{ color: "crimson" }}>
          <b>Ошибка:</b> {error}
        </div>
      )}
      {!item && !error && <p>Загрузка...</p>}

      {item && (
        <div>
          <p>
            <b>ID:</b> <code>{item.id}</code>
          </p>
          <p>
            <b>Страна:</b> {item.countryCode}
          </p>
          <p>
            <b>Год:</b> {item.taxYear}
          </p>
          <p>
            <b>Статус:</b> {item.status}
          </p>
          <p>
            <b>Создано:</b> {new Date(item.createdAtUtc).toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}
