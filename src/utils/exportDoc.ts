import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { ThesisProposal } from '../types';

export function buildProposalMarkdown(proposal: ThesisProposal): string {
  const lines = [
    `# ${proposal.college} ${proposal.cohort}《开题报告》`,
    '',
    `**论文题目**：${proposal.title}`,
    proposal.studentName ? `**学生姓名**：${proposal.studentName}` : '',
    proposal.studentId ? `**学号**：${proposal.studentId}` : '',
    proposal.major ? `**专业**：${proposal.major}` : '',
    proposal.advisorName ? `**指导教师**：${proposal.advisorName}` : '',
    '',
    '---',
    '',
    '## 一、选题的目的和意义',
    '',
    proposal.purposeAndSignificance.trim(),
    '',
    '## 二、国内外研究现状',
    '',
    proposal.researchStatus.trim(),
    '',
    '## 三、研究内容',
    '',
    proposal.researchContent.trim(),
    '',
    '## 四、研究方法与手段、实施方案、进度安排及预期效果',
    '',
    proposal.methodsAndPlan.trim(),
    '',
    '## 五、参考文献',
    '',
    proposal.references.trim(),
    '',
    '## 六、其他材料',
    '',
    proposal.otherMaterials.trim() || '无',
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  return lines.join('\n');
}

function makeParagraphsFromMultiline(text: string, fontSizeHalfPt = 21, boldLeadings: string[] = []): Paragraph[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return [
      new Paragraph({
        children: [new TextRun({ text: ' ', font: 'SimSun', size: fontSizeHalfPt })],
      }),
    ];
  }

  return lines.map((line) => {
    const matchedHeading = boldLeadings.find((prefix) => line.startsWith(prefix));
    const isNumberedPoint = /^[一二三四五六七八九十]+[、.．]/.test(line);
    const shouldBoldWholeLine = Boolean(matchedHeading && line.length <= matchedHeading.length + 2) || isNumberedPoint;

    return new Paragraph({
      spacing: { line: 340, before: 40, after: 80 },
      indent: shouldBoldWholeLine || /^\[\d+\]/.test(line) ? undefined : { firstLine: 420 },
      children: [
        new TextRun({
          text: line,
          font: shouldBoldWholeLine ? 'SimHei' : 'SimSun',
          bold: shouldBoldWholeLine,
          size: fontSizeHalfPt,
        }),
      ],
    });
  });
}

function makeFormRow(label: string, contentParagraphs: Paragraph[]): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 100, type: WidthType.PERCENTAGE },
        margins: { top: 140, bottom: 140, left: 180, right: 180 },
        children: [
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: `${label}：`,
                font: 'SimHei',
                bold: true,
                size: 22,
              }),
            ],
          }),
          ...contentParagraphs,
        ],
      }),
    ],
  });
}

export async function generateProposalDocxBlob(proposal: ThesisProposal): Promise<Blob> {
  const tableBorder = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '333333',
  };

  const infoMetaParts = [
    proposal.studentName ? `学生姓名：${proposal.studentName}` : '学生姓名：____________',
    proposal.studentId ? `学号：${proposal.studentId}` : '学号：____________',
    proposal.major ? `专业：${proposal.major}` : '专业：____________',
    proposal.advisorName ? `指导教师：${proposal.advisorName}` : '指导教师：____________',
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134,
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: `${proposal.college} ${proposal.cohort}《开题报告》`,
                font: 'SimHei',
                bold: true,
                size: 32,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 220 },
            children: [
              new TextRun({
                text: infoMetaParts.join('    '),
                font: 'SimSun',
                size: 21,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: tableBorder,
              bottom: tableBorder,
              left: tableBorder,
              right: tableBorder,
              insideHorizontal: tableBorder,
              insideVertical: tableBorder,
            },
            rows: [
              makeFormRow('论文题目', [
                new Paragraph({
                  spacing: { line: 340, before: 20, after: 40 },
                  children: [
                    new TextRun({
                      text: proposal.title,
                      font: 'SimHei',
                      bold: true,
                      size: 24,
                    }),
                  ],
                }),
              ]),
              makeFormRow(
                '选题的目的和意义',
                makeParagraphsFromMultiline(proposal.purposeAndSignificance, 21, ['选题的目的：', '选题的意义：'])
              ),
              makeFormRow(
                '国内外研究现状',
                makeParagraphsFromMultiline(proposal.researchStatus, 21, ['国内研究现状：', '国外研究现状：'])
              ),
              makeFormRow('研究内容', makeParagraphsFromMultiline(proposal.researchContent, 21)),
              makeFormRow(
                '研究方法与手段、实施方案、进度安排及预期效果',
                makeParagraphsFromMultiline(proposal.methodsAndPlan, 21, [
                  '研究方法与手段：',
                  '实施方案：',
                  '进度安排：',
                  '预期效果：',
                ])
              ),
              makeFormRow('参考文献', makeParagraphsFromMultiline(proposal.references, 20)),
              makeFormRow('其他材料', makeParagraphsFromMultiline(proposal.otherMaterials || '无', 21)),
              makeFormRow('指导教师意见', [
                new Paragraph({
                  spacing: { before: 80, after: 480 },
                  children: [
                    new TextRun({
                      text: '（由指导教师根据学生毕业设计实际情况填写，不少于 50 字）',
                      font: 'SimSun',
                      size: 20,
                      color: '777777',
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: '指导教师签名：______________    日期：2026 年 ____ 月 ____ 日',
                      font: 'SimSun',
                      size: 21,
                    }),
                  ],
                }),
              ]),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}
