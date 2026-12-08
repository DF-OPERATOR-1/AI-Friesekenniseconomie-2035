export type DataStatus =
  | 'observed'
  | 'calculated'
  | 'estimated'
  | 'scenario'
  | 'unavailable'
  | 'not_responsible';
export interface Indicator<T> {
  value: T | null;
  status: DataStatus;
  source: string[];
  year: number | null;
  geography: string;
  classification: string;
  methodology: string;
}
export interface VacancyPoint {
  year: number;
  quarter: number;
  value: number | null;
  geography: string;
  source: string;
}
export interface OccupationItem {
  uri: string;
  name: string;
  importance: string;
  description: string;
  code: string;
}
export interface SpecificOccupation {
  source?: string;
  source_version?: string;
  language?: string;
  uri: string;
  name: string;
  description: string;
  tasks: OccupationItem[];
  skills: OccupationItem[];
  knowledge_areas?: OccupationItem[];
}
export interface ActivityContentReview {
  status: 'supporting' | 'excluded';
  reason: string;
  reviewed_at: string;
  method: string;
}
export interface OccupationSector {
  content_review?: ActivityContentReview;
  code: string;
  label: string;
  version: string;
  evidence:
    'mogelijk_via_brc' | 'gemeten_via_eenduidige_brc' | 'inhoudelijke_kandidaat';
  sources: string[];
  division: { code: string; label: string };
  section: { code: string; label: string };
  occupation?: string;
  occupation_uri?: string;
  review_status?: 'te_beoordelen';
  activities?: string;
  exclusions?: string;
  match_fields?: string[];
  match_keywords?: string[];
  match_method?:
    | 'woord_tfidf'
    | 'inhoudelijk_beredeneerd'
    | 'directe_beroepsnaam'
    | 'embedding_cosine';
  similarity_score?: number;
  semantic_rank?: number;
  model_version?: string;
  threshold?: number;
  exclusion_similarity?: number | null;
  exclusion_check?: string;
  checked_exclusions?: string;
  relationship_kind?: 'inhoudelijke_aansluiting' | 'mogelijke_ondersteuning';
  relationship_status?: string;
  rationale?: string;
  explanation?: string;
  branch_activity?: string;
  work_activity?: string;
  reasoning_route?: string;
  occupation_excerpt?: string;
  source_line?: number | null;
}
export interface EscoSectorSuggestion {
  occupation: string;
  occupation_uri: string;
  esco_uri: string;
  esco_label: string;
  esco_isco: string;
  isco_difference: boolean;
  occupation_link_method: string;
  nace_code: string;
  nace_label: string;
  sbi_candidates: {
    content_review?: ActivityContentReview;
    code: string;
    label: string;
    version: string;
    activities?: string;
    exclusions?: string;
    needs_exclusion_review?: boolean;
    relationship_kind?: string;
    review_status?: string;
  }[];
  translation_status: string;
  source_url: string;
}
export interface OccupationProfile {
  esco_sector_suggestions?: EscoSectorSuggestion[];
  sectors?: OccupationSector[];
  cbs_relevance?: {
    note: string;
    source_url: string;
    source: string;
    sheet: string;
  } | null;
  content_source?: string | null;
  content_version?: string | null;
  map_exposure: number | null;
  isco_code: string;
  title: string;
  description: Indicator<string>;
  knowledge_areas: Indicator<string[]>;
  member_count: number;
  occupation_names: string[];
  brc2014: { code: string; title: string } | null;
  tasks: Indicator<string[]>;
  skills: Indicator<string[]>;
  ai_exposure: Indicator<number>;
  ai_complementarity: Indicator<number>;
  vacancies: Indicator<VacancyPoint[]>;
  education_inflow: Indicator<number>;
  retirement_outflow: Indicator<number>;
  outlook_2035: Indicator<number>;
  source_references: string[];
  data_status: DataStatus;
}
