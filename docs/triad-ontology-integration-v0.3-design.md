# 三联体本体集成设计 v0.3 —— 指针

本设计的**主文档**在 OntoCore 库(本体契约归属方):

> `OntoCore/docs/triad-ontology-integration-v0.3-design.md`

要点(详见主文档):
- 拓扑:智能体面统一经 AgentHub,数据面(本体实体引用/内容)直连 OntoCore;一份契约两种消费。
- 这就是已建成的 v0.2.0 拓扑,v0.3 是补齐:实体 Resolve API、OntoCore 智能体纳入 AgentHub 统一注册表、SignalHub 文档/角色用本体、以及安全地基(修 CBAC 对 REST 失效)。
- 分阶段 P0(CBAC 修复)→ P1(数据面·实体引用)→ P2(智能体面·统一注册)→ P3(深化)。
