# 2. System Architecture

```text
React UI
├─ Editor
├─ Experience View
├─ Node Graph
├─ Performance Controls
├─ History Manager
└─ Debug Panels
        │
        ▼
Application State (Zustand)
        │
        ▼
Simulation Core
├─ Geometry Engine
├─ Movement / Collision
├─ Acoustic Path Solver
├─ History Influence Resolver
└─ Visualization Data Builder
        │
        ▼
Audio Engine Facade
        │
        ▼
AudioWorklet
├─ Virtual Microphone Input
├─ Synth Graph Runtime
├─ Feedback Delay Runtime
├─ Speaker Output Buses
├─ Listener Ear Renderer
├─ Limiter / Safety
└─ Metering
```

## スレッド分離
Main Thread: React, PixiJS, editor, low-rate simulation state.
AudioWorklet: block audio, graph runtime, delays, speaker buses, ear renderer, limiter.
Worker候補: ZIP生成、履歴圧縮、セッション混合、ヒートマップ。

## 更新レート
- Audio: AudioWorklet block
- Movement: 60Hz
- Body history: 10Hz
- Acoustic path parameters: 30〜60Hz
- UI meter: 20〜30Hz
- Autosave: debounce 1〜5秒

## 重要境界
- UIはAudioNodeへ直接アクセスしない
- AudioEngineFacade経由
- AudioWorkletへ送る状態はserializable
- AudioWorklet内で不要なallocationを避ける
- React stateを音声周期で更新しない

## エラー方針
- Worklet例外を構造化通知
- 異常経路だけ停止可能
- マスター出力は常にLimiter経由
- Emergency Stopは常時利用可能
