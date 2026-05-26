import { useMemo, useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getCountryTaxSystem } from "@/lib/tax/core/country-registry";
import { ALL_VALIDATION_CASES, VALIDATION_SUITES, type LocalizedString } from "@/lib/tax/test-registry";
import { deriveFacts } from "@/lib/tax/facts";
import { useLanguage } from "@/i18n/LanguageContext";
import { useTheme } from "@/hooks/useTheme";
import {
  ChevronRight, RefreshCw, Download, Monitor,
  CheckCircle2, AlertTriangle, XCircle, FlaskConical, ExternalLink,
} from "lucide-react";

// ─── Utilities ────────────────────────────────────────────────────────────────

function getLocalized(s: LocalizedString | string, lang: string): string {
  if (typeof s === "string") return s;
  return (s as LocalizedString)[lang as keyof LocalizedString] ?? (s as LocalizedString).en;
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value === 0 ? 0 : value);
}

type ValidationRow = {
  item: (typeof ALL_VALIDATION_CASES)[number];
  siteTax: number;
  delta: number;
  status: "PASS" | "WARN" | "FAIL";
  confidence: "HIGH" | "MEDIUM" | "LOW";
  confidenceReasons: string[];
  systemVerdict: string;
  expectedVerdict?: string;
  filingMatch: boolean;
  filingReasons: string[];
};

function toCsv(rows: ValidationRow[], lang: string): string {
  const header = ["country","taxYear","caseId","title","manual","system","delta","tolerance","status","confidence","confidenceReasons","systemVerdict","expectedVerdict","filingMatch"];
  const data = rows.map((r) => [
    r.item.countryCode, r.item.taxYear.toString(), r.item.id,
    getLocalized(r.item.title, lang),
    r.item.manual.estimatedTax.toFixed(2), r.siteTax.toFixed(2), r.delta.toFixed(2),
    r.item.manual.tolerance.toFixed(2), r.status, r.confidence,
    r.confidenceReasons.join(" | "), r.systemVerdict, r.expectedVerdict || "",
    r.filingMatch ? "YES" : "NO",
  ]);
  return [header, ...data]
    .map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
    .join("\n");
}

function downloadFile(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

const COUNTRY_FLAGS: Record<string, string> = {
  BG: "🇧🇬", PL: "🇵🇱", DE: "🇩🇪", FR: "🇫🇷", ES: "🇪🇸", UA: "🇺🇦",
};

// ─── Sub-components ────────────────────────────────────────────────────────────

function MetricBox({
  label, value, note, valueColor, isDark,
}: {
  label: string;
  value: string;
  note?: string;
  valueColor?: "green" | "red" | "default";
  isDark: boolean;
}) {
  const colorMap = {
    green: isDark ? "#4ade80" : "#16a34a",
    red:   isDark ? "#f87171" : "#dc2626",
    default: isDark ? "#f1f5f9" : "#0f172a",
  };
  const col = colorMap[valueColor ?? "default"];
  return (
    <div style={{
      padding: "10px 12px", borderRadius: 8,
      border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)"}`,
      background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
    }}>
      <p style={{ fontSize: 10, color: isDark ? "rgba(148,163,184,0.65)" : "#94a3b8", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        {label}
      </p>
      <p style={{ fontSize: 14, fontWeight: 700, color: col, margin: 0 }}>{value}</p>
      {note && <p style={{ fontSize: 10, color: isDark ? "rgba(148,163,184,0.45)" : "#94a3b8", marginTop: 3, marginBottom: 0 }}>{note}</p>}
    </div>
  );
}

function ReasonsList({ reasons, isDark }: { reasons: string[]; isDark: boolean }) {
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3 }}>
      {reasons.map((r) => (
        <li key={r} style={{ fontSize: 11, color: isDark ? "#cbd5e1" : "#334155", display: "flex", gap: 5 }}>
          <span style={{ color: isDark ? "rgba(148,163,184,0.4)" : "#94a3b8", flexShrink: 0 }}>•</span>
          {r}
        </li>
      ))}
    </ul>
  );
}

