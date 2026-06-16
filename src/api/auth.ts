import { api } from "./http";

export type UserDto = {
  id: string;
  username: string;
  email: string | null;
  firstName: string;
  lastName: string;
  role: string;
  hasGoogleAuth: boolean;
  lastLoginAtUtc: string | null; // ISO 8601
};

// RefreshToken is no longer part of the response body - it lives in
// an HttpOnly cookie set by the server on login/register/refresh.
export type AuthResponse = {
  token: string;
  user: UserDto;
};

export type RegisterRequest = {
  username: string;
  password: string;
};

export type LoginRequest = {
  username: string;
  password: string;
};

export type ChangePasswordRequest = {
  oldPassword: string;
  newPassword: string;
};

export type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
};

export function register(request: RegisterRequest) {
  return api<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function login(request: LoginRequest) {
  return api<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(request),
  }, { skipRefresh: true });
}

export function googleAuth(accessToken: string) {
  return api<AuthResponse>("/api/v1/auth/google", {
    method: "POST",
    body: JSON.stringify({ accessToken }),
  }, { skipRefresh: true });
}

// No body - the HttpOnly refresh-token cookie is sent automatically
// by the browser (credentials: "include" is set in http.ts).
export function refreshToken() {
  return api<AuthResponse>("/api/v1/auth/refresh", {
    method: "POST",
  }, { skipRefresh: true });
}

// No body - the refresh-token cookie is read server-side and then cleared.
export function logoutApi() {
  return api<{ message: string }>("/api/v1/auth/logout", {
    method: "POST",
  }, { skipRefresh: true });
}

export function getCurrentUser() {
  return api<UserDto>("/api/v1/auth/me");
}

export function changePassword(request: ChangePasswordRequest) {
  return api<{ message: string }>("/api/v1/auth/change-password", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function updateProfile(req: UpdateProfileRequest) {
  return api<UserDto>("/api/v1/auth/profile", {
    method: "PUT",
    body: JSON.stringify(req),
  });
}
