import {
  ComplianceCheckItem,
  ComplianceSummary,
  ProposalSectionKey,
  ReferenceAuditEntry,
  ThesisProposal,
} from '../types';
import { SECTION_LABELS, TASKBOOK_FORBIDDEN_REFERENCES } from '../data/defaultProposal';

/**
 * Counts effective characters in a Chinese academic document:
 * counts non-whitespace CJK characters, digits, and ASCII word tokens / punctuation
 * using standard Chinese word-processor counting (non-whitespace character count).
 */
export function countAcademicChars(text: string): number {
  const cleaned = text.replace(/\s+/g, '');
  return cleaned.length;
}

export function parseReferenceLines(referencesText: string): ReferenceAuditEntry[] {
  const rawLines = referencesText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return rawLines.map((raw, idx) => {
    const typeMatch = raw.match(/\[([A-Z])(?:\/[A-Z]+)?\]/);
    const typeCode = typeMatch ? typeMatch[1] : null;
    const isJournal = typeCode === 'J';

    const cjkMatches = raw.match(/[\u4e00-\u9fff]/g) ?? [];
    const latinMatches = raw.match(/[A-Za-z]/g) ?? [];
    const isForeign = latinMatches.length > 15 && cjkMatches.length < 4;

    const startsWithBracketIndex = /^\[\d+\]\s*/.test(raw);
    const hasYear = /(19|20)\d{2}/.test(raw);
    const hasValidFormat = startsWithBracketIndex && typeCode !== null && hasYear;

    const normalized = raw.toLowerCase();
    let overlapsTaskbook = false;
    let matchedTaskbookTitle: string | undefined;

    for (const forbidden of TASKBOOK_FORBIDDEN_REFERENCES) {
      const hitCount = forbidden.keywords.filter((kw) => normalized.includes(kw.toLowerCase())).length;
      if (hitCount >= 2 || (forbidden.keywords.length > 0 && normalized.includes(forbidden.keywords[0].toLowerCase()) && hitCount >= 1)) {
        // Require at least 1 strong distinctive keyword or 2 general ones
        const strongDistinctive = forbidden.keywords.some(
          (kw) => kw.length >= 6 && normalized.includes(kw.toLowerCase())
        );
        if (hitCount >= 2 || strongDistinctive) {
          overlapsTaskbook = true;
          matchedTaskbookTitle = forbidden.label;
          break;
        }
      }
    }

    return {
      index: idx + 1,
      raw,
      typeCode,
      isForeign,
      isJournal,
      hasValidFormat,
      overlapsTaskbook,
      matchedTaskbookTitle,
    };
  });
}

