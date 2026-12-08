import { useEffect, useMemo, useState } from 'react';
import { AppView, ProposalSectionKey, ThesisProposal } from './types';
import { DEFAULT_PROPOSAL } from './data/defaultProposal';
import { evaluateCompliance } from './utils/compliance';
import { buildProposalMarkdown, generateProposalDocxBlob } from './utils/exportDoc';
import { TopBar } from './components/TopBar';
import { FormalReportView } from './components/FormalReportView';
import { SectionEditorView } from './components/SectionEditorView';
import { DocumentAnalysisView } from './components/DocumentAnalysisView';
import { ComplianceAuditView } from './components/ComplianceAuditView';

const STORAGE_KEY = 'thesis_proposal_2027_cvgl_v1';

function loadInitialProposal(): ThesisProposal {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROPOSAL;
    const parsed = JSON.parse(raw) as Partial<ThesisProposal>;
    return {
      ...DEFAULT_PROPOSAL,
      ...parsed,
    };
  } catch {
    return DEFAULT_PROPOSAL;
  }
}

export default function App() {
  const [proposal, setProposal] = useState<ThesisProposal>(loadInitialProposal);
  const [activeView, setActiveView] = useState<AppView>('form');
  const [activeEditorSection, setActiveEditorSection] =
    useState<ProposalSectionKey>('purposeAndSignificance');
  const [analyzerWorkspaceDoc, setAnalyzerWorkspaceDoc] = useState<'requirements' | 'taskbook'>(
    'requirements'
  );
  const [analyzerPolishSection, setAnalyzerPolishSection] =
    useState<ProposalSectionKey>('purposeAndSignificance');
  const [analyzerInitialTab, setAnalyzerInitialTab] = useState<'summary' | 'qa' | 'polish'>('summary');
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(proposal));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [proposal]);

  const compliance = useMemo(() => evaluateCompliance(proposal), [proposal]);

  const handleUpdateField = <K extends keyof ThesisProposal>(
    field: K,
    value: ThesisProposal[K]
  ) => {
    setProposal((prev) => ({
      ...prev,
      [field]: value,
      updatedAt: new Date().toISOString().slice(0, 10),
    }));
  };

  const handleResetAll = () => {
    setProposal(DEFAULT_PROPOSAL);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleExportWord = async () => {
    setIsExportingWord(true);
    setExportFeedback(null);
    try {
      const blob = await generateProposalDocxBlob(proposal);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `2027届本科毕业论文开题报告-${proposal.studentName || '跨视角地理定位'}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportFeedback('已生成标准表格版 Word 文档 (.docx)');
      window.setTimeout(() => setExportFeedback(null), 3000);
    } catch {
      setExportFeedback('Word 导出失败，请重试或使用打印 / PDF 功能');
      window.setTimeout(() => setExportFeedback(null), 3500);
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportMarkdown = () => {
    const md = buildProposalMarkdown(proposal);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `2027届本科毕业论文开题报告-${proposal.studentName || '跨视角地理定位'}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyAll = async () => {
    const md = buildProposalMarkdown(proposal);
    await navigator.clipboard.writeText(md);
  };

  const handleJumpToEdit = (section: ProposalSectionKey) => {
    setActiveEditorSection(section);
    setActiveView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyzeWorkspaceDoc = (docId: 'requirements' | 'taskbook') => {
    setAnalyzerWorkspaceDoc(docId);
    setAnalyzerInitialTab('summary');
    setActiveView('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPolishForSection = (section: ProposalSectionKey) => {
    setAnalyzerPolishSection(section);
    setAnalyzerInitialTab('polish');
    setActiveView('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyPolishedSection = (section: ProposalSectionKey, polishedText: string) => {
    handleUpdateField(section, polishedText);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-stone-900">
      <TopBar
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onExportWord={handleExportWord}
        isExporting={isExportingWord}
      />

      {exportFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="no-print bg-[#1E3A8A] text-white text-xs text-center py-2 px-4"
        >
          {exportFeedback}
        </div>
      )}

      <main className="flex-1">
        {activeView === 'form' && (
          <FormalReportView
            proposal={proposal}
            compliance={compliance}
            onUpdateField={handleUpdateField}
            onJumpToEdit={handleJumpToEdit}
            onOpenCompliance={() => setActiveView('compliance')}
            onAnalyzeWorkspaceDoc={handleAnalyzeWorkspaceDoc}
            onExportMarkdown={handleExportMarkdown}
            onCopyAll={handleCopyAll}
          />
        )}

        {activeView === 'editor' && (
          <SectionEditorView
            proposal={proposal}
            compliance={compliance}
            activeSection={activeEditorSection}
            onSelectSection={setActiveEditorSection}
            onUpdateField={handleUpdateField}
            onResetAll={handleResetAll}
            onOpenPolishForSection={handleOpenPolishForSection}
          />
        )}

        {activeView === 'analyzer' && (
          <DocumentAnalysisView
            key={`${analyzerWorkspaceDoc}-${analyzerPolishSection}-${analyzerInitialTab}`}
            proposal={proposal}
            initialWorkspaceDoc={analyzerWorkspaceDoc}
            initialPolishSection={analyzerPolishSection}
            initialTab={analyzerInitialTab}
            onApplyPolishedSection={handleApplyPolishedSection}
          />
        )}

        {activeView === 'compliance' && (
          <ComplianceAuditView compliance={compliance} onJumpToEdit={handleJumpToEdit} />
        )}
      </main>

      <footer className="no-print border-t border-[#E2DCD0] py-5 mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <span>计算机与软件学院 · 2027 届本科毕业论文开题报告工作台</span>
          <span className="font-mono tabular-nums">
            最后更新：{proposal.updatedAt} · 共 {compliance.totalWordCount.toLocaleString()} 字
          </span>
        </div>
      </footer>
    </div>
  );
}
