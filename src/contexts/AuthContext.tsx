import { createContext, useContext, useEffect, useState, useRef, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  login as loginApi,
  register as registerApi,
  logoutApi,
  googleAuth as googleAuthApi,
  updateProfile as updateProfileApi,
  refreshToken as refreshTokenApi,
  type UserDto,
  type LoginRequest,
  type RegisterRequest,
} from "../api/auth";
import { setAccessToken } from "../api/http";
import { useToastContext } from "../components/ToastProvider";

interface AuthContextType {
  user: UserDto | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (request: LoginRequest) => Promise<void>;
  register: (request: RegisterRequest) => Promise<void>;
  googleLogin: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (req: import("../api/auth").UpdateProfileRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { showError, showSuccess } = useToastContext();

  // Prevent the initial session restore from running more than once per mount.
  const didRestore = useRef(false);

  useEffect(() => {
    if (didRestore.current) return;
    didRestore.current = true;
    restoreSession();
  }, []);

  // On every page load / tab open: silently call /refresh.
  // The HttpOnly cookie is sent automatically by the browser.
  // If valid → we get a fresh access token + user; otherwise the user
  // stays logged out without any error shown.
  async function restoreSession() {
    try {
      const data = await refreshTokenApi();
      setAccessToken(data.token);
      setUser(data.user);
    } catch {
      // No valid session cookie - this is the normal unauthenticated state.
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(request: LoginRequest) {
    try {
      const response = await loginApi(request);
      setAccessToken(response.token);
      setUser(response.user);
      showSuccess("Вхід виконано успішно");
      navigate("/profile");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Помилка входу");
      throw error;
    }
  }

  async function register(request: RegisterRequest) {
    try {
      const response = await registerApi(request);
      setAccessToken(response.token);
      setUser(response.user);
      showSuccess("Реєстрацію виконано успішно");
      navigate("/profile");
    } catch (error: unknown) {
      let errorMessage = "Помилка реєстрації";

      if (error instanceof Error) {
        errorMessage = error.message;

        if (
          error.message.includes("Network error") ||
          error.message.includes("Failed to fetch") ||
          error.message.includes("Не вдалося підключитися")
        ) {
          const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:5069";
          errorMessage = `Не вдалося підключитися до сервера. Перевірте, чи запущений бекенд на ${apiBase}`;
        } else if (error.message.includes("500")) {
          errorMessage = "Помилка сервера. Можливо, база даних не налаштована.";
        }
      }

      showError(errorMessage);
      throw error;
    }
  }

  async function googleLogin(accessToken: string) {
    try {
      const response = await googleAuthApi(accessToken);
      setAccessToken(response.token);
      setUser(response.user);
      showSuccess("Вхід через Google виконано");
      navigate("/profile");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Помилка Google авторизації");
      throw error;
    }
  }

  async function logout() {
    // Call the server first so it can revoke the refresh-token cookie.
    // Then clear the in-memory access token regardless of whether the call succeeded.
    try {
      await logoutApi();
    } catch {
      // best-effort - we always clear local state
    } finally {
      setAccessToken(null);
      setUser(null);
      navigate("/login");
      showSuccess("Вихід виконано");
    }
  }

  async function refreshUser() {
    try {
      const data = await refreshTokenApi();
      setAccessToken(data.token);
      setUser(data.user);
    } catch {
      setAccessToken(null);
      setUser(null);
    }
  }

  async function updateProfile(req: import("../api/auth").UpdateProfileRequest) {
    const updated = await updateProfileApi(req);
    setUser(updated);
  }

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === "Admin",
    login,
    register,
    googleLogin,
    logout,
    refreshUser,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
