import { TaxProfile } from "./types";

export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";

export interface CalculationConfidence {
  level: ConfidenceLevel;
  reasons: string[];
}

function isForeignIncome(profile: TaxProfile): boolean {
  const residenceCountry = (profile.centerOfVitalInterests || "").toUpperCase();
  return profile.incomes.some((i) => {
    const source = (i.sourceCountry || "").toUpperCase();
    if (!source) return false;
    if (!residenceCountry) return source !== "BG";
    return source !== residenceCountry;
  });
}

export function assessCalculationConfidence(profile: TaxProfile): CalculationConfidence {
  const reasons: string[] = [];
  const hasForeign = isForeignIncome(profile);
  const hasMissingProof = profile.incomes.some((i) => !i.hasProofOfTax);
  const complexIncome = profile.incomes.some((i) => ["PROPERTY_SALE", "BUSINESS", "ROYALTY"].includes(i.category));
  const hasManyIncomeLines = profile.incomes.length >= 4;

  if (hasForeign) {
    reasons.push("Foreign-source income may require treaty-specific handling.");
  }

  if (hasMissingProof) {
    reasons.push("Some income lines do not have tax proof documents.");
  }

  if (complexIncome) {
    reasons.push("Complex income categories may require manual legal review.");
  }

  if (hasManyIncomeLines) {
    reasons.push("Multiple income lines increase scenario complexity.");
  }

  let level: ConfidenceLevel = "HIGH";
  if (hasForeign || complexIncome) {
    level = "LOW";
  } else if (hasMissingProof || hasManyIncomeLines) {
    level = "MEDIUM";
  }

  if (reasons.length === 0) {
    reasons.push("Input profile is straightforward and fully documented.");
  }

  return { level, reasons };
}
