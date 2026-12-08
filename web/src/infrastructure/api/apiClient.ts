import { authService } from "@/services/auth.service";
import { API_URL } from "@/config/api";
import { readPreferredLanguage } from "@/i18n/locale";

export class ApiError extends Error {
  public constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export const apiClient = async <T>(
  path: string,
  init?: RequestInit
): Promise<T> => {
  const token = authService.getToken();
  const bodyIsFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "accept-language": readPreferredLanguage(),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(bodyIsFormData ? {} : { "content-type": "application/json" }),
      ...(init?.headers ?? {})
    }
  }).catch((error: unknown) => {
    if (init?.signal?.aborted) throw error;
    throw new ApiError("Error de conexión", 0);
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({ error: "Error desconocido" }))) as {
      error?: string;
    };

    if (response.status === 401) {
      authService.clearSession();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }

    throw new ApiError(body.error ?? "Error de API", response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
};

export const apiBlob = async (path: string): Promise<Blob> => {
  const token = authService.getToken();
  const response = await fetch(`${API_URL}${path}`, {
    headers: { "accept-language": readPreferredLanguage(), ...(token ? { authorization: `Bearer ${token}` } : {}) }
  }).catch(() => {
    throw new ApiError("Error de conexión", 0);
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({ error: "Error desconocido" }))) as {
      error?: string;
    };
    throw new ApiError(body.error ?? "Error de API", response.status);
  }
  return response.blob();
};
