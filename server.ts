import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { GoogleGenAI, Type, Part } from '@google/genai';
import { resolveDocumentMimeType, WORKSPACE_DOC_MAP } from './src/server/mimeUtils';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const INLINE_SIZE_LIMIT_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 45 * 1024 * 1024;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('服务端未检测到 GEMINI_API_KEY 环境变量，请在 Settings > Secrets 面板配置后再试。');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ResolvedDocumentInput {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}

async function resolveInputDocument(req: Request): Promise<ResolvedDocumentInput> {
  if (req.file) {
    const mimeType = resolveDocumentMimeType(req.file.originalname, req.file.mimetype);
    if (!mimeType) {
      throw new Error('仅支持上传 PDF (.pdf)、Word (.docx)、Excel (.xlsx) 或 PowerPoint (.pptx) 文档。');
    }
    return {
      buffer: req.file.buffer,
      mimeType,
      fileName: req.file.originalname,
    };
  }

  const rawDocId: unknown = req.body?.workspaceDocId;
  if (rawDocId === 'requirements' || rawDocId === 'taskbook') {
    const entry = WORKSPACE_DOC_MAP[rawDocId];
    const absPath = path.resolve(process.cwd(), entry.relativePath);
    const buffer = await fs.readFile(absPath);
    return {
      buffer,
      mimeType: entry.mimeType,
      fileName: entry.displayName,
    };
  }

  throw new Error('请上传文档（PDF/DOCX/XLSX/PPTX）或选择一个已关联的参考文件。');
}

async function withDocumentPart<T>(
  ai: GoogleGenAI,
  doc: ResolvedDocumentInput,
  fn: (part: Part) => Promise<T>
): Promise<T> {
  if (doc.buffer.byteLength <= INLINE_SIZE_LIMIT_BYTES) {
    const inlinePart: Part = {
      inlineData: {
        mimeType: doc.mimeType,
        data: doc.buffer.toString('base64'),
      },
    };
    return fn(inlinePart);
  }

  const blob = new Blob([new Uint8Array(doc.buffer)], { type: doc.mimeType });
  const uploaded = await ai.files.upload({
    file: blob,
    config: {
      mimeType: doc.mimeType,
      displayName: doc.fileName,
    },
  });

  try {
    const filePart: Part = {
      fileData: {
        fileUri: uploaded.uri ?? '',
        mimeType: uploaded.mimeType ?? doc.mimeType,
      },
    };
    return await fn(filePart);
  } finally {
    if (uploaded.name) {
      await ai.files.delete({ name: uploaded.name }).catch(() => undefined);
    }
  }
}

