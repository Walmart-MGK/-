import { useState } from 'react';
import { Check, Copy, RotateCcw, PenLine } from 'lucide-react';
import { ComplianceSummary, ProposalSectionKey, ThesisProposal } from '../types';
import { DEFAULT_PROPOSAL, SECTION_LABELS } from '../data/defaultProposal';

interface SectionEditorViewProps {
  proposal: ThesisProposal;
  compliance: ComplianceSummary;
  activeSection: ProposalSectionKey;
  onSelectSection: (section: ProposalSectionKey) => void;
  onUpdateField: <K extends keyof ThesisProposal>(field: K, value: ThesisProposal[K]) => void;
  onResetAll: () => void;
  onOpenPolishForSection: (section: ProposalSectionKey) => void;
}

const SECTION_META: Record<
  ProposalSectionKey,
  {
    index: string;
    requirement: string;
    placeholder: string;
    rows: number;
  }
> = {
  title: {
    index: '01',
    requirement: '题目具体明确、尽量不用副标题；按专业认证要求体现“设计”“实现”“开发”或“应用”等工程实践内容。',
    placeholder: '输入毕业论文题目...',
    rows: 3,
  },
  purposeAndSignificance: {
    index: '02',
    requirement: '不少于 300 字；须严格按照“选题的目的：”与“选题的意义：”两段格式撰写。',
    placeholder: '选题的目的：\n...\n\n选题的意义：\n...',
    rows: 14,
  },
  researchStatus: {
    index: '03',
    requirement: '不少于 500 字；须严格按照“国内研究现状：”与“国外研究现状：”两部分撰写，并自然引用参考文献序号。',
    placeholder: '国内研究现状：\n...\n\n国外研究现状：\n...',
    rows: 16,
  },
  researchContent: {
    index: '04',
    requirement: '不少于 300 字；对研究内容做好归纳，采用“一.”“二.”“三.”分层次描述，覆盖文献、数据、模型、对比实验与演示系统。',
    placeholder: '一. ...\n二. ...\n三. ...',
    rows: 16,
  },
  methodsAndPlan: {
    index: '05',
    requirement: '不少于 1000 字；须包含“研究方法与手段：”“实施方案：”“进度安排：”“预期效果：”四部分，并与任务书 9 阶段日期对齐。',
    placeholder: '研究方法与手段：\n...\n实施方案：\n...\n进度安排：\n...\n预期效果：\n...',
    rows: 22,
  },
  references: {
    index: '06',
    requirement: '不少于 10 篇，至少 2 篇外文文献，以期刊文章 [J] 为主，按 [1][2][3] GB/T 7714 规范著录；严禁抄袭任务书中的 8 篇指导性文献。',
    placeholder: '[1] 作者. 题名[J]. 期刊名, 年份, 卷(期): 起止页.',
    rows: 16,
  },
  otherMaterials: {
    index: '07',
    requirement: '按学院要求，此处不再上传开题报告，可留空或填写补充说明材料。',
    placeholder: '无（可留空或补充说明材料）',
    rows: 5,
  },
};

const SECTION_ORDER: ProposalSectionKey[] = [
  'title',
  'purposeAndSignificance',
  'researchStatus',
  'researchContent',
  'methodsAndPlan',
  'references',
  'otherMaterials',
];