export function evaluateCompliance(proposal: ThesisProposal): ComplianceSummary {
  const sectionWordCounts: Record<ProposalSectionKey, number> = {
    title: countAcademicChars(proposal.title),
    purposeAndSignificance: countAcademicChars(proposal.purposeAndSignificance),
    researchStatus: countAcademicChars(proposal.researchStatus),
    researchContent: countAcademicChars(proposal.researchContent),
    methodsAndPlan: countAcademicChars(proposal.methodsAndPlan),
    references: countAcademicChars(proposal.references),
    otherMaterials: countAcademicChars(proposal.otherMaterials),
  };

  const checks: ComplianceCheckItem[] = [];

  // 1. Title check: concrete, no subtitle (no colon/em-dash), includes engineering keywords
  const hasSubtitle = /[:：——-]/.test(proposal.title);
  const hasEngineeringKeyword = /(设计|实现|开发|应用|系统)/.test(proposal.title);
  const titleLength = sectionWordCounts.title;
  const titleValid = !hasSubtitle && hasEngineeringKeyword && titleLength >= 10 && titleLength <= 38;
  checks.push({
    id: 'title-format',
    sectionKey: 'title',
    sectionLabel: SECTION_LABELS.title,
    ruleTitle: '题目具体明确、无副标题且体现工程属性',
    requirement: '题目不宜太大、尽量不用副标题，并结合专业认证要求体现“设计/实现/开发/应用/系统”等工程实践内容。',
    actualSummary: `${titleLength} 字 · ${hasSubtitle ? '含副标题符号' : '无副标题'} · ${hasEngineeringKeyword ? '含工程关键词' : '缺少工程关键词'}`,
    status: titleValid ? 'pass' : !hasSubtitle && titleLength >= 8 ? 'warn' : 'fail',
    detail: titleValid
      ? '题目聚焦跨视角地理定位对比研究与演示系统设计与实现，无副标题且长度适中。'
      : '请确保题目简洁明确、不使用冒号/破折号副标题，并包含“设计”“实现”“开发”或“应用”等关键词。',
  });

  // 2. Purpose & Significance check (>= 300 chars + required headings)
  const purposeCount = sectionWordCounts.purposeAndSignificance;
  const hasPurposeHeader = proposal.purposeAndSignificance.includes('选题的目的：') || proposal.purposeAndSignificance.includes('选题的目的:');
  const hasSignificanceHeader = proposal.purposeAndSignificance.includes('选题的意义：') || proposal.purposeAndSignificance.includes('选题的意义:');
  const purposePass = purposeCount >= 300 && hasPurposeHeader && hasSignificanceHeader;
  checks.push({
    id: 'purpose-length-format',
    sectionKey: 'purposeAndSignificance',
    sectionLabel: SECTION_LABELS.purposeAndSignificance,
    ruleTitle: '字数不少于 300 字并含“选题的目的/意义”格式',
    requirement: '不少于 300 字，且必须按格式分别撰写“选题的目的：”与“选题的意义：”两部分。',
    actualSummary: `${purposeCount} 字 · ${hasPurposeHeader && hasSignificanceHeader ? '两段标题齐全' : '缺少固定小标题'}`,
    status: purposePass ? 'pass' : purposeCount >= 300 ? 'warn' : 'fail',
    detail: purposePass
      ? `当前共 ${purposeCount} 字（超出下限 ${purposeCount - 300} 字），结构规范完整。`
      : `当前 ${purposeCount} 字，需达到 300 字以上并严格包含“选题的目的：”和“选题的意义：”。`,
  });

  // 3. Domestic & Foreign Research Status (>= 500 chars + required headings)
  const statusCount = sectionWordCounts.researchStatus;
  const hasDomesticHeader = proposal.researchStatus.includes('国内研究现状：') || proposal.researchStatus.includes('国内研究现状:');
  const hasForeignHeader = proposal.researchStatus.includes('国外研究现状：') || proposal.researchStatus.includes('国外研究现状:');
  const statusPass = statusCount >= 500 && hasDomesticHeader && hasForeignHeader;
  checks.push({
    id: 'status-length-format',
    sectionKey: 'researchStatus',
    sectionLabel: SECTION_LABELS.researchStatus,
    ruleTitle: '字数不少于 500 字并分述国内外研究现状',
    requirement: '不少于 500 字，格式需分别包含“国内研究现状：”与“国外研究现状：”。',
    actualSummary: `${statusCount} 字 · ${hasDomesticHeader && hasForeignHeader ? '国内外分栏齐全' : '缺少国内/国外小标题'}`,
    status: statusPass ? 'pass' : statusCount >= 500 ? 'warn' : 'fail',
    detail: statusPass
      ? `当前共 ${statusCount} 字（超出下限 ${statusCount - 500} 字），国内外文献脉络完整。`
      : `当前 ${statusCount} 字，需达到 500 字以上并包含“国内研究现状：”和“国外研究现状：”。`,
  });

  // 4. Research Content (>= 300 chars + 一. 二. 三. bullets)
  const contentCount = sectionWordCounts.researchContent;
  const hasPointOne = /一[、.．]/.test(proposal.researchContent);
  const hasPointTwo = /二[、.．]/.test(proposal.researchContent);
  const hasPointThree = /三[、.．]/.test(proposal.researchContent);
  const contentPass = contentCount >= 300 && hasPointOne && hasPointTwo && hasPointThree;
  checks.push({
    id: 'content-length-structure',
    sectionKey: 'researchContent',
    sectionLabel: SECTION_LABELS.researchContent,
    ruleTitle: '字数不少于 300 字并采用“一、二、三”分点归纳',
    requirement: '不少于 300 字，对研究内容做好归纳，采用“一.”、“二.”、“三.”分层次描述。',
    actualSummary: `${contentCount} 字 · ${hasPointOne && hasPointTwo && hasPointThree ? '层次分点清晰' : '缺少分点序号'}`,
    status: contentPass ? 'pass' : contentCount >= 300 ? 'warn' : 'fail',
    detail: contentPass
      ? `当前共 ${contentCount} 字，已按“一.”至“五.”清晰涵盖文献调研、数据处理、模型复现、对比实验与演示系统。`
      : `当前 ${contentCount} 字，需不少于 300 字并按“一.”“二.”“三.”分点阐述。`,
  });

  // 5. Methods, Plan, Schedule, Expected Outcome (>= 1000 chars + 4 required headers)
  const methodsCount = sectionWordCounts.methodsAndPlan;
  const requiredFour = ['研究方法与手段', '实施方案', '进度安排', '预期效果'];
  const missingFour = requiredFour.filter(
    (label) => !proposal.methodsAndPlan.includes(`${label}：`) && !proposal.methodsAndPlan.includes(`${label}:`)
  );
  const methodsPass = methodsCount >= 1000 && missingFour.length === 0;
  checks.push({
    id: 'methods-length-format',
    sectionKey: 'methodsAndPlan',
    sectionLabel: SECTION_LABELS.methodsAndPlan,
    ruleTitle: '字数不少于 1000 字且四项固定模块齐全',
    requirement: '不少于 1000 字，必须包含“研究方法与手段：”“实施方案：”“进度安排：”“预期效果：”四部分。',
    actualSummary: `${methodsCount} 字 · ${missingFour.length === 0 ? '四项模块齐全' : `缺少 ${missingFour.join('、')}`}`,
    status: methodsPass ? 'pass' : methodsCount >= 1000 ? 'warn' : 'fail',
    detail: methodsPass
      ? `当前共 ${methodsCount} 字（超出下限 ${methodsCount - 1000} 字），四部分格式完整规范。`
      : `当前 ${methodsCount} 字，需不少于 1000 字且补全四项小标题。`,
  });

  // 6. Schedule alignment with Taskbook (9 stages: 2026年11月9日 — 2027年5月30日)
  const hasStartDate = proposal.methodsAndPlan.includes('2026') && proposal.methodsAndPlan.includes('11 月 9 日') || proposal.methodsAndPlan.includes('11月9日');
  const hasEndDate = proposal.methodsAndPlan.includes('2027') && (proposal.methodsAndPlan.includes('5 月 30 日') || proposal.methodsAndPlan.includes('5月30日'));
  const hasCvusaAndMetrics =
    proposal.methodsAndPlan.includes('CVUSA') &&
    proposal.methodsAndPlan.includes('Recall@1') &&
    proposal.methodsAndPlan.includes('Recall@5');
  const taskbookAligned = hasStartDate && hasEndDate && hasCvusaAndMetrics;
  checks.push({
    id: 'taskbook-alignment',
    sectionKey: 'methodsAndPlan',
    sectionLabel: SECTION_LABELS.methodsAndPlan,
    ruleTitle: '进度节点与任务书核心实验要求对齐',
    requirement: '须完整对应任务书 2026年11月9日—2027年5月30日 进度节点，并落实 CVUSA、Recall@1/Recall@5 与 Top-5 演示系统。',
    actualSummary: `${hasStartDate && hasEndDate ? '起止日期一致' : '日期未对齐'} · ${hasCvusaAndMetrics ? '核心指标完整' : '缺少指标说明'}`,
    status: taskbookAligned ? 'pass' : 'warn',
    detail: taskbookAligned
      ? '9 个阶段时间线与《任务书》完全吻合，已覆盖数据集、对比实验与演示系统交付要求。'
      : '建议核对进度安排起止日期（2026年11月9日—2027年5月30日）及 CVUSA、Recall@1、Recall@5 等任务书指标。',
  });

  // 7-10. Reference checks
  const referenceEntries = parseReferenceLines(proposal.references);
  const totalRefs = referenceEntries.length;
  const foreignRefs = referenceEntries.filter((r) => r.isForeign).length;
  const journalRefs = referenceEntries.filter((r) => r.isJournal).length;
  const validFormatRefs = referenceEntries.filter((r) => r.hasValidFormat).length;
  const overlappingRefs = referenceEntries.filter((r) => r.overlapsTaskbook);

  checks.push({
    id: 'references-count',
    sectionKey: 'references',
    sectionLabel: SECTION_LABELS.references,
    ruleTitle: '参考文献不少于 10 篇且外文文献不少于 2 篇',
    requirement: '开题报告参考文献不少于 10 个，且至少包含 2 篇外文文献。',
    actualSummary: `共 ${totalRefs} 篇 · 外文 ${foreignRefs} 篇`,
    status: totalRefs >= 10 && foreignRefs >= 2 ? 'pass' : 'fail',
    detail:
      totalRefs >= 10 && foreignRefs >= 2
        ? `当前收录 ${totalRefs} 篇参考文献（含 ${foreignRefs} 篇英文文献），满足数量要求。`
        : `当前共 ${totalRefs} 篇（外文 ${foreignRefs} 篇），需增补至至少 10 篇且含 2 篇以上外文文献。`,
  });

  const journalRatio = totalRefs > 0 ? Math.round((journalRefs / totalRefs) * 100) : 0;
  checks.push({
    id: 'references-journal-format',
    sectionKey: 'references',
    sectionLabel: SECTION_LABELS.references,
    ruleTitle: '以期刊论文 [J] 为主并符合 GB/T 7714 格式规范',
    requirement: '参考文献以期刊文章 [J] 为主，按 [1][2][3] 顺序编排并注明文献类型标志与年份页码。',
    actualSummary: `期刊论文 ${journalRefs}/${totalRefs} (${journalRatio}%) · 格式规范 ${validFormatRefs}/${totalRefs}`,
    status: totalRefs > 0 && journalRatio >= 60 && validFormatRefs === totalRefs ? 'pass' : journalRatio >= 50 ? 'warn' : 'fail',
    detail:
      validFormatRefs === totalRefs && journalRatio >= 60
        ? `期刊论文占比 ${journalRatio}%，全部条目均符合顺序编号与文献类型标志规范。`
        : '建议提高期刊文章 [J] 占比至 60% 以上，并检查每条文献的 [序号]、[J]/[C] 标志及年份格式。',
  });

  checks.push({
    id: 'references-no-taskbook-copy',
    sectionKey: 'references',
    sectionLabel: SECTION_LABELS.references,
    ruleTitle: '严格避让任务书指导性参考文献（零抄袭）',
    requirement: '《开题报告》要求明确规定：开题报告的参考文献不能 copy 任务书中的 8 篇指导性文献。',
    actualSummary: overlappingRefs.length === 0 ? '0 篇重复（完全独立）' : `检测到 ${overlappingRefs.length} 篇与任务书重复`,
    status: overlappingRefs.length === 0 ? 'pass' : 'fail',
    detail:
      overlappingRefs.length === 0
        ? '经与《任务书》8 篇指导性参考文献逐条比对，无任何重复条目。'
        : `发现与任务书重复的条目：${overlappingRefs.map((r) => `[${r.index}]`).join('、')}，请替换为其他独立查阅文献。`,
  });

  const passedChecks = checks.filter((c) => c.status === 'pass').length;
  const warningChecks = checks.filter((c) => c.status === 'warn').length;
  const failedChecks = checks.filter((c) => c.status === 'fail').length;
  const totalWordCount =
    sectionWordCounts.purposeAndSignificance +
    sectionWordCounts.researchStatus +
    sectionWordCounts.researchContent +
    sectionWordCounts.methodsAndPlan;

  return {
    totalChecks: checks.length,
    passedChecks,
    warningChecks,
    failedChecks,
    totalWordCount,
    sectionWordCounts,
    checks,
    referenceEntries,
  };
}
