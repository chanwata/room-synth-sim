# 7. Repository Structure

```text
room-synth-sim/
├─ AGENTS.md
├─ README.md
├─ package.json
├─ src/
│  ├─ app/
│  ├─ domain/{room,entities,graph,history,sessions,project}/
│  ├─ simulation/{geometry,collision,movement,acoustics,behavior}/
│  ├─ audio/{facade,worklet,compiler,protocol}/
│  ├─ editor/{canvas,tools,inspector,commands}/
│  ├─ experience/{listening,analysis,controls}/
│  ├─ graph-editor/
│  ├─ performance-ui/
│  ├─ history-ui/
│  ├─ project-io/{indexeddb,package,autosave}/
│  ├─ store/
│  ├─ workers/
│  └─ utils/
├─ tests/{unit,integration,audio,e2e,fixtures}/
├─ docs/{specification,decisions}/
└─ scripts/
```

依存ルール:
- domainはReactへ依存しない
- simulationはUIへ依存しない
- audio/workletはReactへ依存しない
- editorはdomain commandを通じて変更
- project-ioはdomain modelをserialize
