# Archipelago 研究推进记录

## 本轮问题

在已有 HELICS 全量烟测、多模型策略修复和未见环境盲测的基础上，如何让实验结果更容易复核和重放。选择证据清单作为本轮主线，因为它不依赖尚未安装的 openEMS，也不需要把合成读数解释成真实设备结论。

## 任务状态

| ID | 任务 | 状态 | 证据 |
| --- | --- | --- | --- |
| R0 | 检查 HELICS 与跨环境结果 | supported | `helics-all-environment-results.json`、`cross-environment-multi-model-results.json` |
| R1 | 设计可重放的证据清单 | supported | `research_evidence_manifest.py` |
| I1 | 生成带哈希、模型、策略、分组和限制的清单 | supported | `research-evidence-manifest.json` |
| I2 | 接入页面并运行构建检查 | supported | `python3 build.py`、`node --check panel.js` |
| R2 | 真实求解器和硬件校准 | blocked | openEMS 与测量数据仍不可用 |

## 实现选择

清单采用 fail-closed 规则。输入文件缺失、状态未通过、模型交叉验证不足、盲测分组不完整或有失败指标时，脚本退出并给出原因。清单记录两个输入结果文件的 SHA-256，因此页面展示的实验结论可以追溯到具体存档。

## 验证

```sh
python3 research_evidence_manifest.py
python3 build.py
node --check panel.js
node cross_env_blind_multi_model.cjs
```

当前清单记录 12,000 个 HELICS 环境、3 个有效修复模型和 1,248 对未见环境盲测。盲测指标属于声明式合成机制，不能替代真实材料、拓扑、探头、攻击设备或硬件在环验证。

## Claude Code 运行记录

本轮通过 Magpie 的 `auto/glm-5.4` 启动了两次 Claude Code 批处理。两次会话都在长时间工具检查阶段没有返回完成报告，第二次只生成了临时检查脚本，已收回。最终代码由主工作流依据同一验收标准完成，并经过上述命令独立验证。
