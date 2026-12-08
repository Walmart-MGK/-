export type ProposalSectionKey =
  | 'title'
  | 'purposeAndSignificance'
  | 'researchStatus'
  | 'researchContent'
  | 'methodsAndPlan'
  | 'references'
  | 'otherMaterials';

export interface ThesisProposal {
  college: string;
  cohort: string;
  studentName: string;
  studentId: string;
  major: string;
  advisorName: string;
  title: string;
  purposeAndSignificance: string;
  researchStatus: string;
  researchContent: string;
  methodsAndPlan: string;
  references: string;
  otherMaterials: string;
  advisorGuidanceNote: string;
  updatedAt: string;
}

export type ComplianceSeverity = 'pass' | 'warn' | 'fail';

export interface ComplianceCheckItem {
  id: string;
  sectionKey: ProposalSectionKey;
  sectionLabel: string;
  ruleTitle: string;
  requirement: string;
  actualSummary: string;
  status: ComplianceSeverity;
  detail: string;
}

export interface ReferenceAuditEntry {
  index: number;
  raw: string;
  typeCode: string | null;
  isForeign: boolean;
  isJournal: boolean;
  hasValidFormat: boolean;
  overlapsTaskbook: boolean;
  matchedTaskbookTitle?: string;
}

export interface ComplianceSummary {
  totalChecks: number;
  passedChecks: number;
  warningChecks: number;
  failedChecks: number;
  totalWordCount: number;
  sectionWordCounts: Record<ProposalSectionKey, number>;
  checks: ComplianceCheckItem[];
  referenceEntries: ReferenceAuditEntry[];
}

export type AppView = 'form' | 'editor' | 'analyzer' | 'compliance';

export interface WorkspaceAttachmentDoc {
  id: 'requirements' | 'taskbook';
  displayName: string;
  fileName: string;
  publicUrl: string;
  mimeType: string;
  description: string;
}

export interface DocumentStructuredSummary {
  documentTitle: string;
  documentType: string;
  executiveSummary: string;
  keyRequirements: string[];
  timelineMilestones: { period: string; task: string }[];
  formattingRules: string[];
  actionableSuggestions: string[];
}

export interface AnalyzerChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedSection?: ProposalSectionKey;
}
