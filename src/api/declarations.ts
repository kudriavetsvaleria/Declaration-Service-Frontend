import { api } from "./http";

export type DeclarationDto = {
  id: string;
  taxYear: number;
  countryCode: string;
  status: string;
  createdAtUtc: string;
};

export function createDeclaration() {
  return api<DeclarationDto>("/api/v1/declarations", {
    method: "POST",
    body: JSON.stringify({ taxYear: 2025, countryCode: "PL" }),
  });
}

export function listDeclarations() {
  return api<DeclarationDto[]>("/api/v1/declarations");
}

export function getDeclaration(id: string) {
  return api<DeclarationDto>(`/api/v1/declarations/${id}`);
}
