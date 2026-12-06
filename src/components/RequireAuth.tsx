import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { AppRole } from "@/lib/roleAccess";

export const RequireAuth = ({ children, allowedRoles }: { children: ReactNode; allowedRoles?: readonly AppRole[] }) => {
  const { user, loading, roles, profile } = useAuth();
  const location = useLocation();
  if (loading) return <div className="container py-20 text-center text-muted-foreground">Memuat…</div>;
  if (!user) return <Navigate to="/auth" state={{ from: location }} replace />;
  const hasAllowedRole = !allowedRoles || allowedRoles.some((role) => roles.includes(role));
  if (!hasAllowedRole) return <Navigate to="/" replace />;
  const canSkipProfileGate = roles.some((role) => role === "admin" || role === "staff" || role === "cashier");
  if (!canSkipProfileGate && profile && !profile.gender && location.pathname !== "/onboarding" && location.pathname !== "/profil") {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
};
