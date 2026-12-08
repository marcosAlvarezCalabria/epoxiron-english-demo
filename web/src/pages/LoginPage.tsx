import { useI18n } from "@/i18n/LanguageProvider";
import { LanguageSelector } from "@/i18n/LanguageSelector";
import { SwatchIcon } from "@heroicons/react/24/outline";
import { type FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authService } from "@/services/auth.service";

interface LocationState {
  from?: { pathname?: string; search?: string };
}

const fieldClass = "min-h-11 w-full rounded-lg border border-[var(--epx-surface-raised)] bg-white px-3 py-2 text-base text-[var(--epx-text)]";

export const LoginPage = () => {
  const { t, localizeError } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    const data = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const session = await authService.loginWithDemoAccount(String(data.get("email") ?? ""), String(data.get("password") ?? ""));
      authService.saveSession(session);
      const from = (location.state as LocationState | null)?.from;
      const path = from?.pathname;
      const nextPath = path?.startsWith("/") && !path.startsWith("//") ? path + (from?.search ?? "") : "/";
      navigate(nextPath, { replace: true });
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "The demo could not sign you in. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-[var(--epx-bg)] px-4 py-8">
      <section className="epx-panel w-full max-w-md overflow-hidden">
        <header className="login-brand bg-[var(--epx-rail)] px-5 py-5 text-[var(--epx-rail-ink)] sm:px-7">
          <div className="flex items-center justify-between gap-3">
            <SwatchIcon aria-hidden="true" className="h-7 w-7 text-[var(--epx-accent)]" />
            <LanguageSelector />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Epoxiron Demo English</h1>
          <p className="mt-2 text-sm text-[var(--epx-rail-muted)]">{t("Datos ficticios")}</p>
        </header>
        <form aria-busy={isSubmitting} className="space-y-4 p-5 sm:p-7" method="post" onSubmit={signIn}>
          <p className="text-base leading-6 text-[var(--epx-text-muted)]">{t("Sign in with your private demo account.")}</p>
          <label className="block space-y-2 text-sm font-medium">
            <span>{t("Demo account email")}</span>
            <input autoComplete="username" className={fieldClass} maxLength={254} name="email" required type="email" />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            <span>{t("Password")}</span>
            <input autoComplete="current-password" className={fieldClass} maxLength={128} name="password" required type="password" />
          </label>
          {errorMessage ? <p className="rounded-lg bg-[var(--epx-danger-soft)] p-3 text-sm leading-5 text-[var(--epx-danger)]" role="alert">{localizeError(errorMessage)}</p> : null}
          <button className="epx-button epx-button-primary w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? t("Signing in…") : t("Sign in")}
          </button>
        </form>
      </section>
    </main>
  );
};
