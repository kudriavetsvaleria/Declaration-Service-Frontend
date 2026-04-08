import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { User, FileText, Settings, LogOut, RefreshCw } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { createDeclaration, listDeclarations, type DeclarationDto } from "@/api/declarations";
import { useToastContext } from "@/components/ToastProvider";
import { getCountryTaxSystem } from "@/lib/tax/core/country-registry";
import { getValidationCase } from "@/lib/tax/test-registry";

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("uk-UA", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export function ProfilePage() {
  const [activeTab, setActiveTab] = useState<"data" | "declarations" | "settings">("data");
  const [declarations, setDeclarations] = useState<DeclarationDto[]>([]);
  const [loadingDeclarations, setLoadingDeclarations] = useState(false);
  const [openedCaseId, setOpenedCaseId] = useState<string | null>(null);
  const { language, setLanguage } = useLanguage();
  const { user, isAdmin, logout } = useAuth();
  const { showError, showSuccess } = useToastContext();

  const hasSeededCases = useMemo(
    () => declarations.some((d) => !!getValidationCase(d.countryCode, d.taxYear)),
    [declarations]
  );

  async function loadDeclarations() {
    setLoadingDeclarations(true);
    try {
      const items = await listDeclarations();
      setDeclarations(items);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Не вдалося завантажити декларації");
    } finally {
      setLoadingDeclarations(false);
    }
  }

  async function onCreateDeclaration() {
    try {
      const created = await createDeclaration({ taxYear: new Date().getFullYear(), countryCode: "PL" });
      setDeclarations((prev) => [created, ...prev]);
      showSuccess("Нову декларацію створено");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Не вдалося створити декларацію");
    }
  }

  useEffect(() => {
    loadDeclarations();
  }, []);

  return (
    <div className="max-w-[1360px] mx-auto px-4 lg:px-6 py-8 lg:py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Особистий кабінет</h1>
        <p className="text-muted-foreground">Ваш профіль, історія декларацій та налаштування.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8">
        <Card className="lg:col-span-3 h-fit p-4 space-y-2 lg:sticky lg:top-24 rounded-2xl border border-border/70 shadow-sm">
          <Button
            variant={activeTab === "data" ? "secondary" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("data")}
          >
            <User className="w-4 h-4 mr-2" />
            Профіль
          </Button>
          <Button
            variant={activeTab === "declarations" ? "secondary" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("declarations")}
          >
            <FileText className="w-4 h-4 mr-2" />
            Історія декларацій
          </Button>
          <Button
            variant={activeTab === "settings" ? "secondary" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("settings")}
          >
            <Settings className="w-4 h-4 mr-2" />
            Налаштування
          </Button>
        </Card>

        <div className="lg:col-span-9">
          {activeTab === "data" && (
            <Card className="p-8 bg-card border border-border/70 rounded-2xl shadow-sm space-y-4">
              <h2 className="text-xl font-semibold">Дані користувача</h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Ім'я</p>
                  <p className="font-medium">{user?.firstName || "-"}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Прізвище</p>
                  <p className="font-medium">{user?.lastName || "-"}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Email</p>
                  <p className="font-medium">{user?.email || "-"}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Роль</p>
                  <p className="font-medium">{user?.role || "-"}</p>
                </div>
              </div>
            </Card>
          )}

          {activeTab === "declarations" && (
            <Card className="p-8 bg-card border border-border/70 rounded-2xl shadow-sm">
              <div className="flex flex-wrap gap-3 justify-between mb-6">
                <h2 className="text-xl font-semibold flex items-center">
                  <FileText className="w-5 h-5 mr-2 text-primary" />
                  Історія декларацій
                </h2>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={loadDeclarations} disabled={loadingDeclarations}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Оновити
                  </Button>
                  <Button onClick={onCreateDeclaration}>+ Нова декларація (PL)</Button>
                </div>
              </div>

              {loadingDeclarations ? (
                <p className="text-muted-foreground">Завантаження...</p>
              ) : declarations.length === 0 ? (
                <p className="text-muted-foreground">Ще немає декларацій.</p>
              ) : (
                <div className="space-y-4">
                  {declarations.map((decl) => {
                    const testCase = getValidationCase(decl.countryCode, decl.taxYear);
                    const canCompare = isAdmin && !!testCase;
                    const systemResult = testCase ? getCountryTaxSystem(testCase.countryCode).calculateTax(testCase.profile) : null;
                    const systemTax = systemResult ? systemResult.estimatedTaxBGN : 0;
                    const manualTax = testCase?.manual.estimatedTax || 0;
                    const diff = systemTax - manualTax;
                    const isOpened = openedCaseId === decl.id;

                    return (
                      <div key={decl.id} className="p-4 border border-border rounded-xl bg-background/60">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-medium">
                            Декларація {decl.taxYear} ({decl.countryCode})
                          </h3>
                          <span
                            className={`inline-block px-2 py-1 rounded-full text-xs ${
                              decl.status === "Submitted"
                                ? "bg-green-100 text-green-700"
                                : "bg-yellow-100 text-yellow-700"
                            }`}
                          >
                            {decl.status}
                          </span>
                        </div>
                        {testCase && <p className="text-sm mt-2 text-muted-foreground">{testCase.title}</p>}
                        <p className="text-xs mt-1 text-muted-foreground">
                          Створено: {new Date(decl.createdAtUtc).toLocaleString()}
                        </p>

                        {canCompare && (
                          <div className="mt-3">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setOpenedCaseId((prev) => (prev === decl.id ? null : decl.id))}
                            >
                              {isOpened ? "Сховати порівняння" : "Порівняти ручний і системний розрахунок"}
                            </Button>
                          </div>
                        )}

                        {canCompare && isOpened && testCase && (
                          <div className="mt-4 p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
                            <h4 className="font-semibold">{testCase.shortDescription}</h4>

                            <div className="grid md:grid-cols-3 gap-3 text-sm">
                              <div className="p-3 rounded-md bg-background border border-border">
                                <p className="text-muted-foreground">Ручний (еталон)</p>
                                <p className="font-semibold">{formatMoney(manualTax, testCase.manual.currency)}</p>
                              </div>
                              <div className="p-3 rounded-md bg-background border border-border">
                                <p className="text-muted-foreground">Розрахунок сайту</p>
                                <p className="font-semibold">{formatMoney(systemTax, testCase.manual.currency)}</p>
                              </div>
                              <div className="p-3 rounded-md bg-background border border-border">
                                <p className="text-muted-foreground">Різниця</p>
                                <p className={`font-semibold ${Math.abs(diff) <= testCase.manual.tolerance ? "text-green-600" : "text-red-600"}`}>
                                  {formatMoney(diff, testCase.manual.currency)}
                                </p>
                              </div>
                            </div>

                            <div className="text-sm p-3 rounded-md bg-background border border-border">
                              <p className="font-medium mb-1">Пояснення ручного розрахунку</p>
                              <p className="text-muted-foreground">{testCase.manual.notes}</p>
                            </div>

                            {systemResult && (
                              <div className="text-sm p-3 rounded-md bg-background border border-border">
                                <p className="font-medium mb-1">Calculation confidence</p>
                                <p
                                  className={`font-semibold ${
                                    systemResult.calculationConfidence.level === "HIGH"
                                      ? "text-green-700"
                                      : systemResult.calculationConfidence.level === "MEDIUM"
                                        ? "text-yellow-700"
                                        : "text-red-700"
                                  }`}
                                >
                                  {systemResult.calculationConfidence.level}
                                </p>
                                <ul className="mt-2 list-disc list-inside text-muted-foreground space-y-1">
                                  {systemResult.calculationConfidence.reasons.map((reason) => (
                                    <li key={reason}>{reason}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="text-sm p-3 rounded-md bg-background border border-border">
                              <p className="font-medium mb-2">Офіційні джерела</p>
                              <div className="space-y-1">
                                {testCase.manual.references.map((ref) => (
                                  <p key={ref.url}>
                                    <a className="text-primary underline" href={ref.url} target="_blank" rel="noreferrer">
                                      {ref.label}
                                    </a>
                                  </p>
                                ))}
                              </div>
                            </div>

                            <div className="text-xs text-muted-foreground">
                              Вхідні дані кейсу зафіксовані в тестовому профілі (дохід, режим, пільги, відрахування) і
                              автоматично подаються в той самий калькулятор, що й у wizard.
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {isAdmin && hasSeededCases && (
                <div className="mt-6 p-4 rounded-lg border border-primary/20 bg-primary/5 text-sm">
                  В акаунті доступні 10 підготовлених кейсів для тестування польської логіки.
                </div>
              )}
            </Card>
          )}

          {activeTab === "settings" && (
            <Card className="p-8 bg-card border border-border/70 rounded-2xl shadow-sm">
              <h2 className="text-xl font-semibold mb-6 flex items-center">
                <Settings className="w-5 h-5 mr-2 text-primary" />
                Налаштування
              </h2>

              <div className="space-y-6">
                <div className="space-y-2">
                  <Label>Мова інтерфейсу</Label>
                  <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="uk">Українська</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="de">Deutsch</SelectItem>
                      <SelectItem value="nl">Nederlands</SelectItem>
                      <SelectItem value="pl">Polski</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-4 border-t border-border">
                  <Button variant="outline" className="text-destructive border-destructive/30" onClick={logout}>
                    <LogOut className="w-4 h-4 mr-2" />
                    Вийти з акаунта
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
