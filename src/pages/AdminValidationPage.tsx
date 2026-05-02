import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getCountryTaxSystem } from "@/lib/tax/core/country-registry";
import { ALL_VALIDATION_CASES, VALIDATION_SUITES } from "@/lib/tax/test-registry";
import { deriveFacts } from "@/lib/tax/facts";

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

function toCsv(rows: ValidationRow[]): string {
  const header = ["country", "taxYear", "caseId", "title", "manual", "system", "delta", "tolerance", "status", "confidence", "confidenceReasons", "systemVerdict", "expectedVerdict", "filingMatch"];
  const data = rows.map((r) => [
    r.item.countryCode,
    r.item.taxYear.toString(),
    r.item.id,
    r.item.title,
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

export function AdminValidationPage() {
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
        title: r.item.title,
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
    const csv = toCsv(rows);
    downloadFile(csv, `validation-report-${country}-${Date.now()}.csv`, "text/csv;charset=utf-8");
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Адмін-валидація податкових кейсів</h1>
        <p className="text-muted-foreground mt-1">
          Порівняння ручного еталонного розрахунку з результатом системи для різних країн.
        </p>
      </div>

      <Card className="p-4 border border-border">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground">Країна:</span>
          <Select value={country} onValueChange={setCountry}>
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Усі країни</SelectItem>
              {VALIDATION_SUITES.map((s) => (
                <SelectItem key={s.countryCode} value={s.countryCode}>
                  {s.countryName} ({s.countryCode})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">Кейсів: {rows.length}</span>
          <span className="text-sm text-muted-foreground">
            PASS: {summary.pass} | WARN: {summary.warn} | FAIL: {summary.fail}
          </span>
          <span className="text-sm text-muted-foreground">Останній прогін: {lastRunAt.toLocaleString()}</span>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Button variant="outline" onClick={rerun}>
            Re-run
          </Button>
          <Button variant="outline" onClick={exportCsv}>
            Export CSV
          </Button>
          <Button variant="outline" onClick={exportJson}>
            Export JSON
          </Button>
        </div>
      </Card>

      <Card className="p-4 border border-border">
        <h2 className="font-semibold mb-3">Критичні дельти (top 5)</h2>
        <div className="space-y-2 text-sm">
          {criticalDeltas.map((r) => (
            <div key={r.item.id} className="flex flex-wrap justify-between gap-2 p-2 rounded bg-muted/40">
              <span>
                [{r.item.countryCode}] {r.item.title}
              </span>
              <span className={Math.abs(r.delta) <= r.item.manual.tolerance ? "text-green-700" : "text-red-700"}>
                {formatCurrency(r.delta, r.item.manual.currency)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        {rows.map(({ item, siteTax, delta, status, confidence, confidenceReasons, systemVerdict, expectedVerdict, filingMatch, filingReasons }) => (
          <Card key={item.id} className="p-4 border border-border">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  [{item.countryCode}] {item.title} ({item.taxYear})
                </h3>
                <p className="text-sm text-muted-foreground">{item.shortDescription}</p>
              </div>
              <span
                className={`px-2 py-1 rounded text-xs font-semibold ${
                  status === "PASS" ? "bg-green-100 text-green-700" : status === "WARN" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-700"
                }`}
              >
                {status}
              </span>
            </div>

            <div className="grid md:grid-cols-3 gap-3 mt-4 text-sm">
              <div className="p-3 border rounded bg-muted/40">
                <p className="text-muted-foreground">Ручний еталон</p>
                <p className="font-semibold">{formatCurrency(item.manual.estimatedTax, item.manual.currency)}</p>
              </div>
              <div className="p-3 border rounded bg-muted/40">
                <p className="text-muted-foreground">Результат сайту</p>
                <p className="font-semibold">{formatCurrency(siteTax, item.manual.currency)}</p>
              </div>
              <div className="p-3 border rounded bg-muted/40">
                <p className="text-muted-foreground">Delta</p>
                <p className={`font-semibold ${Math.abs(delta) <= item.manual.tolerance ? "text-green-600" : "text-red-600"}`}>
                  {formatCurrency(delta, item.manual.currency)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Допуск: {formatCurrency(item.manual.tolerance, item.manual.currency)}</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3 mt-3 text-sm">
              <div className="p-3 border rounded bg-muted/40">
                <p className="text-muted-foreground">Expected filing verdict</p>
                <p className="font-semibold">{expectedVerdict || "N/A"}</p>
              </div>
              <div className="p-3 border rounded bg-muted/40">
                <p className="text-muted-foreground">Service filing verdict</p>
                <p className={`font-semibold ${filingMatch ? "text-green-700" : "text-red-700"}`}>{systemVerdict}</p>
              </div>
            </div>

            <div className="mt-3 p-3 border rounded bg-muted/40 text-sm">
              <p className="text-muted-foreground">Why service produced this filing verdict</p>
              <ul className="mt-1 list-disc list-inside text-muted-foreground space-y-1">
                {filingReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>

            <div className="mt-3 p-3 border rounded bg-muted/40 text-sm">
              <p className="text-muted-foreground">Calculation confidence</p>
              <p
                className={`font-semibold ${
                  confidence === "HIGH" ? "text-green-700" : confidence === "MEDIUM" ? "text-yellow-700" : "text-red-700"
                }`}
              >
                {confidence}
              </p>
              <ul className="mt-1 list-disc list-inside text-muted-foreground space-y-1">
                {confidenceReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>

            <div className="mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setExpandedId((prev) => (prev === item.id ? null : item.id))}
              >
                {expandedId === item.id ? "Сховати деталі" : "Показати деталі ручного розрахунку"}
              </Button>
            </div>

            {expandedId === item.id && (
              <div className="mt-3 p-3 border rounded bg-primary/5 text-sm space-y-3">
                <p>{item.manual.notes}</p>
                {item.expectedOutcome && (
                  <div>
                    <p className="font-medium">Expected filing outcome (manual/legal interpretation)</p>
                    <p className="mt-1">{item.expectedOutcome.filingVerdict}</p>
                    <ul className="mt-1 list-disc list-inside text-muted-foreground space-y-1">
                      {item.expectedOutcome.why.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="font-medium">Wizard walkthrough (answers by step)</p>
                  <div className="space-y-2 mt-1">
                    {item.wizardWalkthrough.map((step) => (
                      <div key={step.stepId} className="p-2 rounded bg-background border border-border/50">
                        <p className="font-medium">{step.stepId}</p>
                        <p className="text-muted-foreground">Answer: {step.answer}</p>
                        <p className="text-muted-foreground">Why: {step.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-medium">Офіційні джерела:</p>
                  <div className="space-y-1 mt-1">
                    {item.manual.references.map((ref) => (
                      <a key={ref.url} href={ref.url} target="_blank" rel="noopener noreferrer" className="block text-primary underline">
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
  );
}

