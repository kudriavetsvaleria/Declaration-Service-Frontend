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

export type UpdateDeclarationRequest = {
  taxYear: number;
  countryCode: string;
};

export function updateDeclaration(id: string, req: UpdateDeclarationRequest) {
  return api<DeclarationDto>(`/api/v1/declarations/${id}`, {
    method: "PUT",
    body: JSON.stringify(req),
  });
}

export function submitDeclaration(id: string) {
  return api<DeclarationDto>(`/api/v1/declarations/${id}/complete`, {
    method: "POST",
  });
}

