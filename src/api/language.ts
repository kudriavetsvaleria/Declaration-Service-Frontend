import { api } from "./http";

type LanguageDto = { languageCode: string };

export async function getLanguage(): Promise<string | null> {
  try {
    const dto = await api<LanguageDto>("/api/v1/users/me/language");
    return dto?.languageCode ?? null;
  } catch {
    return null;
  }
}

export async function setLanguage(code: string): Promise<void> {
  await api<LanguageDto>("/api/v1/users/me/language", {
    method: "PUT",
    body: JSON.stringify({ languageCode: code }),
  });
}
