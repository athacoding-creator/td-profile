import { Home, Calendar, ShoppingBag, Ticket, User } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useT } from "@/i18n";

const items = [
  { to: "/", icon: Home, label: "Beranda" },
  { to: "/event", icon: Calendar, label: "Event" },
  { to: "/shop", icon: ShoppingBag, label: "Shop" },
  { to: "/riwayat", icon: Ticket, label: "Riwayat" },
  { to: "/profil", icon: User, label: "Profil" },
];

export const BottomNav = () => {
  const { t } = useT();
  return (
  <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full max-w-[480px] border-t border-border/60 bg-card/95 md:backdrop-blur-md">
    <div className="grid grid-cols-5">
      {items.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            `relative flex flex-col items-center gap-1 py-3 text-xs transition ${
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span className="absolute top-0 h-0.5 w-10 rounded-b-full bg-accent" />
              )}
              {to === "/shop" ? (
                <span className={`-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-card bg-sky-100 shadow-lg shadow-sky-500/25 transition-transform ${isActive ? "scale-110 bg-sky-200 ring-2 ring-sky-400 ring-offset-2 ring-offset-card" : "hover:scale-105"}`}>
                  <img src="/ruang-rasa-logo.png" alt="Ruang Rasa" className="h-11 w-11 rounded-xl object-contain" />
                </span>
              ) : <Icon className="h-5 w-5" />}
              <span className={to === "/shop" ? "mt-1 font-semibold" : undefined}>{t(label)}</span>
            </>
          )}
        </NavLink>
      ))}
    </div>
  </nav>
);
};