function SectionBox({ title, isDark, children }: { title: string; isDark: boolean; children: React.ReactNode }) {
  return (
    <div style={{
      padding: "10px 12px", borderRadius: 8,
      border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}`,
      background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
    }}>
      <p style={{ fontSize: 10, color: isDark ? "rgba(148,163,184,0.65)" : "#94a3b8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        {title}
      </p>
      {children}
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export function AdminValidationPage() {
  const { language } = useLanguage();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const navigate = useNavigate();

  // ── state
  const [country, setCountry] = useState<string>("ALL");
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [detailCards, setDetailCards] = useState<Set<string>>(new Set());
  const [tableExpanded, setTableExpanded] = useState(false);
  const [colWidths, setColWidths] = useState<(number | null)[]>([36, null, 52, 120, 120, 100, 72]);
  const resizingRef = useRef<{ colIndex: number; startX: number; startWidth: number } | null>(null);
  const thRefs = useRef<(HTMLTableCellElement | null)[]>([]);
  const [runNonce, setRunNonce] = useState(0);
  const [lastRunAt, setLastRunAt] = useState<Date>(new Date());

  // ── computed
  const rows = useMemo<ValidationRow[]>(() => {
    let source: typeof ALL_VALIDATION_CASES;
    if (country !== "ALL") {
      source = ALL_VALIDATION_CASES.filter((c) => c.countryCode === country);
    } else {
      const grouped = new Map<string, (typeof ALL_VALIDATION_CASES)[number][]>();
      for (const c of ALL_VALIDATION_CASES) {
        if (!grouped.has(c.countryCode)) grouped.set(c.countryCode, []);
        grouped.get(c.countryCode)!.push(c);
      }
      source = [];
      const arrays = [...grouped.values()];
      const maxLen = Math.max(...arrays.map((a) => a.length));
      for (let i = 0; i < maxLen; i++)
        for (const arr of arrays)
          if (i < arr.length) source.push(arr[i]);
    }
    return source.map((item) => {
      const taxSystem  = getCountryTaxSystem(item.countryCode);
      const system     = taxSystem.calculateTax(item.profile);
      const facts      = deriveFacts(item.profile);
      const residence  = taxSystem.determineResidence(item.profile, facts);
      const obligations = taxSystem.determineObligations(item.profile, facts, residence);
      const siteTax    = system.estimatedTaxBGN;
      const delta      = siteTax - item.manual.estimatedTax;
      const absDelta   = Math.abs(delta);
      let status: ValidationRow["status"] =
        absDelta <= item.manual.tolerance ? "PASS" :
        absDelta <= item.manual.tolerance * 2 ? "WARN" : "FAIL";
      const expectedVerdict = item.expectedOutcome?.filingVerdict;
      const filingMatch = !expectedVerdict || expectedVerdict === obligations.verdict;
      if (!filingMatch) status = "FAIL";
      return {
        item, siteTax, delta, status,
        confidence: system.calculationConfidence.level,
        confidenceReasons: system.calculationConfidence.reasons,
        systemVerdict: obligations.verdict,
        expectedVerdict,
        filingMatch,
        filingReasons: obligations.reasons,
      };
    });
  }, [country, runNonce]);

  const summary = useMemo(() => {
    const pass = rows.filter((r) => r.status === "PASS").length;
    const warn = rows.filter((r) => r.status === "WARN").length;
    const fail = rows.filter((r) => r.status === "FAIL").length;
    return { pass, warn, fail, total: rows.length };
  }, [rows]);

  const criticalDeltas = useMemo(
    () => [...rows].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 5),
    [rows]
  );

  const passRate = summary.total > 0 ? Math.round((summary.pass / summary.total) * 100) : 0;

  // ── handlers
  function rerun(): void {
    setRunNonce((v) => v + 1);
    setLastRunAt(new Date());
  }

  function exportJson(): void {
    const payload = {
      generatedAt: new Date().toISOString(),
      filterCountry: country,
      summary,
      rows: rows.map((r) => ({
        id: r.item.id, countryCode: r.item.countryCode, taxYear: r.item.taxYear,
        title: getLocalized(r.item.title, language),
        manual: r.item.manual.estimatedTax, system: Number(r.siteTax.toFixed(2)),
        delta: Number(r.delta.toFixed(2)), tolerance: r.item.manual.tolerance,
        status: r.status, confidence: r.confidence,
        confidenceReasons: r.confidenceReasons, systemVerdict: r.systemVerdict,
        expectedVerdict: r.expectedVerdict, filingMatch: r.filingMatch,
        filingReasons: r.filingReasons,
      })),
    };
    downloadFile(JSON.stringify(payload, null, 2), `validation-report-${country}-${Date.now()}.json`, "application/json");
  }

  function exportCsv(): void {
    downloadFile(toCsv(rows, language), `validation-report-${country}-${Date.now()}.csv`, "text/csv;charset=utf-8");
  }

  function onResizeMouseDown(e: React.MouseEvent, colIndex: number): void {
    e.preventDefault();
    const th = thRefs.current[colIndex];
    const startWidth = th ? th.offsetWidth : (colWidths[colIndex] ?? 100);
    resizingRef.current = { colIndex, startX: e.clientX, startWidth };
  }

  useEffect(() => {
    function onMouseMove(e: MouseEvent): void {
      if (!resizingRef.current) return;
      const { colIndex, startX, startWidth } = resizingRef.current;
      setColWidths((prev) => prev.map((w, i) => i === colIndex ? Math.max(30, startWidth + (e.clientX - startX)) : w));
    }
    function onMouseUp(): void { resizingRef.current = null; }
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  function openInQuestionnaire(item: (typeof ALL_VALIDATION_CASES)[number]): void {
    navigate("/calculate", { state: { prefilledProfile: item.profile, testCaseId: item.id, testCaseTitle: item.title } });
  }

  function toggleCard(id: string): void {
    setExpandedCards((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  function toggleDetail(id: string): void {
    setDetailCards((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  // ── labels
  const uk = language === "uk";
  const lbl = {
    title:        uk ? "Валідація податкових кейсів" : "Tax Case Validation",
    subtitle:     uk ? "Порівняння ручного еталонного розрахунку з результатом системи" : "Comparing manual benchmark calculations against system results",
    country:      uk ? "Країна" : "Country",
    allCountries: uk ? "Усі країни" : "All countries",
    rerun:        uk ? "Перезапустити" : "Re-run",
    critDeltas:   uk ? "Топ-5 критичних дельт" : "Top-5 critical deltas",
    casesTable:   uk ? "Огляд кейсів" : "Cases overview",
    detailedView: uk ? "Детальний огляд" : "Detailed review",
    showMore:     uk ? "Показати всі" : "Show all",
    showLess:     uk ? "Сховати" : "Collapse",
    manual:       uk ? "Еталон" : "Benchmark",
    system:       uk ? "Система" : "System",
    delta:        "Delta",
    tolerance:    uk ? "Допуск:" : "Tolerance:",
    expVerdict:   uk ? "Очікуваний вердикт" : "Expected verdict",
    sysVerdict:   uk ? "Вердикт сервісу" : "Service verdict",
    whyVerdict:   uk ? "Обґрунтування вердикту" : "Verdict reasoning",
    confidence:   uk ? "Впевненість" : "Confidence",
    showDetails:  uk ? "Деталі розрахунку ▸" : "Calculation details ▸",
    hideDetails:  uk ? "Сховати деталі ▴" : "Hide details ▴",
    openInCalc:   uk ? "Відкрити" : "Open",
    expOutcome:   uk ? "Очікуваний результат (правова інтерпретація)" : "Expected outcome (legal interpretation)",
    wizard:       uk ? "Кроки wizard" : "Wizard walkthrough",
    answer:       uk ? "Відповідь:" : "Answer:",
    why:          uk ? "Чому:" : "Why:",
    sources:      uk ? "Офіційні джерела" : "Official sources",
    lastRun:      uk ? "Останній прогін:" : "Last run:",
    passRate:     uk ? "Рівень проходження" : "Pass rate",
    devices:      uk ? "Пристрої" : "Devices",
    caseCol:      uk ? "Кейс" : "Case",
    yearCol:      uk ? "Рік" : "Year",
  };

  // ── badge styles
  const statusStyle: Record<"PASS" | "WARN" | "FAIL", React.CSSProperties> = {
    PASS: { background: isDark ? "rgba(34,197,94,0.15)"  : "rgba(34,197,94,0.10)",  color: isDark ? "#4ade80" : "#16a34a", border: `1px solid ${isDark ? "rgba(34,197,94,0.30)"  : "rgba(34,197,94,0.35)"}` },
    WARN: { background: isDark ? "rgba(234,179,8,0.15)"  : "rgba(234,179,8,0.10)",  color: isDark ? "#facc15" : "#ca8a04", border: `1px solid ${isDark ? "rgba(234,179,8,0.30)"  : "rgba(234,179,8,0.35)"}` },
    FAIL: { background: isDark ? "rgba(239,68,68,0.15)"  : "rgba(239,68,68,0.10)",  color: isDark ? "#f87171" : "#dc2626", border: `1px solid ${isDark ? "rgba(239,68,68,0.30)"  : "rgba(239,68,68,0.35)"}` },
  };
  const confidenceColor: Record<"HIGH" | "MEDIUM" | "LOW", string> = {
    HIGH:   isDark ? "#4ade80" : "#16a34a",
    MEDIUM: isDark ? "#facc15" : "#ca8a04",
    LOW:    isDark ? "#f87171" : "#dc2626",
  };

  const border   = isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)";
  const cardBg   = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.015)";
  const subBg    = isDark ? "rgba(0,0,0,0.20)" : "rgba(0,0,0,0.025)";
  const mutedTxt = isDark ? "rgba(148,163,184,0.65)" : "#94a3b8";
  const bodyTxt  = isDark ? "#cbd5e1" : "#334155";
  const headTxt  = isDark ? "#f1f5f9" : "#0f172a";

  const TABLE_ROWS_DEFAULT = 8;

  return (
    <div style={{ background: isDark ? "#06101f" : "#f1f5f9", minHeight: "100vh" }}>
      <style>{`
        @media (max-width: 640px) {
          .adm-stats { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
          .adm-stats-pills { display: flex; flex-wrap: wrap; gap: 12px; }
          .adm-stats-right { flex-wrap: wrap !important; margin-left: 0 !important; gap: 8px !important; }
          .adm-prog { min-width: 100px !important; }
          .adm-divider { display: none !important; }
          .adm-card-row { flex-wrap: wrap !important; padding: 8px 10px !important; gap: 6px !important; }
          .adm-card-year { display: none !important; }
          .adm-card-open { padding: 4px 8px !important; font-size: 10px !important; }
          .adm-grid-3 { grid-template-columns: 1fr !important; }
          .adm-grid-2 { grid-template-columns: 1fr !important; }
          .adm-outer { padding: 16px 12px !important; }
        }
        @media (max-width: 480px) {
          .adm-card-delta { font-size: 10px !important; }
          .adm-card-title { font-size: 12px !important; }
        }
      `}</style>
      <div className="adm-outer" style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 20px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ══ HEADER ══════════════════════════════════════════════════════════ */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <FlaskConical size={20} style={{ color: isDark ? "#818cf8" : "#4f46e5", flexShrink: 0 }} />
              <h1 style={{ fontSize: 22, fontWeight: 800, color: headTxt, margin: 0, letterSpacing: "-0.02em" }}>
                {lbl.title}
              </h1>
              <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.10)", color: isDark ? "#a5b4fc" : "#4f46e5", border: `1px solid ${isDark ? "rgba(99,102,241,0.30)" : "rgba(99,102,241,0.25)"}`, fontWeight: 600 }}>
                Admin
              </span>
            </div>
            <p style={{ fontSize: 13, color: mutedTxt, margin: 0, paddingLeft: 30 }}>{lbl.subtitle}</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flexShrink: 0 }}>
            <Button variant="outline" size="sm" onClick={() => navigate("/admin/device-preview")} style={{ fontSize: 12 }}>
              <Monitor size={13} style={{ marginRight: 5 }} />{lbl.devices}
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} style={{ fontSize: 12 }}>
              <Download size={13} style={{ marginRight: 5 }} />CSV
            </Button>
            <Button variant="outline" size="sm" onClick={exportJson} style={{ fontSize: 12 }}>
              <Download size={13} style={{ marginRight: 5 }} />JSON
            </Button>
            <Button size="sm" onClick={rerun} style={{ fontSize: 12 }}>
              <RefreshCw size={13} style={{ marginRight: 5 }} />{lbl.rerun}
            </Button>
          </div>
        </div>

        {/* ══ STATS + FILTER ═══════════════════════════════════════════════════ */}
        <Card style={{ padding: "10px 16px", border: `1px solid ${border}`, background: isDark ? "#0d1a30" : "#ffffff" }}>
          <div className="adm-stats" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0 }}>

            {/* Stat pills */}
            {([
              { label: "PASS",  value: summary.pass,  color: isDark ? "#4ade80" : "#16a34a" },
              { label: "WARN",  value: summary.warn,  color: isDark ? "#facc15" : "#ca8a04" },
              { label: "FAIL",  value: summary.fail,  color: isDark ? "#f87171" : "#dc2626" },
              { label: "TOTAL", value: summary.total, color: isDark ? "#94a3b8" : "#64748b"  },
            ] as const).map(({ label, value, color }, i) => (
              <div key={label} style={{ display: "flex", alignItems: "baseline", gap: 5, paddingRight: 20, marginRight: i < 3 ? 4 : 0, borderRight: i < 3 ? `1px solid ${border}` : "none", paddingLeft: i > 0 ? 20 : 0 }}>
                <span style={{ fontSize: 11, color: mutedTxt, fontWeight: 500, letterSpacing: "0.04em" }}>{label}</span>
                <span style={{ fontSize: 18, fontWeight: 700, color, lineHeight: 1 }}>{value}</span>
              </div>
            ))}

            {/* Progress bar */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 160, marginLeft: 20 }}>
              <div style={{ flex: 1, height: 3, borderRadius: 99, background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)", overflow: "hidden" }}>
                <div style={{ height: "100%", borderRadius: 99, width: `${passRate}%`, background: passRate === 100 ? "#22c55e" : passRate >= 80 ? "#eab308" : "#ef4444", transition: "width 0.4s ease" }} />
              </div>
              <span style={{ fontSize: 11, fontWeight: 600, color: mutedTxt, flexShrink: 0 }}>{passRate}%</span>
            </div>

            {/* Divider */}
            <div className="adm-divider" style={{ width: 1, height: 24, background: border, margin: "0 16px", flexShrink: 0 }} />

            {/* Country filter */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <span style={{ fontSize: 11, color: mutedTxt, whiteSpace: "nowrap" }}>{lbl.country}:</span>
              <Select value={country} onValueChange={setCountry}>
                <SelectTrigger style={{ height: 28, fontSize: 12, minWidth: 140 }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{lbl.allCountries}</SelectItem>
                  {VALIDATION_SUITES.map((s) => (
                    <SelectItem key={s.countryCode} value={s.countryCode}>
                      {COUNTRY_FLAGS[s.countryCode] ?? ""} {s.countryName} ({s.countryCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Last run */}
            <span style={{ fontSize: 11, color: mutedTxt, marginLeft: 16, whiteSpace: "nowrap", flexShrink: 0 }}>
              {lbl.lastRun} <span style={{ color: bodyTxt }}>{lastRunAt.toLocaleTimeString()}</span>
            </span>

          </div>
        </Card>


        {/* ══ CRITICAL DELTAS ══════════════════════════════════════════════════ */}
        <Card style={{ padding: "14px 18px", border: `1px solid ${border}`, background: isDark ? "#0d1a30" : "#ffffff" }}>
          <p style={{ fontSize: 10, fontWeight: 700, color: mutedTxt, textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 10px" }}>
            {lbl.critDeltas}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 8 }}>
            {criticalDeltas.map((r, i) => {
              const isOk = Math.abs(r.delta) <= r.item.manual.tolerance;
              return (
                <div key={r.item.id} style={{
                  padding: "10px 12px", borderRadius: 8,
                  border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)"}`,
                  background: cardBg,
                  display: "flex", flexDirection: "column", gap: 4,
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <span style={{ fontSize: 11 }}>{COUNTRY_FLAGS[r.item.countryCode] ?? ""}</span>
                    <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, fontWeight: 700, ...statusStyle[r.status] }}>{r.status}</span>
                  </div>
                  <span style={{ fontSize: 11, color: bodyTxt, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                    title={getLocalized(r.item.title, language)}>
                    {i + 1}. {getLocalized(r.item.title, language)}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 800, marginTop: 2, color: isOk ? (isDark ? "#4ade80" : "#16a34a") : (isDark ? "#f87171" : "#dc2626") }}>
                    {formatCurrency(r.delta, r.item.manual.currency)}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* ══ CASES TABLE ══════════════════════════════════════════════════════ */}
        <Card style={{ padding: "14px 18px", border: `1px solid ${border}`, background: isDark ? "#0d1a30" : "#ffffff" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <p style={{ fontSize: 10, fontWeight: 700, color: mutedTxt, textTransform: "uppercase", letterSpacing: "0.07em", margin: 0 }}>
              {lbl.casesTable}
            </p>
            <span style={{ fontSize: 11, color: mutedTxt }}>{rows.length} {uk ? "кейсів" : "cases"}</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${border}`, color: mutedTxt }}>
                  {([
                    { label: "#",            align: "left"  },
                    { label: lbl.caseCol,    align: "left"  },
                    { label: lbl.yearCol,    align: "left"  },
                    { label: lbl.manual,     align: "right" },
                    { label: lbl.system,     align: "right" },
                    { label: "Delta",        align: "right" },
                    { label: "Status",       align: "center"},
                  ] as const).map(({ label, align }, i) => (
                    <th key={i}
                      ref={(el) => { thRefs.current[i] = el; }}
                      style={{ width: colWidths[i] != null ? colWidths[i]! + "px" : undefined, position: "relative", padding: "6px 8px", fontWeight: 600, textAlign: align, userSelect: "none", whiteSpace: "nowrap" }}>
                      <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
                      <div onMouseDown={(e) => onResizeMouseDown(e, i)}
                        style={{ position: "absolute", right: 0, top: 0, height: "100%", width: 5, cursor: "col-resize", zIndex: 1 }} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(tableExpanded ? rows : rows.slice(0, TABLE_ROWS_DEFAULT)).map((r, i) => {
                  const isOk = Math.abs(r.delta) <= r.item.manual.tolerance;
                  const isExp = expandedCards.has(r.item.id);
                  return (
                    <tr key={r.item.id}
                      onClick={() => toggleCard(r.item.id)}
                      style={{
                        borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"}`,
                        background: i % 2 === 0 ? (isDark ? "rgba(255,255,255,0.015)" : "rgba(0,0,0,0.015)") : "transparent",
                        cursor: "pointer",
                        transition: "background 0.12s",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = isDark ? "rgba(99,102,241,0.08)" : "rgba(99,102,241,0.05)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? (isDark ? "rgba(255,255,255,0.015)" : "rgba(0,0,0,0.015)") : "transparent")}
                    >
                      <td style={{ padding: "7px 8px", color: mutedTxt }}>{i + 1}</td>
                      <td style={{ padding: "7px 8px", color: headTxt }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <ChevronRight size={11} style={{ color: mutedTxt, transition: "transform 0.15s", transform: isExp ? "rotate(90deg)" : "none", flexShrink: 0 }} />
                          <span style={{ fontSize: 13 }}>{COUNTRY_FLAGS[r.item.countryCode] ?? ""}</span>
                          <span style={{ fontWeight: 600 }}>{getLocalized(r.item.title, language)}</span>
                        </div>
                      </td>
                      <td style={{ padding: "7px 8px", color: mutedTxt }}>{r.item.taxYear}</td>
                      <td style={{ padding: "7px 8px", textAlign: "right", color: headTxt }}>{formatCurrency(r.item.manual.estimatedTax, r.item.manual.currency)}</td>
                      <td style={{ padding: "7px 8px", textAlign: "right", color: headTxt }}>{formatCurrency(r.siteTax, r.item.manual.currency)}</td>
                      <td style={{ padding: "7px 8px", textAlign: "right", fontWeight: 700, color: isOk ? (isDark ? "#4ade80" : "#16a34a") : (isDark ? "#f87171" : "#dc2626") }}>
                        {formatCurrency(r.delta, r.item.manual.currency)}
                      </td>
                      <td style={{ padding: "7px 8px", textAlign: "center" }}>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 5, ...statusStyle[r.status] }}>
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rows.length > TABLE_ROWS_DEFAULT && (
            <div style={{ textAlign: "center", marginTop: 10 }}>
              <Button variant="ghost" size="sm" onClick={() => setTableExpanded((v) => !v)} style={{ fontSize: 12 }}>
                {tableExpanded ? lbl.showLess : `${lbl.showMore} (${rows.length - TABLE_ROWS_DEFAULT})`}
              </Button>
            </div>
          )}
        </Card>

        {/* ══ DETAILED CASE CARDS ══════════════════════════════════════════════ */}
        <div>
          <p style={{ fontSize: 10, fontWeight: 700, color: mutedTxt, textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 10px" }}>
            {lbl.detailedView}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {rows.map(({ item, siteTax, delta, status, confidence, confidenceReasons, systemVerdict, expectedVerdict, filingMatch, filingReasons }) => {
              const isCardExpanded  = expandedCards.has(item.id);
              const isDetailExpanded = detailCards.has(item.id);
              const isOk = Math.abs(delta) <= item.manual.tolerance;

              return (
                <Card key={item.id} style={{ border: `1px solid ${isCardExpanded ? (isDark ? "rgba(99,102,241,0.30)" : "rgba(99,102,241,0.20)") : border}`, background: isDark ? "#0d1a30" : "#ffffff", overflow: "hidden", transition: "border-color 0.2s" }}>

                  {/* ── Collapsed row ── */}
                  <div className="adm-card-row" style={{ display: "flex", alignItems: "center" }}>
                    <button
                      onClick={() => toggleCard(item.id)}
                      style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, padding: "11px 16px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", minWidth: 0 }}
                    >
                      <ChevronRight size={13} style={{ color: mutedTxt, transition: "transform 0.18s", transform: isCardExpanded ? "rotate(90deg)" : "none", flexShrink: 0 }} />
                      <span style={{ fontSize: 16, lineHeight: 1, flexShrink: 0 }}>{COUNTRY_FLAGS[item.countryCode] ?? ""}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 4, background: cardBg, border: `1px solid ${border}`, color: mutedTxt, flexShrink: 0 }}>
                        {item.countryCode}
                      </span>
                      <span className="adm-card-title" style={{ flex: 1, fontSize: 13, fontWeight: 600, color: headTxt, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {getLocalized(item.title, language)}
                      </span>
                      <span className="adm-card-year" style={{ fontSize: 11, color: mutedTxt, flexShrink: 0 }}>{item.taxYear}</span>
                      <span className="adm-card-delta" style={{ fontSize: 12, fontWeight: 700, flexShrink: 0, color: isOk ? (isDark ? "#4ade80" : "#16a34a") : (isDark ? "#f87171" : "#dc2626") }}>
                        {formatCurrency(delta, item.manual.currency)}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 5, flexShrink: 0, ...statusStyle[status] }}>
                        {status}
                      </span>
                    </button>
                    <div style={{ paddingRight: 12, flexShrink: 0 }}>
                      <button
                        className="adm-card-open"
                        onClick={() => openInQuestionnaire(item)}
                        style={{
                          fontSize: 11, padding: "4px 10px", borderRadius: 6, cursor: "pointer",
                          background: isDark ? "rgba(59,130,246,0.12)" : "rgba(59,130,246,0.08)",
                          border: `1px solid ${isDark ? "rgba(59,130,246,0.28)" : "rgba(59,130,246,0.22)"}`,
                          color: isDark ? "#60a5fa" : "#2563eb", fontWeight: 600,
                        }}
                      >
                        {lbl.openInCalc}
                      </button>
                    </div>
                  </div>

                  {/* ── Expanded body ── */}
                  {isCardExpanded && (
                    <div style={{ borderTop: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}`, padding: "16px 18px", background: isDark ? "rgba(255,255,255,0.015)" : "rgba(0,0,0,0.01)", display: "flex", flexDirection: "column", gap: 12 }}>

                      {/* Short description */}
                      <p style={{ fontSize: 12, color: mutedTxt, margin: 0 }}>
                        {getLocalized(item.shortDescription, language)}
                      </p>

                      {/* Tax amounts */}
                      <div className="adm-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                        <MetricBox isDark={isDark} label={lbl.manual} value={formatCurrency(item.manual.estimatedTax, item.manual.currency)} />
                        <MetricBox isDark={isDark} label={lbl.system} value={formatCurrency(siteTax, item.manual.currency)} />
                        <MetricBox isDark={isDark} label={lbl.delta}
                          value={formatCurrency(delta, item.manual.currency)}
                          valueColor={isOk ? "green" : "red"}
                          note={`${lbl.tolerance} ${formatCurrency(item.manual.tolerance, item.manual.currency)}`}
                        />
                      </div>

                      {/* Filing verdicts */}
                      <div className="adm-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <MetricBox isDark={isDark} label={lbl.expVerdict} value={expectedVerdict || "N/A"} />
                        <MetricBox isDark={isDark} label={lbl.sysVerdict} value={systemVerdict} valueColor={filingMatch ? "green" : "red"} />
                      </div>

                      {/* Why verdict + Confidence */}
                      <div className="adm-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <SectionBox isDark={isDark} title={lbl.whyVerdict}>
                          <ReasonsList reasons={filingReasons} isDark={isDark} />
                        </SectionBox>
                        <SectionBox isDark={isDark} title={lbl.confidence}>
                          <p style={{ fontSize: 14, fontWeight: 800, color: confidenceColor[confidence], margin: "0 0 6px" }}>{confidence}</p>
                          <ReasonsList reasons={confidenceReasons} isDark={isDark} />
                        </SectionBox>
                      </div>

                      {/* Toggle manual details */}
                      <button
                        onClick={() => toggleDetail(item.id)}
                        style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: isDark ? "#818cf8" : "#4f46e5", background: "none", border: "none", cursor: "pointer", padding: 0, width: "fit-content", fontWeight: 600 }}
                      >
                        {isDetailExpanded ? lbl.hideDetails : lbl.showDetails}
                      </button>

                      {/* Manual details */}
                      {isDetailExpanded && (
                        <div style={{
                          padding: "14px 16px", borderRadius: 10,
                          border: `1px solid ${isDark ? "rgba(99,102,241,0.22)" : "rgba(99,102,241,0.18)"}`,
                          background: isDark ? "rgba(99,102,241,0.06)" : "rgba(99,102,241,0.04)",
                          display: "flex", flexDirection: "column", gap: 14,
                        }}>
                          {/* Notes */}
                          <p style={{ fontSize: 12, color: bodyTxt, margin: 0, lineHeight: 1.6 }}>
                            {getLocalized(item.manual.notes, language)}
                          </p>

                          {/* Expected outcome */}
                          {item.expectedOutcome && (
                            <div>
                              <p style={{ fontSize: 11, fontWeight: 700, color: headTxt, margin: "0 0 6px" }}>{lbl.expOutcome}</p>
                              <p style={{ fontSize: 11, color: mutedTxt, margin: "0 0 6px" }}>{item.expectedOutcome.filingVerdict}</p>
                              <ReasonsList reasons={item.expectedOutcome.why} isDark={isDark} />
                            </div>
                          )}

                          {/* Wizard walkthrough */}
                          <div>
                            <p style={{ fontSize: 11, fontWeight: 700, color: headTxt, margin: "0 0 8px" }}>{lbl.wizard}</p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                              {item.wizardWalkthrough.map((step) => (
                                <div key={step.stepId} style={{
                                  padding: "8px 10px", borderRadius: 7,
                                  background: subBg,
                                  border: `1px solid ${isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"}`,
                                }}>
                                  <p style={{ fontSize: 11, fontWeight: 700, color: headTxt, margin: "0 0 3px" }}>{step.stepId}</p>
                                  <p style={{ fontSize: 10, color: mutedTxt, margin: "0 0 1px" }}>{lbl.answer} <span style={{ color: bodyTxt }}>{step.answer}</span></p>
                                  <p style={{ fontSize: 10, color: mutedTxt, margin: 0 }}>{lbl.why} <span style={{ color: bodyTxt }}>{step.reason}</span></p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Official sources */}
                          <div>
                            <p style={{ fontSize: 11, fontWeight: 700, color: headTxt, margin: "0 0 6px" }}>{lbl.sources}</p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                              {item.manual.references.map((ref) => (
                                <a key={ref.url} href={ref.url} target="_blank" rel="noopener noreferrer"
                                  style={{ fontSize: 11, color: isDark ? "#60a5fa" : "#2563eb", textDecoration: "underline", display: "flex", alignItems: "center", gap: 5 }}>
                                  <ExternalLink size={10} />{ref.label}
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
