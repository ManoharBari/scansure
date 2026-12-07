import { describe, expect, it } from "vitest";
import { evaluateScreeningRules, summarizeScreeningResults } from "./rules";

function findRule(
  results: ReturnType<typeof evaluateScreeningRules>,
  id: string
) {
  return results.find((r) => r.rule_id === id)!;
}

describe("evaluateScreeningRules", () => {
  const completeReviewed = {
    generic_name: "Masala Roasted Oats",
    responsible_person: "Sunrise Foods Pvt. Ltd., MIDC Pune 411018",
    net_quantity: "500 g",
    date_marking: "Mfg: 08/2026 | Best Before: 9 months from packing",
    mrp: "₹ 185.00 (Inclusive of all taxes)",
    consumer_care: "1800-209-4567 | care@sunrisefoods.in",
    origin: "",
  };

  it("marks domestic package origin as manual_review when empty and other 6 compliant", () => {
    const res = evaluateScreeningRules(completeReviewed, {
      isImported: false,
      exemptionNotes: null,
    });

    expect(findRule(res, "RULE_GENERIC_NAME").result).toBe("compliant");
    expect(findRule(res, "RULE_RESPONSIBLE_PERSON").result).toBe("compliant");
    expect(findRule(res, "RULE_NET_QUANTITY").result).toBe("compliant");
    expect(findRule(res, "RULE_DATE_MARKING").result).toBe("compliant");
    expect(findRule(res, "RULE_MRP").result).toBe("compliant");
    expect(findRule(res, "RULE_CONSUMER_CARE").result).toBe("compliant");
    expect(findRule(res, "RULE_ORIGIN").result).toBe("manual_review");
  });

  it("requires origin for imported packages", () => {
    const missingOrigin = evaluateScreeningRules(completeReviewed, {
      isImported: true,
      exemptionNotes: null,
    });
    expect(findRule(missingOrigin, "RULE_ORIGIN").result).toBe("missing");

    const withOrigin = evaluateScreeningRules(
      { ...completeReviewed, origin: "Belgium" },
      { isImported: true, exemptionNotes: null }
    );
    expect(findRule(withOrigin, "RULE_ORIGIN").result).toBe("compliant");
  });

  it("flags MRP as unclear when 'inclusive of all taxes' is absent", () => {
    const res = evaluateScreeningRules(
      { ...completeReviewed, mrp: "Rs. 185.00" },
      { isImported: false, exemptionNotes: null }
    );
    expect(findRule(res, "RULE_MRP").result).toBe("unclear");
  });

  it("turns missing fields into manual_review when exemptionNotes are recorded", () => {
    const res = evaluateScreeningRules(
      { ...completeReviewed, net_quantity: "" },
      { isImported: false, exemptionNotes: "Small pack under 10g exemption" }
    );
    expect(findRule(res, "RULE_NET_QUANTITY").result).toBe("manual_review");
  });
});

describe("summarizeScreeningResults", () => {
  it("counts statuses and generates preliminary summary text", () => {
    const summary = summarizeScreeningResults([
      { result: "compliant" },
      { result: "compliant" },
      { result: "missing" },
      { result: "unclear" },
      { result: "manual_review" },
    ]);

    expect(summary.counts).toEqual({
      compliant: 2,
      missing: 1,
      unclear: 1,
      manual_review: 1,
    });
    expect(summary.overallText).toContain("1 declaration(s) missing");
  });
});
