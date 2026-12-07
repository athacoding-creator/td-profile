import { describe, expect, it } from "vitest";
import { canAccessAdminPath, getAdminEntryPath, MANAGED_ROLES } from "./roleAccess";

describe("admin role access", () => {
  it("offers only Admin, Staff, Cashier, and User as assignable roles", () => {
    expect(MANAGED_ROLES).toEqual(["admin", "staff", "cashier", "user"]);
  });

  it("allows Staff to open exactly the four permitted admin tools", () => {
    expect(canAccessAdminPath(["staff"], "/admin/scan")).toBe(true);
    expect(canAccessAdminPath(["staff"], "/admin/reset-password")).toBe(true);
    expect(canAccessAdminPath(["staff"], "/admin/pembayaran")).toBe(true);
    expect(canAccessAdminPath(["staff"], "/admin/penukaran")).toBe(true);
  });

  it("blocks Staff from other admin pages and nested paths", () => {
    expect(canAccessAdminPath(["staff"], "/admin/dashboard")).toBe(false);
    expect(canAccessAdminPath(["staff"], "/admin/akun")).toBe(false);
    expect(canAccessAdminPath(["staff"], "/admin/merchandise")).toBe(false);
    expect(canAccessAdminPath(["staff"], "/admin/pembayaran/settings")).toBe(false);
  });

  it("keeps full admin access while User and Cashier stay outside the admin area", () => {
    expect(canAccessAdminPath(["admin"], "/admin/pengaturan")).toBe(true);
    expect(canAccessAdminPath(["user"], "/admin/scan")).toBe(false);
    expect(canAccessAdminPath(["cashier"], "/admin/merchandise")).toBe(false);
  });

  it("allows Cashier to access all Shop management pages only", () => {
    expect(canAccessAdminPath(["cashier"], "/admin/shop")).toBe(true);
    expect(canAccessAdminPath(["cashier"], "/admin/shop/products")).toBe(true);
    expect(canAccessAdminPath(["cashier"], "/admin/shop/settings")).toBe(true);
    expect(canAccessAdminPath(["cashier"], "/admin/shop/products/edit")).toBe(false);
    expect(canAccessAdminPath(["cashier"], "/admin/akun")).toBe(false);
  });

  it("sends Staff to Scan and Admin to the dashboard", () => {
    expect(getAdminEntryPath(["staff"])).toBe("/admin/scan");
    expect(getAdminEntryPath(["admin"])).toBe("/admin/dashboard");
    expect(getAdminEntryPath(["cashier"])).toBe("/admin/shop");
  });
});
