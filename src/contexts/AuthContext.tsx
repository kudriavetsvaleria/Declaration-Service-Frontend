import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser, login as loginApi, register as registerApi, type UserDto, type LoginRequest, type RegisterRequest } from "../api/auth";
import { useToastContext } from "../components/ToastProvider";

interface AuthContextType {
  user: UserDto | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (request: LoginRequest) => Promise<void>;
  register: (request: RegisterRequest) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { showError, showSuccess } = useToastContext();

  const token = localStorage.getItem("authToken");

  useEffect(() => {
    if (token) {
      loadUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  async function loadUser() {
    try {
      const userData = await getCurrentUser();
      setUser(userData);
    } catch (error) {
      console.error("Failed to load user:", error);
      localStorage.removeItem("authToken");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(request: LoginRequest) {
    try {
      const response = await loginApi(request);
      localStorage.setItem("authToken", response.token);
      setUser(response.user);
      showSuccess("Вхід виконано успішно");
      navigate("/dashboard");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Помилка входу");
      throw error;
    }
  }

  async function register(request: RegisterRequest) {
    try {
      const response = await registerApi(request);
      localStorage.setItem("authToken", response.token);
      setUser(response.user);
      showSuccess("Реєстрацію виконано успішно");
      navigate("/dashboard");
    } catch (error: any) {
      let errorMessage = "Помилка реєстрації";
      
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // Более понятные сообщения об ошибках
        if (error.message.includes("Network error") || error.message.includes("Failed to fetch") || error.message.includes("Не вдалося підключитися")) {
          const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5069";
          errorMessage = `Не вдалося підключитися до сервера. Перевірте, чи запущений бекенд на ${baseUrl}`;
        } else if (error.message.includes("400") || error.message.includes("Користувач з таким email вже існує")) {
          errorMessage = "Користувач з таким email вже існує";
        } else if (error.message.includes("500")) {
          errorMessage = "Помилка сервера. Можливо, база даних не налаштована. Перевірте консоль бекенда.";
        }
      }
      
      console.error("Registration error:", error);
      showError(errorMessage);
      throw error;
    }
  }

  function logout() {
    localStorage.removeItem("authToken");
    setUser(null);
    navigate("/login");
    showSuccess("Вихід виконано");
  }

  async function refreshUser() {
    if (token) {
      await loadUser();
    }
  }

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === "Admin",
    login,
    register,
    logout,
    refreshUser,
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

