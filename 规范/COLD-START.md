# COLD-START.md — 热度系统冷启动参数记录

> 出产品报告时必须明确写入此表。参数恢复至生产值后本文件归档。

| 参数 | 生产值 | 当前值 | 文件:行 |
|---|---|---|---|
| ENTER_HEAT | 2.5 | 0.5 | heat.py:39 |
| MIN_SOURCES | 3 | 2 | heat.py:41 |
| MAX_PINNED | 3 | 5 | heat.py:43 |
| CLUSTER_THRESHOLD | 0.82 | 0.68 | cluster.py:19 |

**恢复条件**：有效产出源 ≥30、多源簇日均 ≥3 个时逐项恢复。
