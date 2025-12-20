export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export function validateCountryCode(code: string): string | null {
  const trimmed = code.trim().toUpperCase();
  if (trimmed.length !== 2) {
    return "Код країни має містити рівно 2 літери (наприклад: PL, DE, FR)";
  }
  if (!/^[A-Z]{2}$/.test(trimmed)) {
    return "Код країни має містити тільки латинські літери";
  }
  return null;
}

export function validateTaxYear(year: number): string | null {
  if (isNaN(year) || year < 2000 || year > 2100) {
    return "Рік має бути в діапазоні 2000–2100";
  }
  return null;
}

export function validateDeclarationForm(
  countryCode: string,
  taxYear: number
): ValidationResult {
  const errors: Record<string, string> = {};

  const countryError = validateCountryCode(countryCode);
  if (countryError) {
    errors.countryCode = countryError;
  }

  const yearError = validateTaxYear(taxYear);
  if (yearError) {
    errors.taxYear = yearError;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

