import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROPOSAL } from '../data/defaultProposal';
import { countAcademicChars, evaluateCompliance, parseReferenceLines } from './compliance';

test('default proposal passes every compliance check from both PDFs', () => {
  const result = evaluateCompliance(DEFAULT_PROPOSAL);
  assert.equal(result.failedChecks, 0, `Expected 0 failed checks, got: ${JSON.stringify(result.checks.filter((c) => c.status === 'fail'))}`);
  assert.equal(result.warningChecks, 0, `Expected 0 warnings, got: ${JSON.stringify(result.checks.filter((c) => c.status === 'warn'))}`);
  assert.equal(result.passedChecks, result.totalChecks);
  assert.ok(result.sectionWordCounts.purposeAndSignificance >= 300);
  assert.ok(result.sectionWordCounts.researchStatus >= 500);
  assert.ok(result.sectionWordCounts.researchContent >= 300);
  assert.ok(result.sectionWordCounts.methodsAndPlan >= 1000);
});

test('reference parser verifies >=10 refs, >=2 foreign, majority journals, and zero taskbook overlap', () => {
  const entries = parseReferenceLines(DEFAULT_PROPOSAL.references);
  assert.ok(entries.length >= 10);
  assert.ok(entries.filter((e) => e.isForeign).length >= 2);
  assert.ok(entries.filter((e) => e.isJournal).length / entries.length >= 0.7);
  assert.equal(entries.filter((e) => e.overlapsTaskbook).length, 0);
});

test('compliance catches copied taskbook reference immediately', () => {
  const polluted = {
    ...DEFAULT_PROPOSAL,
    references:
      DEFAULT_PROPOSAL.references +
      '\n[13] DEUSER F, HABEL K, OSWALD N. Sample4Geo: Hard negative sampling for cross-view geo-localisation[C]//ICCV, 2023: 16847-16856.',
  };
  const result = evaluateCompliance(polluted);
  const copyCheck = result.checks.find((c) => c.id === 'references-no-taskbook-copy');
  assert.equal(copyCheck?.status, 'fail');
});

test('compliance catches short purpose section below 300 characters', () => {
  const shortProposal = {
    ...DEFAULT_PROPOSAL,
    purposeAndSignificance: '选题的目的：简单测试。\n选题的意义：字数不足。',
  };
  assert.ok(countAcademicChars(shortProposal.purposeAndSignificance) < 300);
  const result = evaluateCompliance(shortProposal);
  const purposeCheck = result.checks.find((c) => c.id === 'purpose-length-format');
  assert.equal(purposeCheck?.status, 'fail');
});
