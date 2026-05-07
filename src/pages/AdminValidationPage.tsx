import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getCountryTaxSystem } from "@/lib/tax/core/country-registry";
import { ALL_VALIDATION_CASES, VALIDATION_SUITES, type LocalizedString } from "@/lib/tax/test-registry";
import { deriveFacts } from "@/lib/tax/facts";
import { useLanguage } from "@/i18n/LanguageContext";

function getLocalized(s: LocalizedString | string, lang: string): string {
  if (typeof s === "string") return s;
  return (s as LocalizedString)[lang as keyof LocalizedString] ?? (s as LocalizedString).en;
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat("uk-UA", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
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
  const header = ["country", "taxYear", "caseId", "title", "manual", "system", "delta", "tolerance", "status", "confidence", "confidenceReasons", "systemVerdict", "expectedVerdict", "filingMatch"];
  const data = rows.map((r) => [
    r.item.countryCode,
    r.item.taxYear.toString(),
    r.item.id,
    getLocalized(r.item.title, lang),
    r.item.manual.estimatedTax.toFixed(2),
    r.siteTax.toFixed(2),
    r.delta.toFixed(2),
    r.item.manual.tolerance.toFixed(2),
    r.status,
    r.confidence,
    r.confidenceReasons.join(" | "),
    r.systemVerdict,
    r.expectedVerdict || "",
    r.filingMatch ? "YES" : "NO",
  ]);

  const escaped = [header, ...data].map((line) =>
    line
      .map((cell) => {
        const v = cell.replaceAll('"', '""');
        return `"${v}"`;
      })
      .join(",")
  );
  return escaped.join("\n");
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

const statusBadgeClass: Record<"PASS" | "WARN" | "FAIL", string> = {
  PASS: "bg-green-500/15 text-green-400 border border-green-500/25",
  WARN: "bg-yellow-500/15 text-yellow-400 border border-yellow-500/25",
  FAIL: "bg-red-500/15 text-red-400 border border-red-500/25",
};

const confidenceColorClass: Record<"HIGH" | "MEDIUM" | "LOW", string> = {
  HIGH: "text-green-400",
  MEDIUM: "text-yellow-400",
  LOW: "text-red-400",
};

export function AdminValidationPage() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [country, setCountry] = useState<string>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [runNonce, setRunNonce] = useState(0);
  const [lastRunAt, setLastRunAt] = useState<Date>(new Date());

  const rows = useMemo<ValidationRow[]>(() => {
    const source = country === "ALL" ? ALL_VALIDATION_CASES : ALL_VALIDATION_CASES.filter((c) => c.countryCode === country);
    return source.map((item) => {
      const taxSystem = getCountryTaxSystem(item.countryCode);
      const system = taxSystem.calculateTax(item.profile);
      const facts = deriveFacts(item.profile);
      const residence = taxSystem.determineResidence(item.profile, facts);
      const obligations = taxSystem.determineObligations(item.profile, facts, residence);
      const siteTax = system.estimatedTaxBGN;
      const delta = siteTax - item.manual.estimatedTax;
      const absDelta = Math.abs(delta);
      let status: ValidationRow["status"] =
        absDelta <= item.manual.tolerance ? "PASS" : absDelta <= item.manual.tolerance * 2 ? "WARN" : "FAIL";

      const expectedVerdict = item.expectedOutcome?.filingVerdict;
      const filingMatch = !expectedVerdict || expectedVerdict === obligations.verdict;
      if (!filingMatch) {
        status = "FAIL";
      }

      return {
        item,
        siteTax,
        delta,
        status,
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
    () =>
      [...rows]
        .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
        .slice(0, 5),
    [rows]
  );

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
        id: r.item.id,
        countryCode: r.item.countryCode,
        taxYear: r.item.taxYear,
        title: getLocalized(r.item.title, language),
        manual: r.item.manual.estimatedTax,
        system: Number(r.siteTax.toFixed(2)),
        delta: Number(r.delta.toFixed(2)),
        tolerance: r.item.manual.tolerance,
        status: r.status,
        confidence: r.confidence,
        confidenceReasons: r.confidenceReasons,
        systemVerdict: r.systemVerdict,
        expectedVerdict: r.expectedVerdict,
        filingMatch: r.filingMatch,
        filingReasons: r.filingReasons,
      })),
    };
    downloadFile(JSON.stringify(payload, null, 2), `validation-report-${country}-${Date.now()}.json`, "application/json");
  }

  function exportCsv(): void {
    const csv = toCsv(rows, language);
    downloadFile(csv, `validation-report-${country}-${Date.now()}.csv`, "text/csv;charset=utf-8");
  }

  function openInQuestionnaire(item: (typeof ALL_VALIDATION_CASES)[number]): void {
    navigate("/calculate", {
      state: {
        prefilledProfile: item.profile,
        testCaseId: item.id,
        testCaseTitle: item.title,
      },
    });
  }

  const lbl = {
    title: language === "uk" ? "Адмін-валідація податкових кейсів" : "Admin Tax Case Validation",
    subtitle: language === "uk"
      ? "Порівняння ручного еталонного розрахунку з результатом системи для різних країн."
      : "Comparing manual benchmark calculations with system results for different countries.",
    country: language === "uk" ? "Країна:" : "Country:",
    allCountries: language === "uk" ? "Усі країни" : "All countries",
    cases: language === "uk" ? "Кейсів:" : "Cases:",
    lastRun: language === "uk" ? "Останній прогін:" : "Last run:",
    rerun: language === "uk" ? "Перезапустити" : "Re-run",
    criticalDeltas: language === "uk" ? "Критичні дельти (top 5)" : "Critical deltas (top 5)",
    manualBenchmark: language === "uk" ? "Ручний еталон" : "Manual benchmark",
    siteResult: language === "uk" ? "Результат сайту" : "Site result",
    delta: "Delta",
    tolerance: language === "uk" ? "Допуск:" : "Tolerance:",
    expectedVerdict: language === "uk" ? "Очікуваний вердикт подачі" : "Expected filing verdict",
    serviceVerdict: language === "uk" ? "Вердикт сервісу" : "Service filing verdict",
    whyVerdict: language === "uk" ? "Чому сервіс прийняв такий вердикт" : "Why service produced this filing verdict",
    confidence: language === "uk" ? "Впевненість розрахунку" : "Calculation confidence",
    showDetails: language === "uk" ? "Показати деталі ручного розрахунку" : "Show manual calculation details",
    hideDetails: language === "uk" ? "Сховати деталі" : "Hide details",
    openInCalc: language === "uk" ? "Відкрити в розрахунку" : "Open in calculator",
    expectedOutcomeTitle: language === "uk" ? "Очікуваний результат подачі (ручна/юридична інтерпретація)" : "Expected filing outcome (manual/legal interpretation)",
    wizardTitle: language === "uk" ? "Проходження wizard (відповіді за кроками)" : "Wizard walkthrough (answers by step)",
    answer: language === "uk" ? "Відповідь:" : "Answer:",
    why: language === "uk" ? "Чому:" : "Why:",
    officialSources: language === "uk" ? "Офіційні джерела:" : "Official sources:",
  };

  return (
    <div className="dark" style={{ background: '#06101f', minHeight: '100vh' }}>
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{lbl.title}</h1>
        <p className="text-muted-foreground mt-1">{lbl.subtitle}</p>
      </div>

      <Card className="p-4 border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground">{lbl.country}</span>
          <Select value={country} onValueChange={setCountry}>
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{lbl.allCountries}</SelectItem>
              {VALIDATION_SUITES.map((s) => (
                <SelectItem key={s.countryCode} value={s.countryCode}>
                  {s.countryName} ({s.countryCode})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">{lbl.cases} {rows.length}</span>
          <span className="text-sm">
            <span className="text-green-400 font-medium">PASS: {summary.pass}</span>
            <span className="text-muted-foreground"> | </span>
            <span className="text-yellow-400 font-medium">WARN: {summary.warn}</span>
            <span className="text-muted-foreground"> | </span>
            <span className="text-red-400 font-medium">FAIL: {summary.fail}</span>
          </span>
          <span className="text-sm text-muted-foreground">{lbl.lastRun} {lastRunAt.toLocaleString()}</span>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Button variant="outline" onClick={rerun}>{lbl.rerun}</Button>
          <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
          <Button variant="outline" onClick={exportJson}>Export JSON</Button>
        </div>
      </Card>

      <Card className="p-4 border border-border bg-card">
        <h2 className="font-semibold mb-3 text-foreground">{lbl.criticalDeltas}</h2>
        <div className="space-y-2 text-sm">
          {criticalDeltas.map((r) => (
            <div key={r.item.id} className="flex flex-wrap justify-between gap-2 p-2 rounded bg-muted/30 border border-border/50">
              <span className="text-foreground">
                [{r.item.countryCode}] {getLocalized(r.item.title, language)}
              </span>
              <span className={Math.abs(r.delta) <= r.item.manual.tolerance ? "text-green-400 font-medium" : "text-red-400 font-medium"}>
                {formatCurrency(r.delta, r.item.manual.currency)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        {rows.map(({ item, siteTax, delta, status, confidence, confidenceReasons, systemVerdict, expectedVerdict, filingMatch, filingReasons }) => (
          <Card key={item.id} className="p-4 border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-foreground">
                  [{item.countryCode}] {getLocalized(item.title, language)} ({item.taxYear})
                </h3>
                <p className="text-sm text-muted-foreground">{getLocalized(item.shortDescription, language)}</p>
              </div>
              <span className={`px-2 py-1 rounded text-xs font-semibold ${statusBadgeClass[status]}`}>
                {status}
              </span>
            </div>

            <div className="grid md:grid-cols-3 gap-3 mt-4 text-sm">
              <div className="p-3 border border-border/60 rounded bg-muted/20">
                <p className="text-muted-foreground">{lbl.manualBenchmark}</p>
                <p className="font-semibold text-foreground">{formatCurrency(item.manual.estimatedTax, item.manual.currency)}</p>
              </div>
              <div className="p-3 border border-border/60 rounded bg-muted/20">
                <p className="text-muted-foreground">{lbl.siteResult}</p>
                <p className="font-semibold text-foreground">{formatCurrency(siteTax, item.manual.currency)}</p>
              </div>
              <div className="p-3 border border-border/60 rounded bg-muted/20">
                <p className="text-muted-foreground">{lbl.delta}</p>
                <p className={`font-semibold ${Math.abs(delta) <= item.manual.tolerance ? "text-green-400" : "text-red-400"}`}>
                  {formatCurrency(delta, item.manual.currency)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">{lbl.tolerance} {formatCurrency(item.manual.tolerance, item.manual.currency)}</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3 mt-3 text-sm">
              <div className="p-3 border border-border/60 rounded bg-muted/20">
                <p className="text-muted-foreground">{lbl.expectedVerdict}</p>
                <p className="font-semibold text-foreground">{expectedVerdict || "N/A"}</p>
              </div>
              <div className="p-3 border border-border/60 rounded bg-muted/20">
                <p className="text-muted-foreground">{lbl.serviceVerdict}</p>
                <p className={`font-semibold ${filingMatch ? "text-green-400" : "text-red-400"}`}>{systemVerdict}</p>
              </div>
            </div>

            <div className="mt-3 p-3 border border-border/60 rounded bg-muted/20 text-sm">
              <p className="text-muted-foreground">{lbl.whyVerdict}</p>
              <ul className="mt-1 list-disc list-inside text-foreground/80 space-y-1">
                {filingReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>

            <div className="mt-3 p-3 border border-border/60 rounded bg-muted/20 text-sm">
              <p className="text-muted-foreground">{lbl.confidence}</p>
              <p className={`font-semibold ${confidenceColorClass[confidence]}`}>{confidence}</p>
              <ul className="mt-1 list-disc list-inside text-foreground/80 space-y-1">
                {confidenceReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setExpandedId((prev) => (prev === item.id ? null : item.id))}
              >
                {expandedId === item.id ? lbl.hideDetails : lbl.showDetails}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openInQuestionnaire(item)}
              >
                {lbl.openInCalc} →
              </Button>
            </div>

            {expandedId === item.id && (
              <div className="mt-3 p-3 border border-border/60 rounded bg-primary/5 text-sm space-y-3">
                <p className="text-foreground/90">{getLocalized(item.manual.notes, language)}</p>
                {item.expectedOutcome && (
                  <div>
                    <p className="font-medium text-foreground">{lbl.expectedOutcomeTitle}</p>
                    <p className="mt-1 text-foreground/90">{item.expectedOutcome.filingVerdict}</p>
                    <ul className="mt-1 list-disc list-inside text-foreground/70 space-y-1">
                      {item.expectedOutcome.why.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="font-medium text-foreground">{lbl.wizardTitle}</p>
                  <div className="space-y-2 mt-1">
                    {item.wizardWalkthrough.map((step) => (
                      <div key={step.stepId} className="p-2 rounded bg-background/60 border border-border/50">
                        <p className="font-medium text-foreground/90">{step.stepId}</p>
                        <p className="text-muted-foreground">{lbl.answer} {step.answer}</p>
                        <p className="text-muted-foreground">{lbl.why} {step.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-medium text-foreground">{lbl.officialSources}</p>
                  <div className="space-y-1 mt-1">
                    {item.manual.references.map((ref) => (
                      <a key={ref.url} href={ref.url} target="_blank" rel="noopener noreferrer" className="block text-primary underline hover:text-primary/80">
                        {ref.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
    </div>
  );
}
