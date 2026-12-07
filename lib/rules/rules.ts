// NOTE: These screening rules are simplified and must be verified by the
// officer against the current Legal Metrology Act, 2009, the Legal Metrology
// (Packaged Commodities) Rules, 2011, and any applicable amendments.

import type { FieldKey, RuleResultStatus } from "@/types";

export interface RuleContext {
  isImported: boolean;
  exemptionNotes: string | null;
}

export interface RuleCheckOutput {
  result: RuleResultStatus;
  message: string;
}

export interface ScreeningRule {
  id: string;
  title: string;
  field_key: FieldKey;
  reference: string;
  appliesTo: (context: RuleContext) => boolean;
  check: (value: string, context: RuleContext) => RuleCheckOutput;
}

export interface EvaluatedRuleResult {
  rule_id: string;
  rule_title: string;
  field_key: FieldKey;
  reference: string;
  result: RuleResultStatus;
  message: string;
}

function withExemptionFallback(
  missingMessage: string,
  context: RuleContext
): RuleCheckOutput {
  if (context.exemptionNotes && context.exemptionNotes.trim().length > 0) {
    return {
      result: "manual_review",
      message: `${missingMessage} Exemption note recorded ("${context.exemptionNotes.trim()}") — verify applicability.`,
    };
  }
  return { result: "missing", message: missingMessage };
}

export const SCREENING_RULES: ScreeningRule[] = [
  {
    id: "RULE_GENERIC_NAME",
    title: "Generic / common name of commodity declared",
    field_key: "generic_name",
    reference: "Rule 6(1)(b)",
    appliesTo: () => true,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!trimmed) {
        return withExemptionFallback(
          "Common or generic name of the commodity is missing.",
          context
        );
      }
      if (trimmed.length < 3) {
        return {
          result: "unclear",
          message: `Generic name ("${trimmed}") appears too short or incomplete.`,
        };
      }
      return {
        result: "compliant",
        message: "Common/generic name is declared.",
      };
    },
  },
  {
    id: "RULE_RESPONSIBLE_PERSON",
    title: "Name and address of manufacturer / packer / importer declared",
    field_key: "responsible_person",
    reference: "Rule 6(1)(a)",
    appliesTo: () => true,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!trimmed) {
        return withExemptionFallback(
          "Manufacturer, packer, or importer name and address are missing.",
          context
        );
      }
      if (trimmed.length < 10 || !/\s/.test(trimmed)) {
        return {
          result: "unclear",
          message:
            "Responsible person entry may be missing a complete postal address.",
        };
      }
      return {
        result: "compliant",
        message: "Manufacturer/packer/importer details are declared.",
      };
    },
  },
  {
    id: "RULE_NET_QUANTITY",
    title: "Net quantity declared with a valid standard unit (g, kg, ml, l, number)",
    field_key: "net_quantity",
    reference: "Rule 6(1)(c)",
    appliesTo: () => true,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!trimmed) {
        return withExemptionFallback(
          "Net quantity declaration is missing.",
          context
        );
      }
      const validUnitRe =
        /\b\d+(?:[.,]\d+)?\s*(?:g|gm|gms|grams?|kg|kgs|ml|l|ltr|litres?|liters?|n|nos|pcs|pieces|units?)\b/i;
      if (!validUnitRe.test(trimmed)) {
        return {
          result: "unclear",
          message: `Net quantity ("${trimmed}") does not clearly show a standard unit (g, kg, ml, l, or number).`,
        };
      }
      return {
        result: "compliant",
        message: "Net quantity with standard unit is declared.",
      };
    },
  },
  {
    id: "RULE_DATE_MARKING",
    title: "Month/year of manufacture or packing and best-before/expiry declared",
    field_key: "date_marking",
    reference: "Rule 6(1)(d)",
    appliesTo: () => true,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!trimmed) {
        return withExemptionFallback(
          "Date of manufacture/packing or best-before/expiry is missing.",
          context
        );
      }
      const dateLikeRe =
        /(?:\d{1,2}[\/\-\.]\d{2,4}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s\-\/,]*\d{2,4}|\b\d+\s*(?:months?|days?|years?)\b)/i;
      if (!dateLikeRe.test(trimmed)) {
        return {
          result: "unclear",
          message: `Date marking ("${trimmed}") does not match a recognizable month/year or duration format.`,
        };
      }
      return {
        result: "compliant",
        message: "Date marking declaration is present.",
      };
    },
  },
  {
    id: "RULE_MRP",
    title: 'MRP declared with "inclusive of all taxes"',
    field_key: "mrp",
    reference: "Rule 6(1)(e)",
    appliesTo: () => true,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!trimmed) {
        return withExemptionFallback("MRP declaration is missing.", context);
      }
      const hasAmount = /\d+(?:[.,]\d{1,2})?/.test(trimmed);
      const hasTaxPhrase = /\bincl(?:usive)?\.?\s*of\s*all\s*tax(?:es)?\b/i.test(
        trimmed
      );
      if (!hasAmount) {
        return {
          result: "unclear",
          message: `MRP ("${trimmed}") does not contain a readable price amount.`,
        };
      }
      if (!hasTaxPhrase) {
        return {
          result: "unclear",
          message:
            'MRP amount is present, but "inclusive of all taxes" wording was not confirmed.',
        };
      }
      return {
        result: "compliant",
        message: 'MRP with "inclusive of all taxes" is declared.',
      };
    },
  },
  {
    id: "RULE_CONSUMER_CARE",
    title: "Consumer care details declared (phone, email, or address)",
    field_key: "consumer_care",
    reference: "Rule 6(2)",
    appliesTo: () => true,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!trimmed) {
        return withExemptionFallback(
          "Consumer care contact details are missing.",
          context
        );
      }
      const hasContact =
        /@/.test(trimmed) ||
        /\d{6,}/.test(trimmed.replace(/[\s\-]/g, "")) ||
        trimmed.length >= 15;
      if (!hasContact) {
        return {
          result: "unclear",
          message:
            "Consumer care entry does not clearly show a phone number, email, or contact address.",
        };
      }
      return {
        result: "compliant",
        message: "Consumer care details are declared.",
      };
    },
  },
  {
    id: "RULE_ORIGIN",
    title: "Country of origin declared (mandatory for imported goods)",
    field_key: "origin",
    reference: "Rule 6(10)",
    appliesTo: (context) => context.isImported,
    check: (value, context) => {
      const trimmed = value.trim();
      if (!context.isImported) {
        return trimmed
          ? {
              result: "compliant",
              message: `Origin declared ("${trimmed}"). Package is marked domestic.`,
            }
          : {
              result: "manual_review",
              message:
                "Not marked as imported. Confirm whether country of origin is required for this commodity.",
            };
      }

      if (!trimmed) {
        return withExemptionFallback(
          "Country of origin is missing for an imported product.",
          context
        );
      }
      return {
        result: "compliant",
        message: `Country of origin declared ("${trimmed}").`,
      };
    },
  },
];

