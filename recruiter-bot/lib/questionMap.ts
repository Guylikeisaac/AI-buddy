/**
 * Spec §8: predefined question mapping. No AI.
 * Order matters: more specific intents first (e.g. "expected" must hit CTC before "experience").
 * Shared by server (authoritative) and client (suggestion chips only).
 */
export interface FieldRule {
  field: ProfileField;
  label: string;
  re: RegExp;
}

export const PROFILE_FIELDS = [
  "current_company",
  "current_designation",
  "total_experience",
  "skills",
  "education",
  "notice_period",
  "expected_ctc",
  "relocation",
  "availability",
  "location",
] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];

export const RULES: FieldRule[] = [
  { field: "notice_period", label: "notice period", re: /notice|when can (he|she|they) (join|start)|joining|start date|serv(e|ing)/ },
  { field: "expected_ctc", label: "expected CTC", re: /ctc|salary|compensation|expect(ed|ing)? (pay|package)|package|lpa|\bpay\b|how much/ },
  { field: "relocation", label: "relocation preference", re: /relocat|move to|willing to move|shift to/ },
  { field: "availability", label: "availability", re: /availab|open to (work|opportunit|new|offers)|looking for|immediate|actively/ },
  { field: "total_experience", label: "total experience", re: /experience|how long|years|yoe|\bexp\b|senior/ },
  { field: "education", label: "education", re: /educat|degree|college|universit|stud(y|ied)|graduat|qualif|school|b\.?tech|mba/ },
  { field: "current_company", label: "current company", re: /compan|employer|work(s|ing)? (at|for)|where .*work|organi[sz]ation|firm/ },
  { field: "current_designation", label: "designation", re: /designation|title|role|position|what does (he|she|they) do/ },
  { field: "skills", label: "technical skills", re: /skill|tech|stack|tools?\b|languages?|good at|strengths?/ },
  { field: "location", label: "location", re: /(?<!re)locat|based|city|where .*(live|stay|from)|remote/ },
];

export const LABELS: Record<ProfileField, string> = Object.fromEntries(
  RULES.map((r) => [r.field, r.label]),
) as Record<ProfileField, string>;

export const SUGGESTIONS = (n: string) => [
  `Where does ${n} work?`,
  "How many years of experience?",
  "What are the key skills?",
  "What's the notice period?",
  "Expected CTC?",
  "Open to relocating?",
  "Educational background?",
];

export function matchFields(question: string): FieldRule[] {
  const t = question.toLowerCase();
  return RULES.filter((r) => r.re.test(t));
}

export function isProfileField(f: unknown): f is ProfileField {
  return typeof f === "string" && (PROFILE_FIELDS as readonly string[]).includes(f);
}
