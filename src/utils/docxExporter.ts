import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { AiReportResult, FishboneSessionData } from '../types/fishbone';
import { getSessionDisplayLabel } from './session';

const FONT_FAMILY = 'Microsoft YaHei';
const COLOR_PRIMARY = '231942';
const COLOR_ACCENT = '0284C7';
const COLOR_PINK = 'E11D48';
const COLOR_MUTED = '64748B';
const COLOR_TEXT = '1E293B';
const COLOR_BORDER = 'CBD5E1';

function formatDateTag(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function createSectionHeading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 140 },
    border: {
      bottom: {
        color: COLOR_ACCENT,
        style: BorderStyle.SINGLE,
        size: 6,
        space: 4,
      },
    },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 28, // 14pt
        color: COLOR_PRIMARY,
        font: FONT_FAMILY,
      }),
    ],
  });
}

function createTableHeaderCell(text: string, widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: {
      type: ShadingType.CLEAR,
      fill: COLOR_PRIMARY,
    },
    margins: { top: 100, bottom: 100, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: true,
            size: 20, // 10pt
            color: 'FFFFFF',
            font: FONT_FAMILY,
          }),
        ],
      }),
    ],
  });
}

function createTableBodyCell(
  paragraphs: Paragraph[],
  widthPct: number,
  shaded: boolean,
): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: shaded
      ? { type: ShadingType.CLEAR, fill: 'F8FAFC' }
      : undefined,
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    children: paragraphs,
  });
}

function createHighlightQuoteBlock(
  stageTitle: string,
  quote: string,
  insight: string,
): Paragraph[] {
  const blocks: Paragraph[] = [
    new Paragraph({
      spacing: { before: 140, after: insight ? 60 : 120 },
      indent: { left: 220, right: 140 },
      shading: {
        type: ShadingType.CLEAR,
        fill: 'FEF9C3',
      },
      border: {
        left: {
          color: COLOR_PINK,
          style: BorderStyle.SINGLE,
          size: 24,
          space: 10,
        },
        top: { color: 'FDE047', style: BorderStyle.SINGLE, size: 4, space: 4 },
        bottom: { color: 'FDE047', style: BorderStyle.SINGLE, size: 4, space: 4 },
        right: { color: 'FDE047', style: BorderStyle.SINGLE, size: 4, space: 4 },
      },
      children: [
        new TextRun({
          text: `【${stageTitle}】`,
          bold: true,
          size: 20,
          color: COLOR_PINK,
          font: FONT_FAMILY,
        }),
        new TextRun({
          text: `“${quote}”`,
          italics: true,
          size: 21,
          color: COLOR_PRIMARY,
          font: FONT_FAMILY,
        }),
      ],
    }),
  ];

  if (insight) {
    blocks.push(
      new Paragraph({
        spacing: { before: 20, after: 140 },
        indent: { left: 320 },
        children: [
          new TextRun({
            text: '解读与建议：',
            bold: true,
            size: 20,
            color: COLOR_ACCENT,
            font: FONT_FAMILY,
          }),
          new TextRun({
            text: insight,
            size: 20,
            color: COLOR_TEXT,
            font: FONT_FAMILY,
          }),
        ],
      }),
    );
  }

  return blocks;
}

