import { useState } from 'react';
import { Check, Copy, FileDown, FileText, PencilLine, Printer, ExternalLink } from 'lucide-react';
import { ComplianceSummary, ProposalSectionKey, ThesisProposal } from '../types';
import { SECTION_LABELS, WORKSPACE_ATTACHMENTS } from '../data/defaultProposal';

interface FormalReportViewProps {
  proposal: ThesisProposal;
  compliance: ComplianceSummary;
  onUpdateField: <K extends keyof ThesisProposal>(field: K, value: ThesisProposal[K]) => void;
  onJumpToEdit: (section: ProposalSectionKey) => void;
  onOpenCompliance: () => void;
  onAnalyzeWorkspaceDoc: (docId: 'requirements' | 'taskbook') => void;
  onExportMarkdown: () => void;
  onCopyAll: () => Promise<void>;
}

const ORDERED_SECTIONS: {
  key: ProposalSectionKey;
  indexLabel: string;
  minChars?: number;
  subHeadings?: string[];
}[] = [
  { key: 'title', indexLabel: '01', minChars: undefined },
  {
    key: 'purposeAndSignificance',
    indexLabel: '02',
    minChars: 300,
    subHeadings: ['选题的目的：', '选题的意义：'],
  },
  {
    key: 'researchStatus',
    indexLabel: '03',
    minChars: 500,
    subHeadings: ['国内研究现状：', '国外研究现状：'],
  },
  { key: 'researchContent', indexLabel: '04', minChars: 300 },
  {
    key: 'methodsAndPlan',
    indexLabel: '05',
    minChars: 1000,
    subHeadings: ['研究方法与手段：', '实施方案：', '进度安排：', '预期效果：'],
  },
  { key: 'references', indexLabel: '06' },
  { key: 'otherMaterials', indexLabel: '07' },
];

