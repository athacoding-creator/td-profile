import { describe, expect, it } from "vitest";
import { canAccessAdminPath, getAdminEntryPath } from "./roleAccess";

describe("admin role access", () => {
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

  it("sends Staff to Scan and Admin to the dashboard", () => {
    expect(getAdminEntryPath(["staff"])).toBe("/admin/scan");
    expect(getAdminEntryPath(["admin"])).toBe("/admin/dashboard");
    expect(getAdminEntryPath(["cashier"])).toBe("/");
  });
});