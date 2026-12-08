import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDocumentMimeType } from './mimeUtils';

test('resolves standard MIME types for pdf, docx, xlsx, and pptx files', () => {
  assert.equal(resolveDocumentMimeType('report.pdf'), 'application/pdf');
  assert.equal(
    resolveDocumentMimeType('draft.docx', 'application/octet-stream'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  assert.equal(
    resolveDocumentMimeType('metrics.xlsx'),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  assert.equal(
    resolveDocumentMimeType('defense.pptx'),
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  );
  assert.equal(resolveDocumentMimeType('malware.exe', 'application/x-msdownload'), null);
});
