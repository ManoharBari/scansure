import { describe, expect, it } from "vitest";
import { extractDeclarations } from "./extractDeclarations";

function byKey(results: ReturnType<typeof extractDeclarations>, key: string) {
  return results.find((r) => r.field_key === key)!;
}

describe("extractDeclarations", () => {
  it("Sample 1: clean Indian packaged snack label detects all 7 fields", () => {
    const text = `
[FRONT]
Product: Masala Roasted Oats
Net Wt: 500 g

[BACK]
Manufactured by: Sunrise Foods Pvt. Ltd.
Plot 14, MIDC Industrial Area, Pune 411018
Mfg. Date: 12/08/2026
Best Before: 9 months from packing
M.R.P. ₹ 185.00 (Inclusive of all taxes)
Consumer Care: 1800-209-4567 | care@sunrisefoods.in
Country of Origin: India
    `;

    const res = extractDeclarations(text);
    expect(byKey(res, "generic_name").status).toBe("detected");
    expect(byKey(res, "generic_name").value).toContain("Masala Roasted Oats");

    expect(byKey(res, "responsible_person").status).toBe("detected");
    expect(byKey(res, "responsible_person").value).toContain("Sunrise Foods");

    expect(byKey(res, "net_quantity")).toMatchObject({
      status: "detected",
      value: "500 g",
    });

    expect(byKey(res, "date_marking").status).toBe("detected");
    expect(byKey(res, "date_marking").value).toContain("12/08/2026");

    expect(byKey(res, "mrp").status).toBe("detected");
    expect(byKey(res, "mrp").value).toContain("185.00");
    expect(byKey(res, "mrp").value.toLowerCase()).toContain("inclusive of all taxes");

    expect(byKey(res, "consumer_care").status).toBe("detected");
    expect(byKey(res, "consumer_care").value).toContain("care@sunrisefoods.in");

    expect(byKey(res, "origin")).toMatchObject({
      status: "detected",
      value: "India",
    });
  });

  it("Sample 2: imported beverage label with Imported by and Made in", () => {
    const text = `
Name of commodity: Sparkling Apple Juice
Imported by: Global Gourmet Imports LLP
Andheri East, Mumbai 400059
Net Volume: 750 ml
PKD: 05/2026 | Expiry: 05/2027
MRP Rs. 350/- incl. of all taxes
Customer Care: +91 9820012345
Made in Belgium
    `;

    const res = extractDeclarations(text);
    expect(byKey(res, "generic_name")).toMatchObject({
      status: "detected",
      value: "Sparkling Apple Juice",
    });
    expect(byKey(res, "responsible_person").status).toBe("detected");
    expect(byKey(res, "responsible_person").value).toContain("Global Gourmet Imports");
    expect(byKey(res, "net_quantity")).toMatchObject({
      status: "detected",
      value: "750 ml",
    });
    expect(byKey(res, "date_marking").status).toBe("detected");
    expect(byKey(res, "mrp").status).toBe("detected");
    expect(byKey(res, "consumer_care").status).toBe("detected");
    expect(byKey(res, "origin").status).toBe("detected");
    expect(byKey(res, "origin").value).toContain("Belgium");
  });

  it("Sample 3: noisy OCR output with common typos (Nel Wt, N3t Qly, missing keywords)", () => {
    const text = `
[FRONT]
CRUNCHY MILLET BITES
Nel Wt. 250 g

[BACK]
Packed by: Gramin Agro Co-op
Jaipur 302001
Best before 6 months from packing
M.R.P Rs 95
Product of India
    `;

    const res = extractDeclarations(text);
    // Top line without keyword is guessed -> unclear
    expect(byKey(res, "generic_name")).toMatchObject({
      status: "unclear",
      value: "CRUNCHY MILLET BITES",
    });
    expect(byKey(res, "net_quantity")).toMatchObject({
      status: "detected",
      value: "250 g",
    });
    expect(byKey(res, "responsible_person").status).toBe("detected");
    expect(byKey(res, "date_marking").status).toBe("detected");
    expect(byKey(res, "mrp").status).toBe("detected");
    expect(byKey(res, "consumer_care")).toMatchObject({
      status: "not_detected",
      value: "",
    });
    expect(byKey(res, "origin").status).toBe("detected");
  });

  it("Sample 4: standalone values without keywords are marked unclear", () => {
    const text = `
500 ml
₹ 120.00
support@brand.in
    `;

    const res = extractDeclarations(text);
    expect(byKey(res, "net_quantity")).toMatchObject({
      status: "unclear",
      value: "500 ml",
    });
    expect(byKey(res, "mrp")).toMatchObject({
      status: "unclear",
      value: "₹ 120.00",
    });
    expect(byKey(res, "consumer_care")).toMatchObject({
      status: "unclear",
      value: "support@brand.in",
    });
    expect(byKey(res, "origin")).toMatchObject({
      status: "not_detected",
      value: "",
    });
  });

  it("Sample 5: empty or unreadable OCR text never invents values", () => {
    const res = extractDeclarations("   \n   ");
    expect(res).toHaveLength(7);
    for (const item of res) {
      expect(item.status).toBe("not_detected");
      expect(item.value).toBe("");
    }
  });
});