/**
 * Evaluates all configured rules against the officer's reviewed declaration values.
 * Uses reviewed values only.
 */
export function evaluateScreeningRules(
  reviewedValues: Partial<Record<FieldKey, string | null>>,
  context: RuleContext
): EvaluatedRuleResult[] {
  return SCREENING_RULES.map((rule) => {
    const rawValue = reviewedValues[rule.field_key] ?? "";
    const applies = rule.appliesTo(context);
    const outcome = rule.check(rawValue, context);

    // If a rule does not strictly apply and produced 'missing', soften to manual_review.
    const finalResult: RuleResultStatus =
      !applies && outcome.result === "missing" ? "manual_review" : outcome.result;

    return {
      rule_id: rule.id,
      rule_title: `${rule.title} (${rule.reference})`,
      field_key: rule.field_key,
      reference: rule.reference,
      result: finalResult,
      message: outcome.message,
    };
  });
}

export interface ScreeningSummary {
  counts: Record<RuleResultStatus, number>;
  overallText: string;
}

/**
 * Computes rule-result counts and an overall preliminary summary string.
 */
export function summarizeScreeningResults(
  results: Array<{ result: RuleResultStatus }>
): ScreeningSummary {
  const counts: Record<RuleResultStatus, number> = {
    compliant: 0,
    missing: 0,
    unclear: 0,
    manual_review: 0,
  };

  for (const r of results) {
    counts[r.result] = (counts[r.result] ?? 0) + 1;
  }

  let overallText = "All screened rules appear compliant based on reviewed declarations.";
  if (counts.missing > 0) {
    overallText = `${counts.missing} declaration(s) missing and ${counts.unclear} unclear. Further officer verification recommended.`;
  } else if (counts.unclear > 0 || counts.manual_review > 0) {
    overallText = `No missing declarations, but ${counts.unclear + counts.manual_review} item(s) require officer review.`;
  }

  return { counts, overallText };
}
