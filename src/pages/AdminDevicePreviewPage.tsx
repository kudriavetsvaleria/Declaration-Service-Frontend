import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/hooks/useTheme";
import { useLanguage } from "@/i18n/LanguageContext";

type DeviceKey = "phone" | "tablet" | "laptop" | "desktop";

const DEVICES: Record<DeviceKey, { label: string; labelUk: string; w: number; h: number }> = {
  phone:   { label: "Phone",   labelUk: "Телефон",  w: 375,  h: 812  },
  tablet:  { label: "Tablet",  labelUk: "Планшет",  w: 768,  h: 1024 },
  laptop:  { label: "Laptop",  labelUk: "Ноутбук",  w: 1366, h: 768  },
  desktop: { label: "Desktop", labelUk: "Десктоп",  w: 1920, h: 1080 },
};

const PAGES = [
  { path: "/",          label: "Home / Головна" },
  { path: "/calculate", label: "Tax Calculator / Калькулятор" },
  { path: "/faq",       label: "FAQ" },
  { path: "/support",   label: "Support / Підтримка" },
  { path: "/login",     label: "Login / Вхід" },
  { path: "/register",  label: "Register / Реєстрація" },
];

export function AdminDevicePreviewPage() {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isDark = theme === "dark";

  const [device, setDevice] = useState<DeviceKey>("phone");
  const [landscape, setLandscape] = useState(false);
  const [page, setPage] = useState("/");
  const [scale, setScale] = useState(1);

  const containerRef = useRef<HTMLDivElement>(null);
  const iframeKey = useRef(0);

  const isUk = language === "uk";

  const dev = DEVICES[device];
  const frameW = landscape ? dev.h : dev.w;
  const frameH = landscape ? dev.w : dev.h;

  const recalcScale = useCallback(() => {
    if (!containerRef.current) return;
    const available = containerRef.current.clientWidth - 48;
    const availableH = containerRef.current.clientHeight - 48;
    const scaleW = available / frameW;
    const scaleH = availableH / frameH;
    setScale(Math.min(1, scaleW, scaleH));
  }, [frameW, frameH]);

  useEffect(() => {
    recalcScale();
    const observer = new ResizeObserver(recalcScale);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [recalcScale]);

  const iframeSrc = window.location.origin + page;

  const bg = isDark ? "#06101f" : "#f1f5f9";
  const cardBg = isDark ? "#0d1b2e" : "#ffffff";
  const border = isDark ? "#1e3a5f" : "#e2e8f0";
  const textPrimary = isDark ? "#e2e8f0" : "#1e293b";
  const textMuted = isDark ? "#94a3b8" : "#64748b";
  const activeBtn = isDark ? "#16a34a" : "#22c55e";
  const activeBtnText = "#ffffff";
  const inactiveBtn = isDark ? "#1e3a5f" : "#f1f5f9";
  const inactiveBtnText = isDark ? "#94a3b8" : "#475569";
  const inactiveBtnHover = isDark ? "#1e4a7a" : "#e2e8f0";

  const [hoveredDevice, setHoveredDevice] = useState<DeviceKey | null>(null);
  const [hoveredRotate, setHoveredRotate] = useState(false);
  const [hoveredBack, setHoveredBack] = useState(false);

  return (
    <div style={{ background: bg, minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Toolbar */}
      <div style={{
        background: cardBg,
        borderBottom: `1px solid ${border}`,
        padding: "12px 24px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "12px",
      }}>
        {/* Back button */}
        <button
          onClick={() => navigate("/admin/validation")}
          onMouseEnter={() => setHoveredBack(true)}
          onMouseLeave={() => setHoveredBack(false)}
          style={{
            background: hoveredBack ? inactiveBtnHover : inactiveBtn,
            color: inactiveBtnText,
            border: `1px solid ${border}`,
            borderRadius: "6px",
            padding: "6px 12px",
            fontSize: "13px",
            cursor: "pointer",
            transition: "background 0.15s",
          }}
        >
          ← {isUk ? "Назад" : "Back"}
        </button>

        <span style={{ color: textPrimary, fontWeight: 600, fontSize: "15px" }}>
          {isUk ? "Перегляд на пристроях" : "Device Preview"}
        </span>

        {/* Divider */}
        <div style={{ width: "1px", height: "24px", background: border }} />

        {/* Device buttons */}
        <div style={{ display: "flex", gap: "6px" }}>
          {(Object.entries(DEVICES) as [DeviceKey, typeof DEVICES[DeviceKey]][]).map(([key, d]) => {
            const isActive = device === key;
            const isHovered = hoveredDevice === key;
            return (
              <button
                key={key}
                onClick={() => { setDevice(key); setLandscape(false); }}
                onMouseEnter={() => setHoveredDevice(key)}
                onMouseLeave={() => setHoveredDevice(null)}
                style={{
                  background: isActive ? activeBtn : isHovered ? inactiveBtnHover : inactiveBtn,
                  color: isActive ? activeBtnText : inactiveBtnText,
                  border: `1px solid ${isActive ? activeBtn : border}`,
                  borderRadius: "6px",
                  padding: "6px 12px",
                  fontSize: "13px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  transition: "background 0.15s",
                  fontWeight: isActive ? 600 : 400,
                }}
              >
                <span>{isUk ? d.labelUk : d.label}</span>
              </button>
            );
          })}
        </div>

        {/* Rotate */}
        <button
          onClick={() => setLandscape((v) => !v)}
          onMouseEnter={() => setHoveredRotate(true)}
          onMouseLeave={() => setHoveredRotate(false)}
          title={isUk ? "Повернути" : "Rotate"}
          style={{
            background: landscape ? activeBtn : hoveredRotate ? inactiveBtnHover : inactiveBtn,
            color: landscape ? activeBtnText : inactiveBtnText,
            border: `1px solid ${landscape ? activeBtn : border}`,
            borderRadius: "6px",
            padding: "6px 10px",
            fontSize: "14px",
            cursor: "pointer",
            transition: "background 0.15s",
          }}
        >
          {landscape ? "↔" : "↕"}
        </button>

        {/* Divider */}
        <div style={{ width: "1px", height: "24px", background: border }} />

        {/* Page selector */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ color: textMuted, fontSize: "13px" }}>{isUk ? "Сторінка:" : "Page:"}</span>
          <select
            value={page}
            onChange={(e) => { setPage(e.target.value); iframeKey.current += 1; }}
            style={{
              background: inactiveBtn,
              color: textPrimary,
              border: `1px solid ${border}`,
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "13px",
              cursor: "pointer",
              outline: "none",
            }}
          >
            {PAGES.map((p) => (
              <option key={p.path} value={p.path}>{p.label}</option>
            ))}
          </select>
        </div>

        {/* Size badge */}
        <span style={{
          color: textMuted,
          fontSize: "12px",
          fontFamily: "monospace",
          marginLeft: "auto",
        }}>
          {frameW} × {frameH} px &nbsp;|&nbsp; {Math.round(scale * 100)}%
        </span>
      </div>

      {/* Preview area */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          overflow: "hidden",
        }}
      >
        <div style={{
          width: frameW * scale,
          height: frameH * scale,
          flexShrink: 0,
          borderRadius: device === "phone" ? 12 * scale : device === "tablet" ? 8 * scale : 4 * scale,
          overflow: "hidden",
          boxShadow: isDark
            ? "0 0 0 2px #1e3a5f, 0 8px 40px rgba(0,0,0,0.6)"
            : "0 0 0 2px #cbd5e1, 0 8px 40px rgba(0,0,0,0.2)",
          position: "relative",
          background: "#ffffff",
        }}>
          <iframe
            key={`${device}-${landscape}-${page}`}
            src={iframeSrc}
            style={{
              width: frameW,
              height: frameH,
              border: "none",
              transformOrigin: "0 0",
              transform: `scale(${scale})`,
              display: "block",
            }}
            title={`Preview: ${page}`}
          />
        </div>
      </div>

      {/* Footer hint */}
      <div style={{
        textAlign: "center",
        padding: "8px",
        color: textMuted,
        fontSize: "11px",
        borderTop: `1px solid ${border}`,
        background: cardBg,
      }}>
        {isUk
          ? "Сторінка завантажується в iframe. Аутентифікація успадковується з поточної сесії."
          : "Page loaded in iframe. Authentication is inherited from the current session."}
      </div>
    </div>
  );
}
