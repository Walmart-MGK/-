import { ArrowRight, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { ComplianceSeverity, ComplianceSummary, ProposalSectionKey } from '../types';

interface ComplianceAuditViewProps {
  compliance: ComplianceSummary;
  onJumpToEdit: (section: ProposalSectionKey) => void;
}

function StatusLabel({ status }: { status: ComplianceSeverity }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>符合要求</span>
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>建议完善</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>未达标</span>
    </span>
  );
}

export function ComplianceAuditView({ compliance, onJumpToEdit }: ComplianceAuditViewProps) {
  const foreignCount = compliance.referenceEntries.filter((r) => r.isForeign).length;
  const journalCount = compliance.referenceEntries.filter((r) => r.isJournal).length;
  const overlapCount = compliance.referenceEntries.filter((r) => r.overlapsTaskbook).length;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-8">
      <div className="pb-5 border-b border-[#E2DCD0]">
        <h1 className="font-editorial text-2xl font-bold text-stone-950">学院开题规范与任务书合规核查</h1>
        <p className="text-sm text-stone-600 mt-1.5">
          实时对照《2027届本科毕业论文〈开题报告〉要求》与《任务书》逐条核验字数下限、固定小标题、9 阶段时间线及参考文献独立性。
        </p>
      </div>

      {/* Tabular KPI Strip (hairline separated, zero pill clutter) */}
      <section
        aria-label="核查核心指标"
        className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-[#DED8CC] divide-y lg:divide-y-0 lg:divide-x divide-[#EAE4D9]"
      >
        <div className="p-5">
          <p className="text-xs text-stone-500">合规通过率</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-stone-950 tabular-nums">
            {compliance.passedChecks} / {compliance.totalChecks}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {compliance.failedChecks === 0 ? '全部硬性指标已达标' : `${compliance.failedChecks} 项待整改`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-stone-500">主体正文总字数</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-stone-950 tabular-nums">
            {compliance.totalWordCount.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-stone-500">最低总要求 2,100 字</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-stone-500">参考文献总数</p>
          <p className="mt-1.5 flex items-baseline gap-1.5 text-stone-950">
            <span className="font-mono text-2xl font-semibold tabular-nums">
              {compliance.referenceEntries.length}
            </span>
            <span className="text-sm text-stone-500">篇</span>
          </p>
          <p className="mt-1 text-xs text-stone-500">要求不少于 10 篇</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-stone-500">期刊 / 外文文献</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-stone-950 tabular-nums">
            {journalCount} / {foreignCount}
          </p>
          <p className="mt-1 text-xs text-stone-500">以期刊为主 · 外文 ≥ 2 篇</p>
        </div>

        <div className="p-5 col-span-2 lg:col-span-1">
          <p className="text-xs text-stone-500">任务书文献查重</p>
          <p
            className={`mt-1.5 flex items-baseline gap-1.5 ${
              overlapCount === 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            <span className="font-mono text-2xl font-semibold tabular-nums">{overlapCount}</span>
            <span className="text-sm font-medium">篇重复</span>
          </p>
          <p className="mt-1 text-xs text-stone-500">要求零复制任务书文献</p>
        </div>
      </section>

      {/* Rule-by-rule Compliance Table */}
      <section aria-label="逐项规范检查表" className="bg-white border border-[#DED8CC]">
        <div className="px-6 py-4 border-b border-[#EAE4D9]">
          <h2 className="font-editorial text-base font-bold text-stone-950">逐项规范核查明细</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF8F3] border-b border-[#EAE4D9] text-xs text-stone-600">
                <th className="py-3 px-4 font-medium whitespace-nowrap">检查栏目</th>
                <th className="py-3 px-4 font-medium">规范条款与详情</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">当前实测</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">核查状态</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0] text-sm">
              {compliance.checks.map((item) => (
                <tr key={item.id} className="hover:bg-[#FCFBF8] transition-colors">
                  <td className="py-3.5 px-4 font-medium text-stone-900 whitespace-nowrap align-top">
                    {item.sectionLabel}
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <p className="font-medium text-stone-900">{item.ruleTitle}</p>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">{item.detail}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-stone-700 whitespace-nowrap align-top">
                    {item.actualSummary}
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <StatusLabel status={item.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right align-top whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onJumpToEdit(item.sectionKey)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline"
                    >
                      <span>前往编辑</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Reference Cross-Check Matrix */}
      <section aria-label="参考文献独立性与格式核验表" className="bg-white border border-[#DED8CC]">
        <div className="px-6 py-4 border-b border-[#EAE4D9] flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial text-base font-bold text-stone-950">参考文献逐条核验（GB/T 7714 与任务书去重比对）</h2>
          <span className="text-xs text-stone-500">已对照《任务书》全部 8 篇指导性文献执行查重</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF8F3] border-b border-[#EAE4D9] text-xs text-stone-600">
                <th className="py-3 px-4 font-medium whitespace-nowrap">序号</th>
                <th className="py-3 px-4 font-medium">著录内容</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">类型标志</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">语种</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">格式校验</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">任务书比对</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0] text-sm">
              {compliance.referenceEntries.map((ref) => (
                <tr key={ref.index} className="hover:bg-[#FCFBF8]">
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-stone-500 whitespace-nowrap align-top">
                    [{ref.index}]
                  </td>
                  <td className="py-3 px-4 font-editorial text-xs text-stone-800 leading-relaxed align-top">
                    {ref.raw}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-stone-700 whitespace-nowrap align-top">
                    {ref.typeCode ? `[${ref.typeCode}]` : '缺失'}
                  </td>
                  <td className="py-3 px-4 text-xs text-stone-700 whitespace-nowrap align-top">
                    {ref.isForeign ? '外文' : '中文'}
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap align-top">
                    <span className={ref.hasValidFormat ? 'text-[#15803D]' : 'text-[#B91C1C] font-medium'}>
                      {ref.hasValidFormat ? '规范' : '待修正'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap align-top">
                    {ref.overlapsTaskbook ? (
                      <span className="text-[#B91C1C] font-medium">重复（{ref.matchedTaskbookTitle}）</span>
                    ) : (
                      <span className="text-[#15803D]">独立查阅</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
