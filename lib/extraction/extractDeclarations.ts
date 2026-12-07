import type { ExtractionStatus, FieldKey } from "@/types";

export interface ExtractedFieldResult {
  field_key: FieldKey;
  value: string;
  status: ExtractionStatus;
  confidence: number;
}

const SIDE_HEADER_RE = /^\[(FRONT|BACK|OTHER)\]$/i;

const OTHER_SECTION_BOUNDARY_RE =
  /^(?:net\s*(?:wt|weight|qty|quantity|content|volume)|m\.?r\.?p\.?|max\.?\s*retail|mfg|mfd|pkd|packed\s+on|best\s+before|use\s+by|exp(?:iry)?|consumer\s+care|customer\s+care|country\s+of\s+origin|made\s+in|product\s+of|ingredients?|nutritional?\s+info)/i;

function normalizeLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0 && !SIDE_HEADER_RE.test(line));
}

function extractGenericName(lines: string[]): ExtractedFieldResult {
  const keywordRe =
    /^(?:name\s+of\s+(?:the\s+)?commodity|commodity\s*name|generic\s+name|product\s+name|product(?=\s*[:\-–]))\s*[:\-–]?\s*(.*)$/i;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(keywordRe);
    if (match) {
      let val = match[1].trim();
      if (!val && i + 1 < lines.length && !OTHER_SECTION_BOUNDARY_RE.test(lines[i + 1])) {
        val = lines[i + 1].trim();
      }
      if (val.length >= 2) {
        return {
          field_key: "generic_name",
          value: val,
          status: "detected",
          confidence: 88,
        };
      }
      return {
        field_key: "generic_name",
        value: "",
        status: "unclear",
        confidence: 45,
      };
    }
  }

  // Fallback: guess from top prominent line that isn't another declaration or short noise.
  const topCandidate = lines
    .slice(0, 6)
    .find(
      (line) =>
        line.length >= 3 &&
        line.length <= 80 &&
        /[a-zA-Z]{3,}/.test(line) &&
        !OTHER_SECTION_BOUNDARY_RE.test(line)
    );

  if (topCandidate) {
    return {
      field_key: "generic_name",
      value: topCandidate,
      status: "unclear",
      confidence: 55,
    };
  }

  return {
    field_key: "generic_name",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

function extractResponsiblePerson(lines: string[]): ExtractedFieldResult {
  const keywordRe =
    /(?:manufactured|mfg\.?|packed|marketed|imported|distributed)\s*(?:&|and)?\s*(?:packed|marketed)?\s*by\s*[:\-–]?\s*(.*)/i;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(keywordRe);
    if (!match) continue;

    const collected: string[] = [];
    const inlineRest = match[1]?.trim();
    if (inlineRest) collected.push(inlineRest);

    for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
      if (OTHER_SECTION_BOUNDARY_RE.test(lines[j])) break;
      collected.push(lines[j]);
    }

    const joined = collected.join(", ").trim();
    if (joined.length >= 5) {
      return {
        field_key: "responsible_person",
        value: joined,
        status: "detected",
        confidence: 85,
      };
    }

    return {
      field_key: "responsible_person",
      value: joined,
      status: "unclear",
      confidence: 40,
    };
  }

  return {
    field_key: "responsible_person",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

function extractNetQuantity(rawText: string): ExtractedFieldResult {
  // Tolerate common OCR typos like Nel, N3t, Qly, Wl, Volurne
  const keywordRe =
    /\b(?:n[e3][tl]\s*(?:wt|weight|qty|qly|quantity|content|vol(?:ume)?)\.?)\s*[:\-–]?\s*([^\n\r]{0,35})/i;
  const qtyValueRe =
    /(\d+(?:[.,]\d+)?\s*(?:kg|kgs|g|gm|gms|grams?|ml|l|ltr|litres?|liters?|n|nos|pcs|pieces|units?)\b)/i;

  const kwMatch = rawText.match(keywordRe);
  if (kwMatch) {
    const snippet = kwMatch[1] ?? "";
    const valMatch = snippet.match(qtyValueRe);
    if (valMatch) {
      return {
        field_key: "net_quantity",
        value: valMatch[1].replace(/\s+/g, " ").trim(),
        status: "detected",
        confidence: 92,
      };
    }
    return {
      field_key: "net_quantity",
      value: snippet.trim(),
      status: "unclear",
      confidence: 45,
    };
  }

  // Value found without keyword -> unclear
  const standaloneMatch = rawText.match(
    /\b(\d+(?:[.,]\d+)?\s*(?:kg|kgs|gm|gms|grams|ml|ltr|litres|liters)\b)/i
  );
  if (standaloneMatch) {
    return {
      field_key: "net_quantity",
      value: standaloneMatch[1].replace(/\s+/g, " ").trim(),
      status: "unclear",
      confidence: 55,
    };
  }

  return {
    field_key: "net_quantity",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

function extractDateMarking(lines: string[], rawText: string): ExtractedFieldResult {
  const keywordRe =
    /\b(?:mfg\.?|mfd\.?|pkd\.?|packed\s+on|date\s+of\s+(?:mfg|manufacture|packing)|best\s+before|use\s+by|exp(?:iry)?(?:\s+date)?)\b\s*[:\-–]?\s*([^\n\r]*)/i;
  const datePatternRe =
    /(?:\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b|\b\d{1,2}[\/\-\.]\d{2,4}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s\-\/,]*\d{2,4}\b|\b\d+\s*(?:months?|days?|years?)\s*(?:from|before)\s*(?:packing|pkg|mfg|manufacture|date)\b)/i;

  const matchedSnippets: string[] = [];
  let hasKeyword = false;
  let hasCleanDate = false;

  for (const line of lines) {
    const kw = line.match(keywordRe);
    if (kw) {
      hasKeyword = true;
      const dateInLine = line.match(datePatternRe);
      if (dateInLine) {
        hasCleanDate = true;
      }
      matchedSnippets.push(line.trim());
    }
  }

  if (hasKeyword) {
    const combined = matchedSnippets.slice(0, 2).join(" | ");
    return {
      field_key: "date_marking",
      value: combined,
      status: hasCleanDate ? "detected" : "unclear",
      confidence: hasCleanDate ? 88 : 48,
    };
  }

  const standaloneDate = rawText.match(datePatternRe);
  if (standaloneDate) {
    return {
      field_key: "date_marking",
      value: standaloneDate[0].trim(),
      status: "unclear",
      confidence: 50,
    };
  }

  return {
    field_key: "date_marking",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

function extractMrp(rawText: string): ExtractedFieldResult {
  const mrpKeywordRe =
    /\b(?:m\.?\s*r\.?\s*p\.?|max(?:imum)?\.?\s*retail\s*price)\b\s*[:\-–]?\s*([^\n\r]{0,60})/i;
  const amountRe = /(?:₹|rs\.?|inr)?\s*(\d+(?:[.,]\d{1,2})?)\s*(?:\/\-)?/i;
  const currencyAmountRe = /(?:₹|rs\.?|inr)\s*(\d+(?:[.,]\d{1,2})?)/i;
  const inclTaxRe = /\bincl(?:usive)?\.?\s*of\s*all\s*tax(?:es)?\b/i;

  const hasTaxText = inclTaxRe.test(rawText);
  const kwMatch = rawText.match(mrpKeywordRe);

  if (kwMatch) {
    const snippet = kwMatch[1] ?? "";
    const amtMatch = snippet.match(amountRe);
    if (amtMatch) {
      const amountText = amtMatch[0].trim();
      const value = hasTaxText
        ? `${amountText} (Inclusive of all taxes)`
        : amountText;
      return {
        field_key: "mrp",
        value,
        status: "detected",
        confidence: 90,
      };
    }
    return {
      field_key: "mrp",
      value: hasTaxText ? "Inclusive of all taxes (amount unclear)" : "",
      status: "unclear",
      confidence: 45,
    };
  }

  const standaloneCurrency = rawText.match(currencyAmountRe);
  if (standaloneCurrency) {
    const value = hasTaxText
      ? `${standaloneCurrency[0].trim()} (Inclusive of all taxes)`
      : standaloneCurrency[0].trim();
    return {
      field_key: "mrp",
      value,
      status: "unclear",
      confidence: 55,
    };
  }

  return {
    field_key: "mrp",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

function extractConsumerCare(lines: string[], rawText: string): ExtractedFieldResult {
  const keywordRe =
    /\b(?:consumer\s+care|customer\s+care|toll[\s\-]?free|helpline|feedback)\b\s*[:\-–]?\s*(.*)/i;
  const emailRe = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const phoneRe =
    /(?:\b1800[\s\-]?\d{3,4}[\s\-]?\d{3,4}\b|\b1860[\s\-]?\d{3,4}[\s\-]?\d{3,4}\b|(?:\+91[\s\-]?)?\b[6-9]\d{9}\b|\b0\d{2,4}[\s\-]?\d{6,8}\b)/;

  const parts: string[] = [];
  let hasKeyword = false;

  for (let i = 0; i < lines.length; i++) {
    if (keywordRe.test(lines[i])) {
      hasKeyword = true;
      parts.push(lines[i]);
      if (
        i + 1 < lines.length &&
        (emailRe.test(lines[i + 1]) || phoneRe.test(lines[i + 1]))
      ) {
        parts.push(lines[i + 1]);
      }
      break;
    }
  }

  const emailMatch = rawText.match(emailRe);
  const phoneMatch = rawText.match(phoneRe);
  const hasContactValue = Boolean(emailMatch || phoneMatch);

  if (hasKeyword) {
    const combined = parts.join(" | ").trim();
    if (!hasContactValue && combined.length < 20) {
      return {
        field_key: "consumer_care",
        value: combined,
        status: "unclear",
        confidence: 45,
      };
    }
    return {
      field_key: "consumer_care",
      value: combined,
      status: hasContactValue ? "detected" : "unclear",
      confidence: hasContactValue ? 88 : 50,
    };
  }

  if (hasContactValue) {
    const found = [phoneMatch?.[0], emailMatch?.[0]].filter(Boolean).join(" | ");
    return {
      field_key: "consumer_care",
      value: found,
      status: "unclear",
      confidence: 60,
    };
  }

  return {
    field_key: "consumer_care",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

function extractOrigin(rawText: string): ExtractedFieldResult {
  const keywordRe =
    /\b(?:country\s+of\s+origin|origin)\b\s*[:\-–]?\s*([A-Za-z][A-Za-z\s]{1,40})/i;
  const madeInRe =
    /\b(?:made\s+in|product\s+of|produce\s+of)\s+([A-Za-z][A-Za-z\s]{1,35})/i;

  const kwMatch = rawText.match(keywordRe);
  if (kwMatch) {
    const country = kwMatch[1].split(/\r?\n/)[0].trim();
    if (country.length >= 2) {
      return {
        field_key: "origin",
        value: country,
        status: "detected",
        confidence: 92,
      };
    }
    return {
      field_key: "origin",
      value: "",
      status: "unclear",
      confidence: 45,
    };
  }

  const madeMatch = rawText.match(madeInRe);
  if (madeMatch) {
    const country = madeMatch[1].split(/\r?\n/)[0].trim();
    if (country.length >= 2) {
      return {
        field_key: "origin",
        value: madeMatch[0].trim(),
        status: "detected",
        confidence: 88,
      };
    }
  }

  if (/\bcountry\s+of\s+origin\b/i.test(rawText)) {
    return {
      field_key: "origin",
      value: "",
      status: "unclear",
      confidence: 40,
    };
  }

  return {
    field_key: "origin",
    value: "",
    status: "not_detected",
    confidence: 0,
  };
}

/**
 * Extracts all 7 mandatory Legal Metrology declarations from raw OCR text.
 * Never invents values; missing fields return an empty string.
 */
export function extractDeclarations(rawText: string): ExtractedFieldResult[] {
  const safeText = rawText ?? "";
  const lines = normalizeLines(safeText);

  return [
    extractGenericName(lines),
    extractResponsiblePerson(lines),
    extractNetQuantity(safeText),
    extractDateMarking(lines, safeText),
    extractMrp(safeText),
    extractConsumerCare(lines, safeText),
    extractOrigin(safeText),
  ];
}
