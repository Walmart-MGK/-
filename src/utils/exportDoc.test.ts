import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROPOSAL } from '../data/defaultProposal';
import { buildProposalMarkdown } from './exportDoc';

test('buildProposalMarkdown includes all required headings and title', () => {
  const md = buildProposalMarkdown(DEFAULT_PROPOSAL);
  assert.ok(md.includes(DEFAULT_PROPOSAL.title));
  assert.ok(md.includes('## 一、选题的目的和意义'));
  assert.ok(md.includes('## 二、国内外研究现状'));
  assert.ok(md.includes('## 三、研究内容'));
  assert.ok(md.includes('## 四、研究方法与手段、实施方案、进度安排及预期效果'));
  assert.ok(md.includes('## 五、参考文献'));
  assert.ok(md.includes('[12]'));
});
