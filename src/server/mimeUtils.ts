import path from 'path';

export const ALLOWED_DOCUMENT_MIMES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export const SUPPORTED_MIME_SET = new Set(Object.values(ALLOWED_DOCUMENT_MIMES));

export function resolveDocumentMimeType(filename: string, providedMime?: string): string | null {
  const ext = path.extname(filename).toLowerCase();
  if (ext in ALLOWED_DOCUMENT_MIMES) {
    return ALLOWED_DOCUMENT_MIMES[ext];
  }
  if (providedMime && SUPPORTED_MIME_SET.has(providedMime)) {
    return providedMime;
  }
  return null;
}

export const WORKSPACE_DOC_MAP: Record<'requirements' | 'taskbook', { relativePath: string; displayName: string; mimeType: string }> = {
  requirements: {
    relativePath: 'public/assets/aistudio/2027________________341dcbfb.pdf',
    displayName: '2027届本科毕业论文《开题报告》要求.pdf',
    mimeType: 'application/pdf',
  },
  taskbook: {
    relativePath: 'public/assets/aistudio/2027___________a44f914b.pdf',
    displayName: '2027届本科毕业论文任务书.pdf',
    mimeType: 'application/pdf',
  },
};
