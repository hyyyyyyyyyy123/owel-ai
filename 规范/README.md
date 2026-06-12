# AI 情报站 — 交付包说明

| 文件 | 作用 |
|---|---|
| DESIGN.md | 视觉宪法: tokens / 组件规格 / 热点区设计 / 禁止事项 |
| DEVELOPMENT.md | 工程宪法: 契约 / 规范 / 热点算法产品定义 / 任务拆解 T1-T8 / DeepSeek 指令模板 |
| db/schema.sql | 建表(PostgreSQL 16 + pgvector) |
| backend/ | FastAPI 脚手架: 抓取→富化→聚簇→热度 全流水线 + API |
| backend/app/prompts.py | DeepSeek 加工 Prompt(enrich / cluster_title / weekly / 修复重试) |
| backend/app/pipeline/heat.py | 热点热度算法(公式与状态机见文件头 docstring) |
| frontend/ | tailwind tokens + 签名组件 HotZone 参考实现(其余组件由 AI 按 DESIGN.md 生成) |

## 使用方式
1. 把整个目录作为仓库初始化提交
2. 按 DEVELOPMENT.md 第 8 节模板 + 第 9 节顺序, 逐任务投喂 DeepSeek
3. 每个任务按 DoD 验收后再继续
