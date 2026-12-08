import { clearDeliveryNoteDraft } from "@/services/deliveryNoteDraftStorage";
import { API_URL } from "@/config/api";
const tokenStorageKey = "epoxiron_demo_token";
const userStorageKey = "epoxiron_demo_user";

interface LoginResponse {
  token: string;
  email: string;
  name: string;
}

interface AuthenticatedUser {
  email: string;
  name: string;
}

export const authService = {
  async loginWithDemoAccount(email: string, password: string): Promise<LoginResponse> {
    const response = await fetch(`${API_URL}/api/auth/login/demo`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({ email, password }),
      cache: "no-store"
    }).catch(() => {
      throw new Error("Cannot reach the local demo. Check that the API is running and try again.");
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error("Email or password is incorrect.");
      if (response.status === 429) throw new Error("Too many sign-in attempts. Wait a minute and try again.");
      if (response.status === 400) throw new Error("Enter a valid email address and password.");
      if (response.status === 403 || response.status === 404) throw new Error("Private sign-in is unavailable. Check the local demo setup.");
      throw new Error("The demo could not sign you in. Try again.");
    }

    return (await response.json()) as LoginResponse;
  },

  getToken(): string | null {
    return sessionStorage.getItem(tokenStorageKey);
  },

  getUser(): AuthenticatedUser | null {
    const rawUser = sessionStorage.getItem(userStorageKey);
    if (!rawUser) {
      return null;
    }

    try {
      return JSON.parse(rawUser) as AuthenticatedUser;
    } catch {
      sessionStorage.removeItem(userStorageKey);
      return null;
    }
  },

  saveSession(session: LoginResponse) {
    sessionStorage.setItem(tokenStorageKey, session.token);
    sessionStorage.setItem(
      userStorageKey,
      JSON.stringify({
        email: session.email,
        name: session.name
      })
    );
  },

  clearSession() {
    const user = this.getUser();
    if (user) {
      clearDeliveryNoteDraft(user.email);
    }
    sessionStorage.removeItem(tokenStorageKey);
    sessionStorage.removeItem(userStorageKey);
  },

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number };
      if (typeof payload.exp === "number" && payload.exp * 1000 > Date.now()) return true;
    } catch {
      // The API verifies signatures. This check only clears expired or malformed browser state.
    }
    this.clearSession();
    return false;
  }
};
