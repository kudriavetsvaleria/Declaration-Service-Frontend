const baseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5069") as string;

export interface ApiError {
  error: string;
}

export class ApiException extends Error {
  public status: number;
  public data?: ApiError;

  constructor(
    message: string,
    status: number,
    data?: ApiError
  ) {
    super(message);
    this.name = "ApiException";
    this.status = status;
    this.data = data;
  }
}

function getAuthToken(): string | null {
  return localStorage.getItem("authToken");
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const token = getAuthToken();
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    };

    if (token) {
      (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      let errorMessage = `HTTP ${res.status}`;
      let errorData: ApiError | undefined;

      try {
        const text = await res.text();
        if (text) {
          try {
            errorData = JSON.parse(text) as ApiError;
            errorMessage = errorData.error || errorMessage;
          } catch {
            errorMessage = text || errorMessage;
          }
        }
      } catch {
        // Ignore parsing errors
      }

      throw new ApiException(errorMessage, res.status, errorData);
    }

    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof ApiException) {
      throw error;
    }

    // Более детальная обработка сетевых ошибок
    if (error instanceof TypeError && error.message.includes("fetch")) {
      throw new ApiException(
        `Не вдалося підключитися до сервера. Перевірте, чи запущений бекенд на ${baseUrl}`,
        0
      );
    }

    throw new ApiException(
      error instanceof Error ? error.message : "Network error",
      0
    );
  }
}