export async function exportReportToDocx(
  report: AiReportResult,
  sessionData: FishboneSessionData,
): Promise<string> {
  const dateStr = formatDateTag();
  const totalUserNotes = sessionData.stages.reduce(
    (sum, s) => sum + s.items.length,
    0,
  );

  // Merge AI stage conclusions with fallback from fishbone stages if AI omitted any
  const stageRowsData =
    report.stageConclusions.length > 0
      ? report.stageConclusions
      : sessionData.stages.map((s) => ({
          stageTitle: s.title,
          summary:
            s.items.length > 0
              ? `本阶段共记录 ${s.items.length} 条关键划词要点`
              : '待补充具体结论',
          keyPoints: s.items.map((item) => item.text),
        }));

  // Ensure every user Ctrl-captured quote appears in the highlighted section
  const mergedHighlights = [...report.highlightedInsights];
  const existingQuoteNorms = new Set(
    mergedHighlights.map((h) => h.quote.replace(/\s+/g, '').toLowerCase()),
  );

  for (const stage of sessionData.stages) {
    for (const item of stage.items) {
      const norm = item.text.replace(/\s+/g, '').toLowerCase();
      if (!existingQuoteNorms.has(norm)) {
        mergedHighlights.push({
          stageTitle: stage.title,
          quote: item.text,
          insight: '（用户通过 Ctrl 划词标记的原始重点记录）',
        });
        existingQuoteNorms.add(norm);
      }
    }
  }

  const stageSummaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          createTableHeaderCell('序号', 8),
          createTableHeaderCell('项目阶段', 20),
          createTableHeaderCell('核心结论', 32),
          createTableHeaderCell('关键要点', 40),
        ],
      }),
      ...stageRowsData.map((stage, idx) => {
        const shaded = idx % 2 === 1;
        const pointParagraphs =
          stage.keyPoints.length > 0
            ? stage.keyPoints.map(
                (pt) =>
                  new Paragraph({
                    spacing: { after: 40 },
                    children: [
                      new TextRun({
                        text: `• ${pt}`,
                        size: 19,
                        color: COLOR_TEXT,
                        font: FONT_FAMILY,
                      }),
                    ],
                  }),
              )
            : [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: '—',
                      size: 19,
                      color: COLOR_MUTED,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ];

        return new TableRow({
          children: [
            createTableBodyCell(
              [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: String(idx + 1),
                      bold: true,
                      size: 20,
                      color: COLOR_PRIMARY,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              8,
              shaded,
            ),
            createTableBodyCell(
              [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: stage.stageTitle,
                      bold: true,
                      size: 20,
                      color: COLOR_PRIMARY,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              20,
              shaded,
            ),
            createTableBodyCell(
              [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: stage.summary || '—',
                      size: 19,
                      color: COLOR_TEXT,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              32,
              shaded,
            ),
            createTableBodyCell(pointParagraphs, 40, shaded),
          ],
        });
      }),
    ],
  });

  const actionPlanTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          createTableHeaderCell('优先级', 12),
          createTableHeaderCell('行动任务', 42),
          createTableHeaderCell('阶段 / 归属', 20),
          createTableHeaderCell('预期交付物', 26),
        ],
      }),
      ...(report.actionPlan.length > 0
        ? report.actionPlan
        : [
            {
              priority: 'P1',
              task: '结合本报告评审结果，确认各阶段关键里程碑与资源排期',
              stageOrOwner: '项目整体',
              deliverable: '评审纪要与排期表',
            },
          ]
      ).map((item, idx) => {
        const shaded = idx % 2 === 1;
        const prioColor = item.priority.toUpperCase().includes('P0')
          ? COLOR_PINK
          : item.priority.toUpperCase().includes('P1')
            ? COLOR_ACCENT
            : COLOR_MUTED;
        return new TableRow({
          children: [
            createTableBodyCell(
              [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: item.priority,
                      bold: true,
                      size: 20,
                      color: prioColor,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              12,
              shaded,
            ),
            createTableBodyCell(
              [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: item.task,
                      size: 19,
                      color: COLOR_TEXT,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              42,
              shaded,
            ),
            createTableBodyCell(
              [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: item.stageOrOwner,
                      size: 19,
                      color: COLOR_PRIMARY,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              20,
              shaded,
            ),
            createTableBodyCell(
              [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: item.deliverable,
                      size: 19,
                      color: COLOR_TEXT,
                      font: FONT_FAMILY,
                    }),
                  ],
                }),
              ],
              26,
              shaded,
            ),
          ],
        });
      }),
    ],
  });

  const highlightChildren: Paragraph[] =
    mergedHighlights.length > 0
      ? mergedHighlights.flatMap((h) =>
          createHighlightQuoteBlock(h.stageTitle, h.quote, h.insight),
        )
      : [
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: '本次讨论暂未通过 Ctrl 划词标记特定原句。',
                size: 20,
                color: COLOR_MUTED,
                font: FONT_FAMILY,
              }),
            ],
          }),
        ];

  const doc = new Document({
    creator: 'Fishbone Note Chrome Extension',
    title: report.reportTitle,
    description: 'Generated by Fishbone Note Phase 2',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 }, // ~2cm margins
          },
        },
        children: [
          // H1 Report Title
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.LEFT,
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: report.reportTitle,
                bold: true,
                size: 38, // 19pt
                color: COLOR_PRIMARY,
                font: FONT_FAMILY,
              }),
            ],
          }),
          // Metadata Subtitle
          new Paragraph({
            spacing: { after: 260 },
            border: {
              bottom: {
                color: COLOR_BORDER,
                style: BorderStyle.SINGLE,
                size: 6,
                space: 8,
              },
            },
            children: [
              new TextRun({
                text: `生成日期：${dateStr}   |   会话来源：${getSessionDisplayLabel(sessionData.sessionKey)}   |   鱼骨阶段：${sessionData.stages.length} 个   |   重点划词：${totalUserNotes} 条`,
                size: 18,
                color: COLOR_MUTED,
                font: FONT_FAMILY,
              }),
            ],
          }),

          // Section 1: Background & Goals
          createSectionHeading('一、项目背景与目标'),
          ...report.backgroundAndGoals.map(
            (para) =>
              new Paragraph({
                spacing: { after: 120, line: 340 },
                children: [
                  new TextRun({
                    text: para,
                    size: 21, // 10.5pt
                    color: COLOR_TEXT,
                    font: FONT_FAMILY,
                  }),
                ],
              }),
          ),

          // Section 2: Stage Conclusions Table
          createSectionHeading('二、各阶段核心结论汇总'),
          stageSummaryTable,

          // Section 3: Highlighted User Quotes & Insights
          createSectionHeading('三、用户重点标记的灵感与建议汇总'),
          ...highlightChildren,

          // Section 4: Action Plan
          createSectionHeading('四、下一步行动计划（Action Plan）'),
          actionPlanTable,

          // Footer signature
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 320 },
            children: [
              new TextRun({
                text: 'Generated by Fishbone Note · 鱼骨图灵感与总结助手',
                italics: true,
                size: 16,
                color: COLOR_MUTED,
                font: FONT_FAMILY,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `项目总结_${dateStr}.docx`;
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 5000);

  return fileName;
}
