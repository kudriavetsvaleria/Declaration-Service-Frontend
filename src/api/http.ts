const baseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5069") as string;

export interface ApiError {
  error: string;
}

export class ApiException extends Error {
  public status: number;
  public data?: ApiError;

  constructor(message: string, status: number, data?: ApiError) {
    super(message);
    this.name = "ApiException";
    this.status = status;
    this.data = data;
  }
}

export interface ApiOptions {
  /** Skip the 401 → refresh → retry logic (used by refresh/logout endpoints themselves) */
  skipRefresh?: boolean;
}

function getAccessToken(): string | null {
  return localStorage.getItem("authToken");
}

function getRefreshToken(): string | null {
  return localStorage.getItem("refreshToken");
}

function storeTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem("authToken", accessToken);
  localStorage.setItem("refreshToken", refreshToken);
}

function clearTokens() {
  localStorage.removeItem("authToken");
  localStorage.removeItem("refreshToken");
}

// Mutex: if a refresh is already in-flight, queue subsequent 401s behind it
let refreshPromise: Promise<string | null> | null = null;

async function attemptRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const rt = getRefreshToken();
    if (!rt) return null;

    try {
      // Import lazily to avoid circular dependency
      const { refreshToken } = await import("./auth");
      const data = await refreshToken(rt);
      storeTokens(data.token, data.refreshToken);
      return data.token;
    } catch {
      clearTokens();
      // Redirect to login on any error
      window.location.href = "/login";
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function api<T>(
  path: string,
  init?: RequestInit,
  options?: ApiOptions
): Promise<T> {
  try {
    const result = await doRequest<T>(path, init);
    return result;
  } catch (error) {
    if (
      error instanceof ApiException &&
      error.status === 401 &&
      !options?.skipRefresh
    ) {
      const newToken = await attemptRefresh();
      if (newToken) {
        return doRequest<T>(path, init);
      }
    }
    throw error;
  }
}

async function doRequest<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const token = getAccessToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(init?.headers as Record<string, string> ?? {}),
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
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
        // ignore
      }

      throw new ApiException(errorMessage, res.status, errorData);
    }

    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof ApiException) throw error;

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