export function SectionEditorView({
  proposal,
  compliance,
  activeSection,
  onSelectSection,
  onUpdateField,
  onResetAll,
  onOpenPolishForSection,
}: SectionEditorViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const meta = SECTION_META[activeSection];
  const currentValue = proposal[activeSection];
  const wordCount = compliance.sectionWordCounts[activeSection];
  const sectionChecks = compliance.checks.filter((c) => c.sectionKey === activeSection);
  const isModifiedFromDefault = currentValue !== DEFAULT_PROPOSAL[activeSection];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Outline Navigation Rail */}
        <aside className="lg:col-span-3 space-y-6">
          <div>
            <h1 className="font-editorial text-lg font-bold text-stone-900">章节精编</h1>
            <p className="text-xs text-stone-500 mt-1">所有修改实时保存至本地浏览器，并同步校验学院规范。</p>
          </div>

          <nav aria-label="报告章节编辑目录" className="divide-y divide-[#E6E0D4] border-y border-[#E6E0D4]">
            {SECTION_ORDER.map((key) => {
              const isSelected = activeSection === key;
              const checks = compliance.checks.filter((c) => c.sectionKey === key);
              const failed = checks.some((c) => c.status === 'fail');
              const warned = !failed && checks.some((c) => c.status === 'warn');
              const count = compliance.sectionWordCounts[key];

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectSection(key)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`w-full py-3 px-2.5 text-left transition-colors flex items-start justify-between gap-3 ${
                    isSelected ? 'bg-white text-[#1E3A8A]' : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium leading-snug">
                      <span className="font-mono text-xs text-stone-400 mr-1.5 tabular-nums">
                        {SECTION_META[key].index}
                      </span>
                      {SECTION_LABELS[key]}
                    </div>
                    <div className="mt-1 text-xs flex items-center gap-1.5 text-stone-500 font-mono tabular-nums">
                      <span>{key === 'references' ? `${compliance.referenceEntries.length} 篇` : `${count} 字`}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          failed
                            ? 'text-[#B91C1C] font-sans font-medium'
                            : warned
                            ? 'text-[#B45309] font-sans font-medium'
                            : 'text-[#15803D] font-sans'
                        }
                      >
                        {failed ? '未达标' : warned ? '待完善' : '符合要求'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Reset All Control (inline confirmation, never window.confirm) */}
          <div className="pt-1">
            {!confirmResetAll ? (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-[#B91C1C] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>恢复整份报告初始版本</span>
              </button>
            ) : (
              <div className="p-3 bg-white border border-[#DED8CC] rounded-md space-y-2">
                <p className="text-xs text-stone-700">确认覆盖当前编辑内容，恢复为完整初始开题报告？</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAll();
                      setConfirmResetAll(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded transition-colors whitespace-nowrap"
                  >
                    确认恢复
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 rounded transition-colors whitespace-nowrap"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right Editor Canvas */}
        <section className="lg:col-span-9 bg-white border border-[#DED8CC] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#EAE4D9]">
            <div>
              <h2 className="font-editorial text-xl font-bold text-stone-950">
                {meta.index}. {SECTION_LABELS[activeSection]}
              </h2>
              <p className="text-xs text-stone-600 mt-1.5 leading-relaxed max-w-2xl">{meta.requirement}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenPolishForSection(activeSection)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A8A] bg-[#F2F5FC] hover:bg-[#E5ECF9] border border-[#CFD9F0] rounded-md transition-colors whitespace-nowrap"
              >
                <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>AI 结合文档润色</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-[#DCD5C8] hover:border-stone-400 rounded-md transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                    <span>已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>复制本节</span>
                  </>
                )}
              </button>
              {isModifiedFromDefault && (
                <button
                  type="button"
                  onClick={() => onUpdateField(activeSection, DEFAULT_PROPOSAL[activeSection])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 border border-[#DCD5C8] rounded-md transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>还原默认</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Section Compliance Bar */}
          {sectionChecks.length > 0 && (
            <div className="py-3.5 border-b border-[#F0ECE3] space-y-1.5">
              {sectionChecks.map((check) => (
                <div key={check.id} className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="text-stone-700">{check.ruleTitle}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      check.status === 'pass'
                        ? 'text-[#15803D]'
                        : check.status === 'warn'
                        ? 'text-[#B45309] font-medium'
                        : 'text-[#B91C1C] font-semibold'
                    }`}
                  >
                    {check.status === 'pass' ? '通过' : check.status === 'warn' ? '待完善' : '未达标'} · {check.actualSummary}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Main Textarea */}
          <div className="mt-5">
            <label htmlFor="section-editor-textarea" className="sr-only">
              编辑{SECTION_LABELS[activeSection]}
            </label>
            <textarea
              id="section-editor-textarea"
              value={currentValue}
              onChange={(e) => onUpdateField(activeSection, e.target.value)}
              rows={meta.rows}
              placeholder={meta.placeholder}
              className="w-full p-4 font-editorial text-[15.5px] leading-[1.85] text-stone-900 bg-[#FCFBF9] border border-[#DCD5C8] rounded-md focus:outline-none focus:border-[#1E3A8A] focus:bg-white resize-y"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
            <span className="font-mono tabular-nums">当前有效字数：{wordCount.toLocaleString()} 字</span>
            <span>修改自动同步至标准表单与 Word 导出内容</span>
          </div>
        </section>
      </div>
    </div>
  );
}
