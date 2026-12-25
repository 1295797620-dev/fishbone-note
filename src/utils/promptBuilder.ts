import type { FishboneSessionData } from '../types/fishbone';

export function buildSummaryPrompt(data: FishboneSessionData): string {
  const totalNotes = data.stages.reduce((sum, stage) => sum + stage.items.length, 0);

  const stageBlocks = data.stages
    .map((stage, index) => {
      const header = `### ${index + 1}. ${stage.title}（${stage.items.length} 条）`;
      if (stage.items.length === 0) {
        return `${header}\n- （本阶段暂未记录具体要点）`;
      }
      const bullets = stage.items
        .map((item) => {
          const normalized = item.text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .join(' ');
          return `- ${normalized}`;
        })
        .join('\n');
      return `${header}\n${bullets}`;
    })
    .join('\n\n');

  return [
    `请你作为资深项目架构师与技术顾问，基于以下我在本次讨论中通过「鱼骨图（${data.projectTitle}）」整理出的结构化要点（共 ${data.stages.length} 个阶段、${totalNotes} 条核心灵感），为我生成一份清晰、可落地的项目总结报告。`,
    '',
    '## 鱼骨图结构化记录',
    '',
    stageBlocks,
    '',
    '## 请按以下结构输出总结',
    '1. **项目核心目标与关键共识**：用简明语言概括当前讨论已确定的核心方向。',
    '2. **分阶段要点梳理与逻辑衔接**：逐一整合上述各阶段要点，去重归类，补齐阶段间的依赖关系。',
    '3. **潜在盲点、风险与待确认问题**：指出当前记录中尚缺失的环节、隐含风险或需要进一步决策的分歧点。',
    '4. **下一步行动清单（Action Items）**：按优先级列出 3–5 条具体、可立即执行的后续任务。',
  ].join('\n');
}
