import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getDeclaration, submitDeclaration, updateDeclaration } from "../api/declarations";
import type { DeclarationDto } from "../api/declarations";

function statusUa(status: string) {
  if (status === "Draft") return "Чернетка";
  if (status === "Completed") return "Зафіксовано";
  return status;
}

export default function DeclarationPage() {
  const { id } = useParams();

  const [item, setItem] = useState<DeclarationDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [countryCode, setCountryCode] = useState("PL");
  const [taxYear, setTaxYear] = useState<number>(2025);

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canComplete = useMemo(() => item?.status !== "Completed", [item]);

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

  async function onComplete() {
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
    <div className="container">
      <div className="stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <Link to="/dashboard">← Назад</Link>
          {item && <span className="badge">Статус: {statusUa(item.status)}</span>}
        </div>

        <div className="card">
          <div className="stack">
            <div>
              <h1 className="h1" style={{ fontSize: 34 }}>Декларація</h1>
              <div className="muted">Перегляд, редагування та фіксація даних.</div>
            </div>

            {error && (
              <div className="alert">
                <b>Помилка:</b> {error}
              </div>
            )}

            {!item && !error && <div className="muted">Завантаження...</div>}

            {item && (
              <>
                <div className="kv">
                  <b>ID</b> <code>{item.id}</code>
                  <b>Створено</b> <span>{new Date(item.createdAtUtc).toLocaleString()}</span>
                </div>

                <hr className="hr" />

                {!isEditing ? (
                  <>
                    <div className="kv">
                      <b>Країна</b> <span>{item.countryCode}</span>
                      <b>Рік</b> <span>{item.taxYear}</span>
                    </div>

                    <div className="row" style={{ marginTop: 10 }}>
                      <button className="btn" onClick={() => setIsEditing(true)}>
                        Редагувати
                      </button>

                      <button
                        className="btn btn-primary"
                        onClick={onComplete}
                        disabled={!canComplete || submitting}
                        title={!canComplete ? "Декларація вже зафіксована" : ""}
                      >
                        {submitting ? "Фіксуємо..." : "Зафіксувати декларацію"}
                      </button>

                      <button className="btn" onClick={load}>
                        Оновити
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="row">
                      <label style={{ display: "grid", gap: 6 }}>
                        <span className="muted"><b>Країна</b> (код 2 літери)</span>
                        <input
                          className="input"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          placeholder="PL"
                        />
                      </label>

                      <label style={{ display: "grid", gap: 6 }}>
                        <span className="muted"><b>Рік</b></span>
                        <input
                          className="input"
                          type="number"
                          value={taxYear}
                          onChange={(e) => setTaxYear(Number(e.target.value))}
                        />
                      </label>
                    </div>

                    <div className="row" style={{ marginTop: 8 }}>
                      <button className="btn btn-primary" onClick={onSave} disabled={saving}>
                        {saving ? "Зберігаємо..." : "Зберегти"}
                      </button>

                      <button
                        className="btn"
                        onClick={() => {
                          setIsEditing(false);
                          setCountryCode(item.countryCode);
                          setTaxYear(item.taxYear);
                          setError(null);
                        }}
                      >
                        Скасувати
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
