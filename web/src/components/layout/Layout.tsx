import { useI18n } from "@/i18n/LanguageProvider";
import { LanguageSelector } from "@/i18n/LanguageSelector";
import {
  ArchiveBoxIcon,
  ArrowRightStartOnRectangleIcon,
  BuildingOffice2Icon,
  DocumentTextIcon,
  FolderOpenIcon,
  HomeIcon,
  SwatchIcon
} from "@heroicons/react/24/outline";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { authService } from "@/services/auth.service";
import { FloatingCalculator } from "@/components/FloatingCalculator";

const areas = [
  { to: "/", label: "Hoy", icon: HomeIcon },
  { to: "/delivery-notes", label: "Albaranes", icon: ArchiveBoxIcon },
  { to: "/customers", label: "Clientes", icon: BuildingOffice2Icon },
  { to: "/invoices", label: "Facturas", icon: DocumentTextIcon },
  { to: "/delivery-notes-library", label: "Biblioteca", icon: FolderOpenIcon }
] as const;

const AreaLinks = () => {
  const { t } = useI18n();
  return (
    <ul className="space-y-0 lg:space-y-1">
      {areas.map(({ to, label, icon: Icon }) => (
        <li className="min-w-0" key={to}>
          <NavLink className="work-nav-link" end={to === "/"} to={to}>
            <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            <span>{t(label)}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
};

const BrandMark = () => (
  <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#96bac9]/35 bg-[#24566a] text-[#fff1cf]">
    <SwatchIcon className="h-5 w-5" />
  </span>
);

export const Layout = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const user = authService.getUser();

  return (
    <div className="work-shell">
      <a className="sr-only z-[100] bg-white p-3 focus:not-sr-only focus:fixed focus:left-3 focus:top-3" href="#work-main">
        {t("Ir al contenido")}
      </a>
      <aside className="work-rail work-nav">
        <div className="flex items-center gap-3 px-2">
          <BrandMark />
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight">Epoxiron</p>
            <p className="mt-1 text-[11px] leading-tight text-[var(--epx-rail-muted)]">Demo English</p>
          </div>
        </div>
        <nav aria-label={t("Navegación principal")}><AreaLinks /></nav>
        <div className="mt-auto border-t border-[#7196a5]/40 px-2 pt-4">
          <p className="text-xs font-medium text-[var(--epx-rail-ink)]">{t("Datos ficticios")}</p>
          {user ? <p className="mt-1 break-words text-xs text-[var(--epx-rail-muted)]">{user.name === "Demo operator" ? t("Demo operator") : user.name}</p> : null}
        </div>
      </aside>
      <div className="work-body">
        <header className="work-topbar">
          <div className="min-w-0">
            <div className="flex items-center gap-2 lg:hidden" data-mobile-brand>
              <span className="hidden min-[360px]:inline-flex"><BrandMark /></span>
              <div>
                <p className="text-sm font-bold leading-tight">Epoxiron</p>
                <p className="text-[11px] leading-tight text-[var(--epx-text-muted)]">{t("Datos ficticios")}</p>
              </div>
            </div>
            <span className="hidden text-sm font-semibold text-[var(--epx-text-muted)] lg:inline">{t("Gestion del taller")}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSelector />
            <FloatingCalculator />
            <button
              aria-label={t("Salir")}
              className="epx-button"
              onClick={() => {
                authService.clearSession();
                navigate("/login", { replace: true });
              }}
              title={t("Salir")}
              type="button"
            >
              <ArrowRightStartOnRectangleIcon aria-hidden="true" className="h-5 w-5" />
              <span className="hidden sm:inline">{t("Salir")}</span>
            </button>
          </div>
        </header>
        <main className="work-main" id="work-main" tabIndex={-1}><Outlet /></main>
      </div>
      <nav aria-label={t("Navegación principal")} className="work-mobile-nav work-nav"><AreaLinks /></nav>
    </div>
  );
};
