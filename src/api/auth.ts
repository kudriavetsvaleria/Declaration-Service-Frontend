import { api } from "./http";

export type UserDto = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  emailConfirmed: boolean;
};

export type AuthResponse = {
  token: string;
  refreshToken: string;
  user: UserDto;
};

export type RegisterRequest = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type ChangePasswordRequest = {
  oldPassword: string;
  newPassword: string;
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
  });
}

export function refreshToken(refreshToken: string) {
  return api<AuthResponse>("/api/v1/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  }, { skipRefresh: true });
}

export function logoutApi(currentRefreshToken: string) {
  return api<{ message: string }>("/api/v1/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken: currentRefreshToken }),
  }, { skipRefresh: true });
}

export function getCurrentUser() {
  return api<UserDto>("/api/v1/auth/me");
}

export function confirmEmail(email: string) {
  return api<{ message: string }>("/api/v1/auth/confirm-email", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function changePassword(request: ChangePasswordRequest) {
  return api<{ message: string }>("/api/v1/auth/change-password", {
    method: "POST",
    body: JSON.stringify(request),
  });
}
