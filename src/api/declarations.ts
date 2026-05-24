import { api } from "./http";
import type { TaxProfile } from "@/lib/tax/types";
import type { TaxCalculationResult } from "@/lib/tax/calculations";

export type DeclarationDto = {
  id: string;
  userId: string;
  taxYear: number;
  countryCode: string;
  status: string;
  createdAtUtc: string;
  updatedAtUtc?: string;
  submittedAtUtc?: string;
  name?: string;
  profileSnapshot?: string;
  wizardStepId?: string;
  visitedSteps?: string;
};

export type CreateDeclarationRequest = {
  taxYear: number;
  countryCode: string;
  name?: string;
  profileSnapshot?: string;
  wizardStepId?: string;
  visitedSteps?: string;
};

export function createDeclaration(req?: CreateDeclarationRequest) {
  return api<DeclarationDto>("/api/v1/declarations", {
    method: "POST",
    body: JSON.stringify(req || { taxYear: new Date().getFullYear(), countryCode: "PL" }),
  });
}

export function listDeclarations() {
  return api<DeclarationDto[]>("/api/v1/declarations");
}

export function getDeclaration(id: string) {
  return api<DeclarationDto>(`/api/v1/declarations/${id}`);
}

export type UpdateDeclarationRequest = {
  taxYear: number;
  countryCode: string;
  name?: string;
  profileSnapshot?: string;
  wizardStepId?: string;
  visitedSteps?: string;
};

export function updateDeclaration(id: string, req: UpdateDeclarationRequest) {
  return api<DeclarationDto>(`/api/v1/declarations/${id}`, {
    method: "PUT",
    body: JSON.stringify(req),
  });
}

export function deleteDeclaration(id: string): Promise<void> {
  return api<void>(`/api/v1/declarations/${id}`, { method: "DELETE" });
}

export function submitDeclaration(id: string) {
  return api<DeclarationDto>(`/api/v1/declarations/${id}/submit`, {
    method: "POST",
  });
}

/**
 * Calls the backend tax calculation engine.
 * countryCode is inferred from profile.residencePeriods[0] when omitted.
 */
export function calculateTax(
  profile: TaxProfile,
  countryCode?: string
): Promise<TaxCalculationResult> {
  return api<TaxCalculationResult>("/api/v1/tax/calculate", {
    method: "POST",
    body: JSON.stringify({ profile, countryCode }),
  });
}

