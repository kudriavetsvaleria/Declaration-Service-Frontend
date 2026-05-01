import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentUser,
  login as loginApi,
  register as registerApi,
  logoutApi,
  googleAuth as googleAuthApi,
  updateProfile as updateProfileApi,
  type UserDto,
  type LoginRequest,
  type RegisterRequest,
} from "../api/auth";
import { useToastContext } from "../components/ToastProvider";

interface AuthContextType {
  user: UserDto | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (request: LoginRequest) => Promise<void>;
  register: (request: RegisterRequest) => Promise<void>;
  googleLogin: (idToken: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateProfile: (req: import("../api/auth").UpdateProfileRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function storeTokens(token: string, refreshToken: string) {
  localStorage.setItem("authToken", token);
  localStorage.setItem("refreshToken", refreshToken);
}

function clearTokens() {
  localStorage.removeItem("authToken");
  localStorage.removeItem("refreshToken");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { showError, showSuccess } = useToastContext();

  const hasToken = !!localStorage.getItem("authToken");

  useEffect(() => {
    if (hasToken) {
      loadUser();
    } else {
      setLoading(false);
    }
  }, [hasToken]);

  async function loadUser() {
    try {
      const userData = await getCurrentUser();
      setUser(userData);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(request: LoginRequest) {
    try {
      const response = await loginApi(request);
      storeTokens(response.token, response.refreshToken);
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
      storeTokens(response.token, response.refreshToken);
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
      storeTokens(response.token, response.refreshToken);
      setUser(response.user);
      showSuccess("Вхід через Google виконано");
      navigate("/profile");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Помилка Google авторизації");
      throw error;
    }
  }

  function logout() {
    const rt = localStorage.getItem("refreshToken");
    clearTokens();
    setUser(null);
    navigate("/login");
    showSuccess("Вихід виконано");

    if (rt) {
      logoutApi(rt).catch(() => {/* best-effort server-side revocation */});
    }
  }

  async function refreshUser() {
    if (localStorage.getItem("authToken")) {
      await loadUser();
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
