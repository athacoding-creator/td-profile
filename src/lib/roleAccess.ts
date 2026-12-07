export type AppRole = "admin" | "staff" | "cashier" | "user" | "moderator";
export type ManagedRole = Exclude<AppRole, "moderator">;

export const MANAGED_ROLES: ManagedRole[] = ["admin", "staff", "cashier", "user"];

export const ROLE_LABELS: Record<ManagedRole, string> = {
  admin: "Admin",
  staff: "Staff",
  cashier: "Cashier",
  user: "User",
};

export const STAFF_ADMIN_PATHS = [
  "/admin/scan",
  "/admin/reset-password",
  "/admin/pembayaran",
  "/admin/penukaran",
] as const;

export const CASHIER_ADMIN_PATHS = [
  "/admin",
  "/admin/shop",
  "/admin/shop/products",
  "/admin/shop/settings",
] as const;

export function canAccessAdminPath(roles: readonly string[], pathname: string): boolean {
  if (roles.includes("admin")) return true;
  if (roles.includes("cashier")) return CASHIER_ADMIN_PATHS.includes(pathname as (typeof CASHIER_ADMIN_PATHS)[number]);
  return roles.includes("staff") && STAFF_ADMIN_PATHS.some((path) => pathname === path);
}

export function getAdminEntryPath(roles: readonly string[]): string {
  if (roles.includes("admin")) return "/admin/dashboard";
  if (roles.includes("cashier")) return "/admin/shop";
  if (roles.includes("staff")) return "/admin/scan";
  return "/";
}

export function roleLabel(role: string | null | undefined): string {
  if (role === "moderator") return "Moderator lama";
  if (role && role in ROLE_LABELS) return ROLE_LABELS[role as ManagedRole];
  return "User";
}
