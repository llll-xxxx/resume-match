export type KeywordStatus = "green" | "yellow" | "red" | "ignored";

export type RewriteSuggestion = {
  title: string;
  text: string;
  target: string;
  targetIndex: number;
  originalChars?: number;
  newChars?: number;
  maxChars?: number;
};

export type RewriteApiData = {
  suggestions?: Array<Omit<RewriteSuggestion, "target">>;
  needsMoreEvidence?: boolean;
  question?: string | null;
  error?: string;
};

export type RewriteCandidate = {
  text: string;
  index: number;
  originalChars?: number;
  maxChars?: number;
};

export type BulletHistoryOrigin = "base" | "manual" | "llm" | "synonym";

export type BulletHistoryEntry = {
  id: string;
  conceptId: string;
  conceptLabel: string;
  keywordLabel: string;
  text: string;
  origin: BulletHistoryOrigin;
  sourceText?: string;
  sourceResumeId?: string;
  sourceIndex?: number;
  projectId?: string;
  companyName?: string;
  jobTitle?: string;
  createdAt: string;
  updatedAt: string;
  useCount: number;
};

export type HistoricalRecommendation = {
  entry: BulletHistoryEntry;
  historicalText: string;
  recommendedText: string;
  historicalKeyword: string;
  currentKeyword: string;
  targetIndex: number;
  replacedTerm?: string;
  hasCurrentKeyword: boolean;
};

export type ConceptReviewItem = {
  term: string;
  suggestedConceptId: string | null;
  selectedConceptId: string | null;
  matchedTerm: string | null;
  reason: string;
  mode: "default" | "new" | "search";
  searchText: string;
};

export type YellowEdit = {
  targetIndex: number;
  phraseBefore: string;
  phraseAfter: string;
  beforeText: string;
  afterText: string;
  guidance: string;
  originalChars: number;
  newChars: number;
  maxChars: number;
};

export type Keyword = {
  id: string;
  conceptId?: string;
  label: string;
  status: KeywordStatus;
  previousStatus?: Exclude<KeywordStatus, "ignored">;
  resumeMatch?: string;
  suggestion?: string;
  guidance?: string;
  category?: "hard_skill" | "domain_knowledge" | "work_method" | "responsibility" | "collaboration" | "soft_skill";
  evidence?: string;
  importance?: "must" | "important" | "supporting";
  yellowEdit?: YellowEdit;
  rewrites?: RewriteSuggestion[];
  needsMoreEvidence?: boolean;
  question?: string;
  rewriteRetryUsed?: boolean;
  aliases?: string[];
  userApproved?: boolean;
  source?: "base" | "manual" | "llm";
};

export type ResumeFamily = { id: string; name: string };

export type ResumeVersion = {
  id: string;
  name: string;
  familyId?: string;
  familyName?: string;
  previousVersionId?: string;
  archivedAt?: string;
  fileName: string;
  texts: string[];
  uploadedAt: string;
  docxBase64?: string;
};

export type ApplicationStage = "editing" | "exported" | "applied" | "assessment" | "interview";
export type ApplicationResult = "" | "in_process" | "offer" | "rejected" | "withdrawn";
export type ApplicationPriority = "" | "high" | "medium" | "low";

export type ApplicationMilestones = Partial<Record<ApplicationStage | "in_process" | "offer" | "rejected" | "withdrawn", string>>;

export type ApplicationProject = {
  id: string;
  name: string;
  trackingOnly?: boolean;
  resumeId: string;
  jdUrl: string;
  jdText: string;
  companyName: string;
  rawCompanyName?: string;
  jobTitle: string;
  jobFunction?: string;
  employmentType?: string;
  location?: string;
  datePosted?: string;
  deadline?: string;
  priority?: ApplicationPriority;
  applicationStage?: ApplicationStage;
  applicationResult?: ApplicationResult;
  applicationDate?: string;
  referral?: string;
  milestones?: ApplicationMilestones;
  keywords: Keyword[];
  resumeTexts: string[];
  manualTerms: string[];
  createdAt?: string;
  updatedAt: string;
};

export type ViewName = "applications" | "resumes" | "favorites" | "workspace";
export type SettingsSection = "models" | "export" | "storage";
export type ProviderId = "openai" | "gemini" | "anthropic" | "deepseek" | "glm" | "xai" | "qwen" | "muse" | "custom";

export type WebModelContext = {
  registerTool: (
    tool: {
      name: string;
      title: string;
      description: string;
      inputSchema: object;
      annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
      execute: (input: unknown) => unknown;
    },
    options?: { signal?: AbortSignal },
  ) => void | Promise<void>;
};
