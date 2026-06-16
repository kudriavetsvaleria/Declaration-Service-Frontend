import { useNavigate } from "react-router-dom";
import { useTheme } from "@/hooks/useTheme";
import { useLanguage } from "@/i18n/LanguageContext";
import { usePageTitle } from "@/hooks/usePageTitle";

const PAGES = [
  { path: "/",          labelUk: "Головна",        labelEn: "Home" },
  { path: "/calculate", labelUk: "Калькулятор",    labelEn: "Tax Calculator" },
  { path: "/profile",   labelUk: "Профіль",        labelEn: "Profile" },
  { path: "/faq",       labelUk: "FAQ",             labelEn: "FAQ" },
  { path: "/support",   labelUk: "Підтримка",      labelEn: "Support" },
  { path: "/login",     labelUk: "Вхід",           labelEn: "Login" },
  { path: "/register",  labelUk: "Реєстрація",     labelEn: "Register" },
];

const DEVICES = [
  { label: "Mobile",   labelUk: "Мобільний",  width: 375  },
  { label: "Tablet",   labelUk: "Планшет",    width: 768  },
  { label: "Laptop",   labelUk: "Ноутбук",    width: 1366 },
  { label: "Desktop",  labelUk: "Десктоп",    width: 1920 },
];

export function AdminTestingPage() {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isDark = theme === "dark";
  const isUk = language === "uk";

  usePageTitle(isUk ? "Тестування" : "Testing");

  const bg         = isDark ? "#06101f" : "#f1f5f9";
  const cardBg     = isDark ? "#0d1b2e" : "#ffffff";
  const border     = isDark ? "#1e3a5f" : "#e2e8f0";
  const text       = isDark ? "#e2e8f0" : "#0f172a";
  const muted      = isDark ? "#94a3b8" : "#64748b";
  const accent     = isDark ? "#3b82f6" : "#0056b3";
  const accentBg   = isDark ? "rgba(59,130,246,0.10)" : "rgba(0,86,179,0.07)";
  const hoverBg    = isDark ? "#1e3a5f" : "#f8fafc";
  const tagBg      = isDark ? "rgba(59,130,246,0.15)" : "rgba(0,86,179,0.08)";

  function openPage(path: string, width?: number) {
    const url = window.location.origin + path;
    const features = width
      ? `width=${width},height=800,resizable=yes,scrollbars=yes`
      : undefined;
    window.open(url, "_blank", features);
  }

  return (
    <div style={{ minHeight: "100vh", background: bg, padding: "32px 24px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
          <button
            onClick={() => navigate("/profile")}
            style={{
              background: cardBg, border: `1px solid ${border}`, borderRadius: 8,
              padding: "7px 14px", fontSize: 13, color: muted, cursor: "pointer",
            }}
          >
            ← {isUk ? "Назад" : "Back"}
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: text }}>
              {isUk ? "Тестування" : "Testing"}
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: muted, marginTop: 2 }}>
              {isUk ? "Адміністративна панель перевірки сторінок" : "Admin page verification panel"}
            </p>
          </div>
        </div>

        {/* Pages section */}
        <div style={{
          background: cardBg, border: `1px solid ${border}`,
          borderRadius: 12, overflow: "hidden", marginBottom: 24,
        }}>
          <div style={{
            padding: "16px 20px", borderBottom: `1px solid ${border}`,
            display: "flex", alignItems: "center", gap: 8,
          }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: text }}>
              {isUk ? "Сторінки додатку" : "App pages"}
            </span>
            <span style={{
              fontSize: 11, fontWeight: 600, background: tagBg, color: accent,
              borderRadius: 6, padding: "2px 8px",
            }}>
              {PAGES.length}
            </span>
          </div>

          {PAGES.map((page, i) => (
            <div
              key={page.path}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "14px 20px",
                borderBottom: i < PAGES.length - 1 ? `1px solid ${border}` : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <code style={{
                  fontSize: 13, color: accent, background: accentBg,
                  borderRadius: 6, padding: "3px 8px", fontFamily: "monospace",
                }}>
                  {page.path}
                </code>
                <span style={{ fontSize: 14, color: muted }}>
                  {isUk ? page.labelUk : page.labelEn}
                </span>
              </div>

              {/* Open buttons per device width */}
              <div style={{ display: "flex", gap: 6 }}>
                {DEVICES.map((d) => (
                  <button
                    key={d.label}
                    onClick={() => openPage(page.path, d.width)}
                    title={`${d.width}px`}
                    style={{
                      background: hoverBg, border: `1px solid ${border}`,
                      borderRadius: 6, padding: "5px 10px",
                      fontSize: 12, color: muted, cursor: "pointer",
                      transition: "color 0.15s",
                    }}
                    onMouseEnter={e => { e.currentTarget.style.color = accent; e.currentTarget.style.borderColor = accent; }}
                    onMouseLeave={e => { e.currentTarget.style.color = muted; e.currentTarget.style.borderColor = border; }}
                  >
                    {isUk ? d.labelUk : d.label}
                  </button>
                ))}
                <button
                  onClick={() => openPage(page.path)}
                  style={{
                    background: accentBg, border: `1px solid ${accent}`,
                    borderRadius: 6, padding: "5px 10px",
                    fontSize: 12, color: accent, cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  {isUk ? "Відкрити" : "Open"}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Hint */}
        <p style={{ fontSize: 12, color: muted, textAlign: "center", margin: 0 }}>
          {isUk
            ? "Кнопки «Мобільний / Планшет / Ноутбук / Десктоп» відкривають сторінку у новому вікні з відповідною шириною."
            : "Mobile / Tablet / Laptop / Desktop buttons open the page in a new window with the corresponding width."}
        </p>
      </div>
    </div>
  );
}