function renderAcademicText(text: string, subHeadings: string[] = [], isReferenceList = false) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  return (
    <div className={isReferenceList ? 'space-y-2' : 'space-y-2.5'}>
      {lines.map((line, index) => {
        const trimmed = line.trim();
        const isSubHeading =
          subHeadings.some((prefix) => trimmed === prefix || trimmed === prefix.replace('：', ':')) ||
          /^[一二三四五六七八九十]+[、.．]\s*.+/.test(trimmed);

        if (isReferenceList) {
          return (
            <p
              key={index}
              className="font-editorial text-[14.5px] leading-[1.8] text-stone-800 pl-7 -indent-7 break-words"
            >
              {trimmed}
            </p>
          );
        }

        if (isSubHeading) {
          return (
            <h3
              key={index}
              className="font-editorial text-[15.5px] font-semibold text-stone-900 pt-1.5 leading-relaxed"
            >
              {trimmed}
            </h3>
          );
        }

        return (
          <p
            key={index}
            className="font-editorial text-[15.5px] leading-[1.85] text-stone-800 indent-[2em] text-justify"
          >
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

export function FormalReportView({
  proposal,
  compliance,
  onUpdateField,
  onJumpToEdit,
  onOpenCompliance,
  onAnalyzeWorkspaceDoc,
  onExportMarkdown,
  onCopyAll,
}: FormalReportViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showMetaEditor, setShowMetaEditor] = useState(false);
  const [showAdvisorDraft, setShowAdvisorDraft] = useState(false);

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleCopyFullReport = async () => {
    await onCopyAll();
    setCopiedKey('all');
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const scrollToSection = (sectionKey: ProposalSectionKey) => {
    const el = document.getElementById(`report-section-${sectionKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      {/* Quiet editorial operational ribbon (zero pills) */}
      <div className="no-print pb-5 mb-6 border-b border-[#E2DCD0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{proposal.college}</span>
            <span aria-hidden="true">·</span>
            <span>{proposal.cohort}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">正文 {compliance.totalWordCount.toLocaleString()} 字</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">参考文献 {compliance.referenceEntries.length} 篇</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                compliance.failedChecks === 0 && compliance.warningChecks === 0
                  ? 'text-[#15803D] font-medium'
                  : 'text-[#B45309] font-medium'
              }
            >
              合规核查 {compliance.passedChecks}/{compliance.totalChecks} 项通过
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMetaEditor((prev) => !prev)}
            aria-expanded={showMetaEditor}
            className="px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-[#DCD5C8] hover:border-stone-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {showMetaEditor ? '收起封面信息' : '填写姓名与学号'}
          </button>
          <button
            type="button"
            onClick={handleCopyFullReport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-[#DCD5C8] hover:border-stone-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                <span>已复制全文</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>复制全文</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-[#DCD5C8] hover:border-stone-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>导出 Markdown</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-[#DCD5C8] hover:border-stone-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>打印 / PDF</span>
          </button>
        </div>
      </div>

      {/* Collapsible student cover metadata form */}
      {showMetaEditor && (
        <section
          aria-label="学生基本信息"
          className="no-print mb-6 p-5 bg-white border border-[#DED8CC] rounded-md"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="meta-student-name" className="block text-xs font-medium text-stone-600 mb-1.5">
                学生姓名
              </label>
              <input
                id="meta-student-name"
                type="text"
                value={proposal.studentName}
                onChange={(e) => onUpdateField('studentName', e.target.value)}
                placeholder="例如：张明"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <div>
              <label htmlFor="meta-student-id" className="block text-xs font-medium text-stone-600 mb-1.5">
                学号
              </label>
              <input
                id="meta-student-id"
                type="text"
                value={proposal.studentId}
                onChange={(e) => onUpdateField('studentId', e.target.value)}
                placeholder="例如：2023110042"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F6] border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <div>
              <label htmlFor="meta-major" className="block text-xs font-medium text-stone-600 mb-1.5">
                专业名称
              </label>
              <input
                id="meta-major"
                type="text"
                value={proposal.major}
                onChange={(e) => onUpdateField('major', e.target.value)}
                placeholder="例如：软件工程"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <div>
              <label htmlFor="meta-advisor" className="block text-xs font-medium text-stone-600 mb-1.5">
                指导教师
              </label>
              <input
                id="meta-advisor"
                type="text"
                value={proposal.advisorName}
                onChange={(e) => onUpdateField('advisorName', e.target.value)}
                placeholder="例如：李教授"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#D8D1C4] rounded-md text-stone-900 focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>
        </section>
      )}

      {/* Main asymmetric editorial layout: A4 document sheet + right archival margin rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <article className="lg:col-span-9 print-sheet bg-white border border-[#DED8CC] px-6 sm:px-10 lg:px-12 py-8 sm:py-11">
          {/* Formal Document Masthead */}
          <header className="text-center pb-6 mb-6 border-b border-stone-300">
            <h1 className="font-editorial text-xl sm:text-2xl font-bold text-stone-950 tracking-wide [text-wrap:balance]">
              {proposal.college} {proposal.cohort}《开题报告》
            </h1>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-stone-700 font-editorial">
              <span>学生姓名：{proposal.studentName || '____________'}</span>
              <span className="tabular-nums">学号：{proposal.studentId || '____________'}</span>
              <span>专业：{proposal.major || '____________'}</span>
              <span>指导教师：{proposal.advisorName || '____________'}</span>
            </div>
          </header>

          {/* Official Bordered Academic Form */}
          <div className="border border-stone-800 divide-y divide-stone-800">
            {ORDERED_SECTIONS.map((sec) => {
              const value = proposal[sec.key];
              const wordCount = compliance.sectionWordCounts[sec.key];
              const sectionChecks = compliance.checks.filter((c) => c.sectionKey === sec.key);
              const hasIssue = sectionChecks.some((c) => c.status !== 'pass');

              return (
                <section
                  key={sec.key}
                  id={`report-section-${sec.key}`}
                  className="p-5 sm:p-6 scroll-mt-24"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h2 className="font-editorial text-base font-bold text-stone-950">
                        {SECTION_LABELS[sec.key]}：
                      </h2>
                      {sec.minChars !== undefined && (
                        <span
                          className={`no-print text-xs font-mono tabular-nums ${
                            hasIssue ? 'text-[#B91C1C]' : 'text-stone-500'
                          }`}
                        >
                          {wordCount} 字 / 要求不少于 {sec.minChars} 字
                        </span>
                      )}
                      {sec.key === 'references' && (
                        <span className="no-print text-xs font-mono tabular-nums text-stone-500">
                          共 {compliance.referenceEntries.length} 篇 · 期刊{' '}
                          {compliance.referenceEntries.filter((r) => r.isJournal).length} 篇 · 外文{' '}
                          {compliance.referenceEntries.filter((r) => r.isForeign).length} 篇
                        </span>
                      )}
                    </div>

                    <div className="no-print flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => handleCopyText(sec.key, value)}
                        className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 transition-colors whitespace-nowrap"
                        aria-label={`复制${SECTION_LABELS[sec.key]}`}
                      >
                        {copiedKey === sec.key ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                            <span className="text-[#15803D]">已复制</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>复制</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onJumpToEdit(sec.key)}
                        className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline whitespace-nowrap"
                        aria-label={`编辑${SECTION_LABELS[sec.key]}`}
                      >
                        <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>编辑</span>
                      </button>
                    </div>
                  </div>

                  {sec.key === 'title' ? (
                    <p className="font-editorial text-lg font-bold text-stone-950 leading-relaxed [text-wrap:balance]">
                      {proposal.title}
                    </p>
                  ) : (
                    renderAcademicText(value, sec.subHeadings, sec.key === 'references')
                  )}
                </section>
              );
            })}

            {/* Official Advisor Guidance Section */}
            <section className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-editorial text-base font-bold text-stone-950">指导教师意见：</h2>
                <button
                  type="button"
                  onClick={() => setShowAdvisorDraft((prev) => !prev)}
                  className="no-print text-xs text-[#1E3A8A] hover:underline whitespace-nowrap"
                >
                  {showAdvisorDraft ? '隐藏导师评语规范参考' : '查看导师评语规范参考（≥50字）'}
                </button>
              </div>

              {showAdvisorDraft ? (
                <div className="no-print p-4 bg-[#FAF8F3] border border-[#E5DFD3] rounded text-sm text-stone-700 font-editorial leading-relaxed">
                  {proposal.advisorGuidanceNote}
                </div>
              ) : (
                <p className="font-editorial text-sm text-stone-500 min-h-[72px] leading-relaxed">
                  （由指导教师结合学生毕业设计实际情况独立填写，不能简单填写“同意”或“同意开题”，字数不少于 50 字。）
                </p>
              )}

              <div className="mt-6 pt-3 flex flex-wrap justify-end gap-x-8 gap-y-2 text-sm font-editorial text-stone-700">
                <span>指导教师签名：________________</span>
                <span>日期：2026 年 ____ 月 ____ 日</span>
              </div>
            </section>
          </div>
        </article>

        {/* Right Margin Archival Rail */}
        <aside className="lg:col-span-3 no-print space-y-6 lg:sticky lg:top-20">
          {/* Section Quick Directory */}
          <div className="pb-5 border-b border-[#E2DCD0]">
            <h2 className="text-xs font-semibold text-stone-500 tracking-wide mb-3">报告章节目录</h2>
            <ul className="space-y-2">
              {ORDERED_SECTIONS.map((sec) => {
                const count = compliance.sectionWordCounts[sec.key];
                const hasIssue = compliance.checks
                  .filter((c) => c.sectionKey === sec.key)
                  .some((c) => c.status !== 'pass');
                return (
                  <li key={sec.key}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(sec.key)}
                      className="w-full flex items-baseline justify-between gap-2 text-left py-1 text-sm text-stone-700 hover:text-[#1E3A8A] transition-colors"
                    >
                      <span className="truncate">
                        <span className="font-mono text-xs text-stone-400 mr-2 tabular-nums">{sec.indexLabel}.</span>
                        {SECTION_LABELS[sec.key]}
                      </span>
                      <span
                        className={`font-mono text-xs tabular-nums shrink-0 ${
                          hasIssue ? 'text-[#B91C1C] font-medium' : 'text-stone-400'
                        }`}
                      >
                        {sec.key === 'references' ? `${compliance.referenceEntries.length}篇` : `${count}字`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Compliance Quick Summary */}
          <div className="pb-5 border-b border-[#E2DCD0]">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-xs font-semibold text-stone-500 tracking-wide">学院规范核查</h2>
              <button
                type="button"
                onClick={onOpenCompliance}
                className="text-xs text-[#1E3A8A] hover:underline whitespace-nowrap"
              >
                查看明细
              </button>
            </div>
            <p className="font-mono text-2xl font-semibold text-stone-900 tabular-nums">
              {compliance.passedChecks}
              <span className="text-sm font-normal text-stone-400"> / {compliance.totalChecks} 项达标</span>
            </p>
            <p className="mt-1.5 text-xs text-stone-600 leading-relaxed">
              已按《开题报告》要求与《任务书》逐项校验字数下限、固定小标题、9 阶段进度及参考文献零抄袭。
            </p>
          </div>

          {/* Attached Source Documents */}
          <div>
            <h2 className="text-xs font-semibold text-stone-500 tracking-wide mb-3">本次依据原件（PDF）</h2>
            <div className="space-y-3">
              {WORKSPACE_ATTACHMENTS.map((doc) => (
                <div key={doc.id} className="pb-3 border-b border-[#E8E2D6] last:border-b-0 last:pb-0">
                  <div className="flex items-start gap-2">
                    <FileText className="w-4 h-4 text-stone-500 mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-stone-900 leading-snug break-words">
                        {doc.displayName}
                      </p>
                      <p className="text-xs text-stone-500 mt-1 leading-relaxed">{doc.description}</p>
                      <div className="mt-2 flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => onAnalyzeWorkspaceDoc(doc.id)}
                          className="text-[#1E3A8A] font-medium hover:underline whitespace-nowrap"
                        >
                          AI 深度解析
                        </button>
                        <a
                          href={doc.publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 whitespace-nowrap"
                        >
                          <span>查看原件</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
