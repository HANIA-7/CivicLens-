import { describe, expect, it } from "vitest";
import {
  ADMIN_NAV,
  ANALYTICS_LABEL,
  MAIN_NAV,
  allNavFor,
  bottomPrimaryFor,
  drawerItemsFor,
  isNavActive,
} from "./navigation";

describe("one navigation list for every layout", () => {
  it("shows Analytics to both roles in every list", () => {
    expect(MAIN_NAV.find((item) => item.href === "/analytics")?.label).toBe(ANALYTICS_LABEL);
    expect(ANALYTICS_LABEL).toBe("Analytics");
    for (const role of ["citizen", "admin"] as const) {
      const hrefs = [...bottomPrimaryFor(role), ...drawerItemsFor(role)].map((item) => item.href);
      expect(hrefs).toContain("/analytics");
    }
  });

  it("covers every navigation item with the phone bar, the drawer and the Report button", () => {
    for (const role of ["citizen", "admin"] as const) {
      const shown = new Set([
        ...bottomPrimaryFor(role).map((item) => item.href),
        ...drawerItemsFor(role).map((item) => item.href),
        "/report",
      ]);
      for (const item of allNavFor(role)) {
        expect(shown.has(item.href), `${role} cannot reach ${item.href} on a phone`).toBe(true);
      }
    }
  });

  it("never shows admin pages to a citizen", () => {
    expect(allNavFor("citizen").some((item) => item.href.startsWith("/admin"))).toBe(false);
    expect(allNavFor("admin").some((item) => item.href === "/admin/complaints")).toBe(true);
    for (const item of ADMIN_NAV) expect(item.roles).toEqual(["admin"]);
  });

  it("has unique labels and hrefs", () => {
    for (const role of ["citizen", "admin"] as const) {
      const items = allNavFor(role);
      expect(new Set(items.map((item) => item.href)).size).toBe(items.length);
      expect(new Set(items.map((item) => item.label)).size).toBe(items.length);
    }
  });

  it("marks the exact home item active only on its own path", () => {
    const dashboard = MAIN_NAV.find((item) => item.href === "/dashboard");
    const reports = MAIN_NAV.find((item) => item.href === "/complaints");
    expect(dashboard && isNavActive("/dashboard", dashboard)).toBe(true);
    expect(dashboard && isNavActive("/dashboard/extra", dashboard)).toBe(false);
    expect(reports && isNavActive("/complaints/123", reports)).toBe(true);
  });
});
