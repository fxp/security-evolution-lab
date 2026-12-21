# Archipelago Plugin Platform

群岛把**信号模拟器、时间推进、环境边界和独立裁判**作为平台能力。贡献者提交攻击插件、防御插件或自治 Agent；插件只能看到 manifest 声明的当前信号，只能发出平台定义的动作。

## 贡献结构

```text
plugins/contrib/my-plugin/
├── manifest.json
└── plugin.js
```

`manifest.json` 必须符合 [`plugin-schema.json`](plugin-schema.json)，并声明：

- `kind`: `attack`、`defense` 或 `agent`
- `simulators`: 依赖哪些平台信号
- `permissions.read_signals`: 可读取的信号
- `permissions.emit_actions`: 可发出的动作
- `limits`: 单步超时、插件状态大小和最大动作数

## 最小插件

```js
module.exports = {
  step(ctx) {
    const em = Number(ctx.signals.electromagnetic || 0);
    return {
      observation: { score: Math.abs(em) },
      actions: [{
        type: "mask",
        channel: "electromagnetic",
        strength: 0.1,
        duration_ms: 8
      }],
      state: { last_score: Math.abs(em) }
    };
  }
};
```

`ctx` 只包含：

- 当前 `signals`
- 最近最多 16 条公开 `history`
- 插件自己的 `state`
- `metadata.tick`、模拟器名称和数据分组
- 本插件的 capabilities

它不包含隐藏真相、秘密标签、裁判状态、未来时间、文件系统、网络或进程句柄。

## 本地校验与回放

```sh
python3 plugin_registry.py
node plugin_runner.cjs --manifest plugins/examples/attack-near-field-probe/manifest.json
node plugin_runner.cjs --manifest plugins/examples/defense-adaptive-mask/manifest.json
node plugin_runner.cjs --manifest plugins/examples/agent-cross-signal-guardian/manifest.json
node plugin_smoke_test.cjs
python3 build.py
```

`plugin_registry.py` 采用 fail-closed 规则。入口路径、权限、信号、动作、资源上限和静态逃逸模式任一不通过，插件不会进入 `plugin-registry.json`。

`plugin_runner.cjs` 使用 Node VM 沙箱运行 `step(ctx)`，并在回放前检查动作类型、权限、动作数量、有限数值和状态大小。需要网络、文件系统、原生求解器或裁判数据的插件必须走人工评审，不能直接进入自动演化。

## 平台信号

完整定义见 [`signal-simulator-contract.json`](signal-simulator-contract.json)：

`electromagnetic`、`thermal`、`acoustic`、`vibration`、`optical`、`timing`、`power`。

平台后续可以把这些信号映射到 MuJoCo、FDTD、热模型、真实 openEMS、测量数据或其他 HELICS federate；插件接口不随具体求解器改变。插件的贡献结果必须在已见和未见材料、拓扑、攻击策略上重新盲测。
