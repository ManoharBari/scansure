export const FIELD_KEYS = [
  "generic_name",
  "responsible_person",
  "net_quantity",
  "date_marking",
  "mrp",
  "consumer_care",
  "origin",
] as const;

export type FieldKey = (typeof FIELD_KEYS)[number];

export type ImageSide = "front" | "back" | "other";

export type ExtractionStatus = "detected" | "unclear" | "not_detected";

export type RuleResultStatus =
  | "compliant"
  | "missing"
  | "unclear"
  | "manual_review";

export interface Inspection {
  id: string;
  user_id: string;
  inspection_no: number;
  product_name: string | null;
  notes: string | null;
  is_imported: boolean;
  exemption_notes: string | null;
  status: string;
  created_at: string;
}

export interface LabelImage {
  id: string;
  inspection_id: string;
  storage_path: string;
  side: ImageSide;
  created_at: string;
}

export interface ExtractedDeclaration {
  id: string;
  inspection_id: string;
  field_key: FieldKey;
  value: string | null;
  status: ExtractionStatus;
  confidence: number | null;
  created_at: string;
}

export interface ReviewedDeclaration {
  id: string;
  inspection_id: string;
  field_key: FieldKey;
  value: string | null;
  reviewed_at: string;
}

export interface ScreeningResult {
  id: string;
  inspection_id: string;
  rule_id: string;
  rule_title: string;
  result: RuleResultStatus;
  message: string | null;
  created_at: string;
}
