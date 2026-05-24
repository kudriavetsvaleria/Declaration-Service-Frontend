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

// ── In-memory access token store ────────────────────────────────────────────
//
// The access token lives only in this module's closure — not in localStorage,
// not in sessionStorage, not in any DOM-accessible storage.
//
// XSS code running in the page can still read this variable (it runs in the
// same JS environment), but it cannot obtain the refresh token, which is in
// an HttpOnly cookie and is therefore invisible to JavaScript.
//
// When the page is refreshed or a new tab is opened, this variable resets to
// null. AuthContext restores the session by calling POST /api/v1/auth/refresh
// on mount, which reads the HttpOnly cookie automatically.
//
let _accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  _accessToken = token;
}

function getAccessToken(): string | null {
  return _accessToken;
}

// Mutex: if a refresh is already in-flight, queue subsequent 401s behind it.
let refreshPromise: Promise<string | null> | null = null;

async function attemptRefresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      // Import lazily to avoid circular dependency.
      // The refresh token is sent automatically via the HttpOnly cookie;
      // no body is required.
      const { refreshToken } = await import("./auth");
      const data = await refreshToken();
      setAccessToken(data.token);
      return data.token;
    } catch {
      setAccessToken(null);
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
    return await doRequest<T>(path, init);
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
      // Required so the browser sends the HttpOnly refresh-token cookie
      // and accepts Set-Cookie responses from the backend.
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

    if (res.status === 204 || res.headers.get('content-length') === '0') {
      return undefined as T;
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