function formatApiError(error: unknown): { status: number; message: string } {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: errMsg };
  }
  if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API 鉴权失败，请在 Settings > Secrets 面板检查您的 GEMINI_API_KEY 配置。',
    };
  }
  if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
    return {
      status: 429,
      message: '当前 API 配额已达上限，请稍后重试或在 Settings > Secrets 中切换已启用计费的密钥。',
    };
  }
  if (errMsg.includes('仅支持上传') || errMsg.includes('请上传文档') || errMsg.includes('不能为空')) {
    return { status: 400, message: errMsg };
  }
  return { status: 500, message: errMsg || '文档解析服务调用失败，请稍后重试。' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES },
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  app.post('/api/documents/summarize', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const doc = await resolveInputDocument(req);
      const ai = createGeminiClient();

      const structured = await withDocumentPart(ai, doc, async (docPart) => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              docPart,
              {
                text: `请仔细阅读这份文档（文件名：${doc.fileName}），严格依据文档原文内容进行中文结构化解析。提取文档标题、文档类型、核心摘要、关键要求条目、时间进度节点（若无明确时间则输出空数组）、格式与引用规范、以及面向本科毕业论文开题报告撰写的具体落实建议。请勿编造文档中不存在的条款。`,
              },
            ],
          },
          config: {
            systemInstruction:
              '你是严谨的高校计算机与软件工程本科毕业论文写作顾问。所有提取内容必须严格忠实于用户上传的文档原文，使用清晰、规范的中文学术表达。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                documentTitle: { type: Type.STRING, description: '文档标题或主题名称' },
                documentType: { type: Type.STRING, description: '文档类别，如开题规范、任务书、参考文献、实验记录等' },
                executiveSummary: { type: Type.STRING, description: '150-250字的核心内容概览' },
                keyRequirements: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '文档中的核心任务、指标或硬性要求列表',
                },
                timelineMilestones: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      period: { type: Type.STRING },
                      task: { type: Type.STRING },
                    },
                  },
                  description: '文档中包含的时间节点与阶段任务',
                },
                formattingRules: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '字数限制、格式要求、参考文献规范等细则',
                },
                actionableSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '落实到开题报告撰写与后续实验中的具体建议',
                },
              },
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('模型未返回有效解析内容，请重试。');
        }
        return JSON.parse(rawText);
      });

      res.json({
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        summary: structured,
      });
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/documents/ask', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question) {
        res.status(400).json({ error: '请输入需要咨询的问题（不能为空）。' });
        return;
      }

      const doc = await resolveInputDocument(req);
      const ai = createGeminiClient();
      const proposalExcerpt = typeof req.body?.proposalContext === 'string' ? req.body.proposalContext.slice(0, 6000) : '';

      const answer = await withDocumentPart(ai, doc, async (docPart) => {
        const promptLines = [
          `请严格基于上传文档（${doc.fileName}）回答以下问题：`,
          question,
          proposalExcerpt ? `\n当前开题报告上下文参考：\n${proposalExcerpt}` : '',
          '\n要求：先直接给出明确结论，再逐条引用文档依据；如文档中未提及某项细节，请如实说明。',
        ];

        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [docPart, { text: promptLines.join('\n') }],
          },
          config: {
            systemInstruction:
              '你是高校毕业论文开题报告文档分析助手。回答需紧扣上传文件内容，条理清晰、克制准确，禁止臆测。',
          },
        });

        return (response.text ?? '').trim();
      });

      if (!answer) {
        throw new Error('模型未返回回答，请重试。');
      }

      res.json({
        fileName: doc.fileName,
        answer,
      });
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/documents/polish-section', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const sectionLabel = typeof req.body?.sectionLabel === 'string' ? req.body.sectionLabel.trim() : '';
      const currentText = typeof req.body?.currentText === 'string' ? req.body.currentText.trim() : '';
      const instruction = typeof req.body?.instruction === 'string' ? req.body.instruction.trim() : '';

      if (!sectionLabel || !currentText) {
        res.status(400).json({ error: '请提供待润色的章节名称与当前正文内容。' });
        return;
      }

      const doc = await resolveInputDocument(req);
      const ai = createGeminiClient();

      const polishedText = await withDocumentPart(ai, doc, async (docPart) => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              docPart,
              {
                text: `请结合这份参考文档（${doc.fileName}）的具体规范，对本科毕业论文开题报告中的“${sectionLabel}”章节进行学术润色或定向改写。\n\n用户改写要求：${instruction || '在不删减关键技术细节与字数下限的前提下，优化学术表述逻辑、语句通顺度与与文档要求的契合度，保留所有规定的固定小标题格式（如“选题的目的：”“国内研究现状：”“一.”等）。'}\n\n当前正文：\n${currentText}\n\n请直接输出润色后的完整纯文本正文（不要包裹 Markdown 代码块，不要附加寒暄说明），以便用户一键替换到开题报告中。`,
              },
            ],
          },
          config: {
            systemInstruction:
              '你是高校计算机与软件学院毕业论文学术润色专家。输出必须严格保留学院开题报告规定的固定段落小标题格式、保证字数达标、语言客观规范，且严禁复制任务书中的指导性参考文献。',
          },
        });
        return (response.text ?? '').trim();
      });

      if (!polishedText) {
        throw new Error('润色结果为空，请稍后重试。');
      }

      res.json({
        fileName: doc.fileName,
        polishedText,
      });
    } catch (error) {
      const { status, message } = formatApiError(error);
      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
