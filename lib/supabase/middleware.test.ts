import { describe, expect, it } from "vitest";
import { isPublicRoute } from "./middleware";
import { FIELD_KEYS } from "@/types";

describe("Route protection helpers", () => {
  it("allows /login and /signup without authentication", () => {
    expect(isPublicRoute("/login")).toBe(true);
    expect(isPublicRoute("/signup")).toBe(true);
    expect(isPublicRoute("/login/callback")).toBe(true);
  });

  it("protects /dashboard and root routes", () => {
    expect(isPublicRoute("/")).toBe(false);
    expect(isPublicRoute("/dashboard")).toBe(false);
    expect(isPublicRoute("/inspections/123")).toBe(false);
  });
});

describe("Declaration field keys", () => {
  it("defines the 7 required Legal Metrology declarations", () => {
    expect(FIELD_KEYS).toEqual([
      "generic_name",
      "responsible_person",
      "net_quantity",
      "date_marking",
      "mrp",
      "consumer_care",
      "origin",
    ]);
  });
});
