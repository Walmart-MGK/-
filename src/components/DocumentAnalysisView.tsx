import React, { useRef, useState } from 'react';
import {
  FileText,
  Upload,
  Loader2,
  Send,
  FileSearch,
  PenLine,
  Check,
  AlertCircle,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  AnalyzerChatMessage,
  DocumentStructuredSummary,
  ProposalSectionKey,
  ThesisProposal,
} from '../types';
import { SECTION_LABELS, WORKSPACE_ATTACHMENTS } from '../data/defaultProposal';

interface DocumentAnalysisViewProps {
  proposal: ThesisProposal;
  initialWorkspaceDoc: 'requirements' | 'taskbook';
  initialPolishSection: ProposalSectionKey;
  initialTab?: 'summary' | 'qa' | 'polish';
  onApplyPolishedSection: (section: ProposalSectionKey, polishedText: string) => void;
}

type AnalyzerTab = 'summary' | 'qa' | 'polish';

const ACCEPTED_EXTENSIONS = '.pdf,.docx,.xlsx,.pptx';

const QUICK_QUESTIONS = [
  '这份文档对参考文献数量、外文比例和格式有哪些硬性要求？',
  '对比实验必须控制哪些变量？需要采用哪些评价指标？',
  '请核对当前开题报告是否遗漏了文档中的任何考核要点。',
];

const POLISH_SECTIONS: ProposalSectionKey[] = [
  'purposeAndSignificance',
  'researchStatus',
  'researchContent',
  'methodsAndPlan',
  'references',
];

