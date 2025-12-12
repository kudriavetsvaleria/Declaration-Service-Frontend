import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getDeclaration, submitDeclaration, updateDeclaration } from "../api/declarations";
import type { DeclarationDto } from "../api/declarations";

export default function DeclarationPage() {
  const { id } = useParams();

  const [item, setItem] = useState<DeclarationDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [countryCode, setCountryCode] = useState("PL");
  const [taxYear, setTaxYear] = useState<number>(2025);

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = useMemo(() => item?.status !== "Submitted", [item]);

  async function load() {
    if (!id) return;
    setError(null);
    try {
      const data = await getDeclaration(id);
      setItem(data);
      setCountryCode(data.countryCode);
      setTaxYear(data.taxYear);
    } catch (e: any) {
      setError(e?.message ?? "Помилка завантаження");
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function onSave() {
    if (!id) return;

    // простая валидация на фронте
    const cc = countryCode.trim().toUpperCase();
    if (cc.length !== 2) {
      setError("Код країни має містити 2 літери (наприклад: PL).");
      return;
    }
    if (taxYear < 2000 || taxYear > 2100) {
      setError("Рік має бути в діапазоні 2000–2100.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const updated = await updateDeclaration(id, { taxYear, countryCode: cc });
      setItem(updated);
      setIsEditing(false);
    } catch (e: any) {
      setError(e?.message ?? "Помилка збереження");
    } finally {
      setSaving(false);
    }
  }

  async function onSubmit() {
    if (!id) return;

    setSubmitting(true);
    setError(null);
    try {
      const updated = await submitDeclaration(id);
      setItem(updated);
      setIsEditing(false);
    } catch (e: any) {
      setError(e?.message ?? "Помилка фіксації");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <Link to="/dashboard">← Назад</Link>

      <h1 style={{ marginTop: 12 }}>Декларація</h1>

      {error && (
        <div style={{ marginTop: 12, color: "crimson" }}>
          <b>Помилка:</b> {error}
        </div>
      )}

      {!item && !error && <p>Завантаження...</p>}

      {item && (
        <div style={{ marginTop: 12 }}>
          <p>
            <b>ID:</b> <code>{item.id}</code>
          </p>

          <p>
            <b>Статус:</b> {item.status}
          </p>

          <p>
            <b>Створено:</b> {new Date(item.createdAtUtc).toLocaleString()}
          </p>

          <hr style={{ opacity: 0.2, margin: "16px 0" }} />

          {!isEditing ? (
            <>
              <p>
                <b>Країна:</b> {item.countryCode}
              </p>
              <p>
                <b>Рік:</b> {item.taxYear}
              </p>

              <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
                <button onClick={() => setIsEditing(true)} style={{ padding: "10px 14px" }}>
                  Редагувати
                </button>

                <button
                  onClick={onSubmit}
                  disabled={!canSubmit || submitting}
                  style={{ padding: "10px 14px" }}
                  title={!canSubmit ? "Декларація вже зафіксована" : ""}
                >
                  {submitting ? "Фіксуємо..." : "Зафіксувати декларацію"}
                </button>

                <button onClick={load} style={{ padding: "10px 14px" }}>
                  Оновити
                </button>
              </div>
            </>
          ) : (
            <>
              <div style={{ display: "grid", gap: 12, maxWidth: 320 }}>
                <label style={{ display: "grid", gap: 6 }}>
                  <span><b>Країна</b> (код 2 літери)</span>
                  <input
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    placeholder="PL"
                    style={{ padding: "10px 12px" }}
                  />
                </label>

                <label style={{ display: "grid", gap: 6 }}>
                  <span><b>Рік</b></span>
                  <input
                    type="number"
                    value={taxYear}
                    onChange={(e) => setTaxYear(Number(e.target.value))}
                    style={{ padding: "10px 12px" }}
                  />
                </label>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
                <button onClick={onSave} disabled={saving} style={{ padding: "10px 14px" }}>
                  {saving ? "Зберігаємо..." : "Зберегти"}
                </button>

                <button
                  onClick={() => {
                    setIsEditing(false);
                    // вернуть значения к серверным
                    setCountryCode(item.countryCode);
                    setTaxYear(item.taxYear);
                    setError(null);
                  }}
                  style={{ padding: "10px 14px" }}
                >
                  Скасувати
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