export function DocumentAnalysisView({
  proposal,
  initialWorkspaceDoc,
  initialPolishSection,
  initialTab = 'summary',
  onApplyPolishedSection,
}: DocumentAnalysisViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedWorkspaceDoc, setSelectedWorkspaceDoc] = useState<'requirements' | 'taskbook'>(
    initialWorkspaceDoc
  );
  const [activeTab, setActiveTab] = useState<AnalyzerTab>(initialTab);
  const [isDragging, setIsDragging] = useState(false);

  // Summary state
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryData, setSummaryData] = useState<{
    fileName: string;
    summary: DocumentStructuredSummary;
  } | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Q&A state
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [messages, setMessages] = useState<AnalyzerChatMessage[]>([]);

  // Polish state
  const [polishSection, setPolishSection] = useState<ProposalSectionKey>(initialPolishSection);
  const [polishInstruction, setPolishInstruction] = useState('');
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishedResult, setPolishedResult] = useState<string | null>(null);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);

  const activeSourceLabel = selectedFile
    ? selectedFile.name
    : WORKSPACE_ATTACHMENTS.find((d) => d.id === selectedWorkspaceDoc)?.displayName ?? '';

  const buildBaseFormData = (): FormData => {
    const fd = new FormData();
    if (selectedFile) {
      fd.append('file', selectedFile);
    } else {
      fd.append('workspaceDocId', selectedWorkspaceDoc);
    }
    return fd;
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isValid =
      lower.endsWith('.pdf') ||
      lower.endsWith('.docx') ||
      lower.endsWith('.xlsx') ||
      lower.endsWith('.pptx');
    if (!isValid) {
      setSummaryError('仅支持上传 PDF (.pdf)、Word (.docx)、Excel (.xlsx) 或 PowerPoint (.pptx) 文件。');
      return;
    }
    setSummaryError(null);
    setQaError(null);
    setPolishError(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileChange(file);
    }
  };

  const handleRunSummary = async () => {
    setIsSummarizing(true);
    setSummaryError(null);
    try {
      const res = await fetch('/api/documents/summarize', {
        method: 'POST',
        body: buildBaseFormData(),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '文档解析失败，请稍后重试。');
      }
      setSummaryData({ fileName: data.fileName, summary: data.summary });
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : '文档解析失败，请检查网络或配置。');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleAskQuestion = async (promptOverride?: string) => {
    const q = (promptOverride ?? questionInput).trim();
    if (!q) {
      setQaError('请输入需要基于文档咨询的问题。');
      return;
    }
    setQaError(null);
    setIsAsking(true);

    const userMsg: AnalyzerChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!promptOverride) setQuestionInput('');

    try {
      const fd = buildBaseFormData();
      fd.append('question', q);
      fd.append(
        'proposalContext',
        `论文题目：${proposal.title}\n研究内容摘要：${proposal.researchContent.slice(0, 1200)}\n参考文献数：${proposal.references.split('\n').filter(Boolean).length}`
      );
      const res = await fetch('/api/documents/ask', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '文档问答失败，请稍后重试。');
      }
      const assistantMsg: AnalyzerChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : '请求失败，请稍后重试。');
    } finally {
      setIsAsking(false);
    }
  };

  const handleRunPolish = async () => {
    setIsPolishing(true);
    setPolishError(null);
    setAppliedNotice(false);
    try {
      const fd = buildBaseFormData();
      fd.append('sectionLabel', SECTION_LABELS[polishSection]);
      fd.append('currentText', proposal[polishSection]);
      fd.append('instruction', polishInstruction.trim());

      const res = await fetch('/api/documents/polish-section', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '章节润色失败，请稍后重试。');
      }
      setPolishedResult(data.polishedText);
    } catch (err) {
      setPolishError(err instanceof Error ? err.message : '润色服务调用失败。');
    } finally {
      setIsPolishing(false);
    }
  };

  const handleApplyPolished = () => {
    if (!polishedResult) return;
    onApplyPolishedSection(polishSection, polishedResult);
    setAppliedNotice(true);
    window.setTimeout(() => setAppliedNotice(false), 2500);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      <div className="pb-5 mb-6 border-b border-[#E2DCD0]">
        <h1 className="font-editorial text-2xl font-bold text-stone-950">多格式文档解析与开题辅助</h1>
        <p className="text-sm text-stone-600 mt-1.5">
          支持上传 PDF、Word (.docx)、Excel (.xlsx) 与 PowerPoint (.pptx) 文档，或直接解析已关联的学院《开题报告》要求与《任务书》原件，提取结构化条款、开展文档问答并定向润色开题章节。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: File Uploader & Workspace Attached PDFs */}
        <aside className="lg:col-span-4 space-y-6">
          <div>
            <h2 className="text-xs font-semibold text-stone-500 tracking-wide mb-3">1. 上传自定义文档</h2>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`p-5 bg-white border border-dashed rounded-md transition-colors ${
                isDragging ? 'border-[#1E3A8A] bg-[#F2F5FC]' : 'border-[#CFC7B8]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS}
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="sr-only"
                id="document-upload-input"
              />
              <div className="flex flex-col items-center text-center">
                <Upload className="w-6 h-6 text-stone-500 mb-2.5" aria-hidden="true" />
                <p className="text-sm font-medium text-stone-800">拖拽文件到此处，或点击上传</p>
                <p className="text-xs text-stone-500 mt-1">支持 .pdf · .docx · .xlsx · .pptx（最大 45 MB）</p>
                <label
                  htmlFor="document-upload-input"
                  className="mt-4 inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-stone-800 bg-[#F7F5F0] hover:bg-[#ECE7DD] border border-[#D8D1C4] rounded-md cursor-pointer transition-colors"
                >
                  选择本地文档
                </label>
              </div>
            </div>

            {selectedFile && (
              <div className="mt-3 p-3.5 bg-white border border-[#1E3A8A] rounded-md flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-stone-900 truncate">{selectedFile.name}</p>
                  <p className="text-xs text-stone-500 font-mono tabular-nums mt-0.5">
                    {(selectedFile.size / 1024).toFixed(1)} KB · 已选中待解析
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="移除已上传文件"
                  className="p-1 text-stone-400 hover:text-stone-800 rounded"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E2DCD0]">
            <h2 className="text-xs font-semibold text-stone-500 tracking-wide mb-3">2. 或直接选择已关联原件</h2>
            <div className="space-y-2.5">
              {WORKSPACE_ATTACHMENTS.map((doc) => {
                const isSelected = !selectedFile && selectedWorkspaceDoc === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`p-3.5 bg-white border rounded-md transition-colors ${
                      isSelected ? 'border-[#1E3A8A]' : 'border-[#DED8CC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setSelectedWorkspaceDoc(doc.id);
                          setSummaryError(null);
                        }}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
                          <span className="text-xs font-semibold text-stone-900 break-words">
                            {doc.displayName}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">{doc.description}</p>
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className={isSelected ? 'text-[#1E3A8A] font-medium' : 'text-stone-400'}>
                        {isSelected ? '当前解析对象' : '点击上方切换'}
                      </span>
                      <a
                        href={doc.publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900"
                      >
                        <span>打开原件</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Column: Active Analysis Workspace */}
        <section className="lg:col-span-8 bg-white border border-[#DED8CC] p-6 sm:p-7">
          {/* Active File Indicator & Segmented Control */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#EAE4D9]">
            <div className="min-w-0">
              <p className="text-xs text-stone-500">当前解析文档</p>
              <p className="text-sm font-semibold text-stone-900 truncate mt-0.5">{activeSourceLabel}</p>
            </div>

            <div
              role="tablist"
              aria-label="文档解析功能切换"
              className="inline-flex items-center gap-1 p-1 bg-[#F3EFE7] rounded-md shrink-0 self-start sm:self-auto"
            >
              {(
                [
                  { id: 'summary', label: '要点与结构提取' },
                  { id: 'qa', label: '文档精准问答' },
                  { id: 'polish', label: '章节定向润色' },
                ] as { id: AnalyzerTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-white text-stone-950 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* TAB 1: Structured Summary & Extraction */}
          {activeTab === 'summary' && (
            <div className="pt-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-stone-600 leading-relaxed max-w-lg [text-wrap:balance]">
                  严格依据文档原文，提取核心任务要求、时间进度表、格式细则与写作落地建议。
                </p>
                <button
                  type="button"
                  onClick={handleRunSummary}
                  disabled={isSummarizing}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {isSummarizing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>正在解析文档...</span>
                    </>
                  ) : (
                    <>
                      <FileSearch className="w-4 h-4" aria-hidden="true" />
                      <span>提取结构化要点</span>
                    </>
                  )}
                </button>
              </div>

              {summaryError && (
                <div
                  role="alert"
                  className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex items-start gap-2.5 text-sm text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{summaryError}</span>
                </div>
              )}

              {!summaryData && !isSummarizing && !summaryError && (
                <div className="pt-10 pb-8 border-t border-[#EFEAE0] text-center">
                  <p className="font-editorial text-base text-stone-800">尚未提取文档摘要</p>
                  <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                    点击右上角“提取结构化要点”，将对 <span className="font-medium text-stone-700">{activeSourceLabel}</span> 进行全文结构化解析。
                  </p>
                </div>
              )}

              {summaryData && (
                <div className="space-y-6 pt-2">
                  <div className="pb-4 border-b border-[#ECE6DA]">
                    <p className="text-xs text-stone-500">
                      {summaryData.summary.documentType} · 来源：{summaryData.fileName}
                    </p>
                    <h3 className="font-editorial text-lg font-bold text-stone-950 mt-1">
                      {summaryData.summary.documentTitle}
                    </h3>
                    <p className="font-editorial text-sm text-stone-700 leading-[1.8] mt-2.5">
                      {summaryData.summary.executiveSummary}
                    </p>
                  </div>

                  {summaryData.summary.keyRequirements?.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-stone-500 tracking-wide mb-2.5">关键任务与核心要求</h4>
                      <ul className="space-y-2 text-sm text-stone-800 leading-relaxed list-disc pl-5">
                        {summaryData.summary.keyRequirements.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {summaryData.summary.formattingRules?.length > 0 && (
                    <div className="pt-4 border-t border-[#ECE6DA]">
                      <h4 className="text-xs font-semibold text-stone-500 tracking-wide mb-2.5">格式与规范细则</h4>
                      <ul className="space-y-2 text-sm text-stone-800 leading-relaxed list-disc pl-5">
                        {summaryData.summary.formattingRules.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {summaryData.summary.timelineMilestones?.length > 0 && (
                    <div className="pt-4 border-t border-[#ECE6DA]">
                      <h4 className="text-xs font-semibold text-stone-500 tracking-wide mb-3">时间进度表</h4>
                      <div className="overflow-x-auto border border-[#E6E0D4] rounded-md">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-[#FAF8F3] border-b border-[#E6E0D4] text-xs text-stone-600">
                              <th className="py-2.5 px-3 font-medium whitespace-nowrap">时间周期</th>
                              <th className="py-2.5 px-3 font-medium">阶段任务</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFEAE0]">
                            {summaryData.summary.timelineMilestones.map((m, i) => (
                              <tr key={i}>
                                <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-stone-700 whitespace-nowrap align-top">
                                  {m.period}
                                </td>
                                <td className="py-2.5 px-3 text-stone-800 leading-relaxed">{m.task}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {summaryData.summary.actionableSuggestions?.length > 0 && (
                    <div className="pt-4 border-t border-[#ECE6DA]">
                      <h4 className="text-xs font-semibold text-stone-500 tracking-wide mb-2.5">开题写作落地建议</h4>
                      <ul className="space-y-2 text-sm text-stone-800 leading-relaxed list-disc pl-5">
                        {summaryData.summary.actionableSuggestions.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Grounded Q&A */}
          {activeTab === 'qa' && (
            <div className="pt-6 space-y-5">
              <div>
                <p className="text-xs text-stone-500 mb-2">常用核查提问</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isAsking}
                      onClick={() => handleAskQuestion(q)}
                      className="text-left px-3 py-1.5 text-xs text-stone-700 bg-[#FAF8F3] hover:bg-[#EFEAE0] border border-[#E2DCD0] rounded-md transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {qaError && (
                <div
                  role="alert"
                  className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex items-start gap-2.5 text-sm text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{qaError}</span>
                </div>
              )}

              <div className="min-h-[220px] max-h-[420px] overflow-y-auto border border-[#EAE4D9] rounded-md p-4 bg-[#FCFBF9] space-y-4">
                {messages.length === 0 ? (
                  <p className="text-sm text-stone-500 text-center py-12">
                    针对 <span className="font-medium text-stone-700">{activeSourceLabel}</span> 提出具体问题，助手将严格依据文档原文作答。
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`pb-3.5 border-b border-[#EFEAE0] last:border-b-0 last:pb-0`}
                    >
                      <div className="flex items-center justify-between text-xs text-stone-500 mb-1.5">
                        <span className="font-medium text-stone-700">
                          {msg.role === 'user' ? '我的提问' : '文档解析回答'}
                        </span>
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                      </div>
                      <div className="text-sm text-stone-800 leading-[1.8] whitespace-pre-wrap font-editorial">
                        {msg.content}
                      </div>
                    </div>
                  ))
                )}
                {isAsking && (
                  <div className="flex items-center gap-2 text-xs text-stone-500 pt-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>正在检索文档原文并生成回答...</span>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskQuestion();
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="doc-qa-input" className="sr-only">
                  输入文档问题
                </label>
                <input
                  id="doc-qa-input"
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder="输入想查询的条款、实验细节、数据指标或格式要求..."
                  className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
                />
                <button
                  type="submit"
                  disabled={isAsking}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>发送提问</span>
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: Section Polish Grounded in Document */}
          {activeTab === 'polish' && (
            <div className="pt-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="polish-section-select" className="block text-xs font-medium text-stone-600 mb-1.5">
                    选择要润色的开题章节
                  </label>
                  <select
                    id="polish-section-select"
                    value={polishSection}
                    onChange={(e) => {
                      setPolishSection(e.target.value as ProposalSectionKey);
                      setPolishedResult(null);
                      setAppliedNotice(false);
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
                  >
                    {POLISH_SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {SECTION_LABELS[sec]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="polish-instruction-input" className="block text-xs font-medium text-stone-600 mb-1.5">
                    改写方向（选填）
                  </label>
                  <input
                    id="polish-instruction-input"
                    type="text"
                    value={polishInstruction}
                    onChange={(e) => setPolishInstruction(e.target.value)}
                    placeholder="如：进一步细化实验超参数与模块接口说明"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-stone-500">
                  将结合当前选中的参考文档（{activeSourceLabel}）对“{SECTION_LABELS[polishSection]}”进行学术改写并保留固定标题格式。
                </p>
                <button
                  type="button"
                  onClick={handleRunPolish}
                  disabled={isPolishing}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {isPolishing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>正在生成润色版本...</span>
                    </>
                  ) : (
                    <>
                      <PenLine className="w-4 h-4" aria-hidden="true" />
                      <span>结合文档润色本节</span>
                    </>
                  )}
                </button>
              </div>

              {polishError && (
                <div
                  role="alert"
                  className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex items-start gap-2.5 text-sm text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{polishError}</span>
                </div>
              )}

              {polishedResult && (
                <div className="border border-[#DED8CC] rounded-md p-5 bg-[#FCFBF9] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE4D9]">
                    <span className="text-xs font-semibold text-stone-700">
                      润色建议预览 · {SECTION_LABELS[polishSection]}
                    </span>
                    <button
                      type="button"
                      onClick={handleApplyPolished}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors whitespace-nowrap"
                    >
                      {appliedNotice ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>已应用到开题报告</span>
                        </>
                      ) : (
                        <span>应用到开题报告</span>
                      )}
                    </button>
                  </div>
                  <div className="font-editorial text-sm leading-[1.85] text-stone-800 whitespace-pre-wrap max-h-[380px] overflow-y-auto">
                    {polishedResult}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
