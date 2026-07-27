# Room Synth 2D Simulator — Codex実装パック

## 目的
2D空間内を演奏者または聴者として移動し、その身体位置・向き・遮蔽・音響経路に応じた聴取体験を、ゲームのように体験できるブラウザアプリを構築する。

このアプリは単なる音響可視化ツールではない。音、空間、身体、演奏、過去の履歴が相互作用し、過去の痕跡が現在と未来の音場へ作用する「部屋＝楽器」のシミュレーション基盤である。

## 対象
- OS: macOS
- Browser: Google Chrome
- 将来: Tauriによるデスクトップ化
- 実装言語: TypeScript
- UI: React + Vite
- 音響: Web Audio API + AudioWorklet
- 2D描画: PixiJS
- 状態管理: Zustand
- ノードグラフ: React Flow系
- 保存: IndexedDB + ZIP作品パッケージ
- Test: Vitest + Playwright

## 読む順番
1. `01_PRODUCT_SPEC.md`
2. `02_ARCHITECTURE.md`
3. `03_DATA_MODEL.md`
4. `04_AUDIO_ENGINE.md`
5. `05_UI_UX.md`
6. `06_HISTORY_MODEL.md`
7. `07_REPO_STRUCTURE.md`
8. `08_MILESTONES.md`
9. `09_ACCEPTANCE_TESTS.md`
10. `10_CODEX_MASTER_PROMPT.md`

## 開発原則
- 音声処理をUIから完全分離する
- AudioWorklet内でリアルタイム処理する
- 再帰接続は専用ノードを経由した場合のみ許可する
- 視覚表現より先に、音響と状態遷移の正しさを保証する
- 解析モードと聴取モードを分離する
- 履歴は音・空間・演奏・身体の4レイヤーで独立保存する
- ライブ現在は巻き戻さない
- 過去から再開する場合は新しい分岐セッションを生成する
- 暴走防止と緊急停止を最初から実装する
# 1. Product Specification

## 1.1 概要
2D音場上に、任意形状の部屋、スピーカー、仮想マイク、演奏者、聴者を配置する。ユーザーは演奏者または聴者として空間内を移動し、その身体の左右耳位置で計算された音をPCから聴取する。

用途は以下の二つを統合する。
1. 音響・配置・再帰システムを設計する編集ツール
2. その空間を身体として移動し、聴取する体験アプリ

さらに、過去セッションの音・位置・演奏・身体履歴を現在へ作用させる。

## 1.2 思想的要件
- 音を完成物ではなく、身体・場・装置・判断の関係として扱う
- 過去の痕跡を単純再生せず、現在の発生条件を偏らせる
- 観察・聴取・移動が場の状態を書き換える
- 演奏者と聴者を固定的な役割にしない
- アートとテクノロジーの相互更新を可能にする
- 魔術的体験とデバッグ可能性を両立する

## 1.3 動作環境
- macOS
- Google Chrome 最新安定版
- オフライン動作可能
- 初期版はブラウザアプリ
- 将来Tauri化可能な構成

## 1.4 モード
### Edit Mode
部屋・壁・スピーカー・マイク・人物の配置、数値編集、グリッド、JSON編集、シンセグラフ編集、保存・読込、履歴管理。

### Preview Mode
編集画面内の小型体験ビュー。モニター対象切替と簡易移動。

### Experience Mode
全画面体験。聴取モードと解析モードを切替。配置編集は禁止し、演奏者のみ演奏UIを操作可能。

### Developer Mode
信号経路、メーター、遅延、CPU負荷、ドロップアウト、AudioWorklet状態、ノード単体試聴。

## 1.5 操作
- WASD移動
- マウスで向き変更
- クリック地点への移動
- 演奏者／聴者の切替
- 任意人物をモニター対象に切替

## 1.6 非操作人物
- Static
- Path Follow
- Random Walk
- Sound Reactive

## 1.7 部屋
- 任意多角形
- 単位はmeter
- サイズ制限なし、極端値に警告
- 反射音はMVPでは未実装
- 壁は材質プリセットを持つ

材質例: Concrete, Wood, Glass, Curtain, Opening
内部値: transmissionGain, lowpassCutoffHz

## 1.8 身体
- 向きを持つ楕円
- 左右耳を個別点として計算
- 頭部遮蔽、身体遮蔽
- 他人物と衝突して停止

## 1.9 スピーカー属性
id, name, position, orientation, directivity, maxGain, delayMs, enabled, graphOutputPortId

## 1.10 仮想マイク属性
id, name, position, orientation, directivity, sensitivity, inputGain, enabled, graphInputPortId

## 1.11 性能目標
動作保証: Speaker 16 / Virtual Microphone 16 / Body 16
- 操作→音響変化: 50ms以下目標
- 表示: 60fps目標
- 音声処理を最優先
- 履歴保存処理は音声スレッドをブロックしない

## 1.12 初期版で扱わないもの
実マイク入力、HRTF、高次反射、3D高さ、ネットワーク同期、マルチユーザー。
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
# 3. Data Model

```ts
type Vec2 = { x: number; y: number };
type Id = string;

type Directivity =
  | { type: "omni" }
  | { type: "cardioid"; rearAttenuationDb: number }
  | { type: "custom"; points: Array<{ angleDeg: number; gain: number }> };

interface Room { id: Id; name: string; polygon: Vec2[]; walls: Wall[]; unit: "meter"; }
interface Wall { id: Id; start: Vec2; end: Vec2; materialId: Id; transmissionGain: number; lowpassCutoffHz: number; enabled: boolean; }
interface Speaker { id: Id; name: string; position: Vec2; orientationRad: number; directivity: Directivity; maxGain: number; delayMs: number; enabled: boolean; graphOutputPortId: Id; }
interface VirtualMicrophone { id: Id; name: string; position: Vec2; orientationRad: number; directivity: Directivity; sensitivity: number; inputGain: number; enabled: boolean; graphInputPortId: Id; }
type BodyRole = "listener" | "performer";
type BehaviorMode = "static" | "path" | "random" | "soundReactive";
interface Body { id: Id; name: string; role: BodyRole; position: Vec2; velocity: Vec2; orientationRad: number; radiusX: number; radiusY: number; earOffset: number; behaviorMode: BehaviorMode; path?: Vec2[]; enabled: boolean; }
interface MaterialPreset { id: Id; name: string; transmissionGain: number; lowpassCutoffHz: number; }
interface SynthGraph { version: number; nodes: GraphNode[]; edges: GraphEdge[]; }
interface GraphNode { id: Id; type: string; position: Vec2; params: Record<string, number|string|boolean>; enabled: boolean; }
interface GraphEdge { id: Id; sourceNodeId: Id; sourcePort: string; targetNodeId: Id; targetPort: string; }
interface HistoryMixSource { sessionId: Id; layer: "audio"|"spatial"|"performer"|"bodies"; weight: number; timeRange?: {startSec:number;endSec:number}; bodyIds?: Id[]; performerIds?: Id[]; }
```
# 4. Audio Engine Specification

## 基本モデル
- distance = |receiver - source|
- delaySec = distance / 343
- gain = 1 / max(distance, minDistance)
- source orientationとreceiver方向から指向性gainを算出
- 壁交差時はtransmissionGainとlowpassCutoffHzを適用
- 身体楕円交差時はgainと高域を減衰
- 左右耳は独立経路で計算

## 仮想マイク
各マイクは全スピーカー出力から受音する。
`mic[i] = Σ propagation(speaker[j] -> mic[i])`

## 再帰
循環接続は原則禁止。`FeedbackDelay`ノード経由のみ許可。
必須条件:
- minimum delay
- feedback gain clamp
- saturation
- per-path limiter
- zero-delay loop validation

## MVPノード
Inputs: Oscillator, Noise, AudioFile, VirtualMicrophone, HistoryAudio
Processing: Gain, Mixer, MatrixMixer, Delay, FeedbackDelay, Filter, Saturation, Granular, SpatialRouter
Control: ListenerPosition, PerformerPosition, Distance, DwellHistory, PerformerGestureHistory, Random, LFO
Outputs: SpeakerOutput, MonitorOutput, Recorder

## Runtime
- compile時にtopological sort
- FeedbackDelayだけstateful boundary
- channel count validation
- 構造変更時はクロスフェードまたは一時ミュート

## Safety
- master gain cap
- hard limiter
- NaN/Infinity detection
- excessive RMS/peak detection
- CPU overload warning
- dropout counter
- emergency mute
- reset engine

## Monitor Target
entity click / list / shortcutで切替。100〜300ms crossfade。
# 5. UI / UX

## Main Editor
左: entity palette
中央: 2D room canvas
右: property inspector
下: timeline/session/meters
タブ: synth graph, performance UI, history mixer

## 聴取モード
暗く抽象的。スピーカー・マイク・技術情報を隠す。

## 解析モード
以下をレイヤー切替:
- speaker reach
- SPL heatmap
- speaker→mic paths
- speaker→ear paths
- delay
- wall transmission
- occlusion
- body trajectories
- facing duration
- referenced regions
- active history influence

## Editor
polygon vertex編集、材質割当、drag、数値入力、grid snap、duplicate/delete、multi-select、Undo/Redo、JSON編集。

## Performance UI Builder
knob, fader, XY pad, toggle, triggerをnode parameterへ割当。min/max, curve, smoothingを設定。

## Node Graph
node追加、接続、params、validation、invalid cycle表示、solo、bypass、JSON同期。

## Time
pause/resume、speed、history scrub、branch from past。ライブ現在は巻き戻さず、過去から再開時はbranch。
# 6. History Model

## 4レイヤー
### Audio Memory
mic/speaker/monitor/node output。HistoryAudioやGranularへ利用。

### Spatial Memory
position, orientation, velocity, dwell, facing duration, referenced regions。

### Performer Memory
control values, gesture, change rate, trigger timing, parameter trajectory。

### Body Memory
individual behavior, trajectory, listening direction, sound response。

## 聴取判定
特定方向を一定時間向き続けることを主要条件とする。
`facingAttention = angularMatch × durationFactor`
立ち止まりは別履歴。

## 減衰
使われない履歴ほど減衰。
`effectiveStrength = baseStrength × exp(-unusedDuration × decayRate)`

## 読み出し変形
timing jitter, spectral transform, spatial remap, gain drift, partial forgetting。

## Session
branch, duplicate, mix, delete, compare。
レイヤー別比率、時間範囲、人物指定。

## 場への作用
speaker gain bias、microphone weight、routing probability、synth params、non-player behavior、history read position、region salience。

解析行為も新しい履歴になる。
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
# 8. Milestones

## Phase 0 Skeleton
Vite/React/TS、Zustand、PixiJS、AudioWorklet疎通、React Flow、Vitest、Playwright、IndexedDB、各モードの空画面、Emergency Stop。

## M1 Spatial Listening
polygon room、wall、speaker、body、ears、WASD、click-to-move、collision、distance、delay、directivity、wall/body/head occlusion、monitor switch、listening/analysis。

## M2 Recursive Audio Graph
graph schema/compiler/runtime、MVP nodes、VirtualMic→Graph→Speaker、FeedbackDelay、invalid cycle、meters、solo、safety。

## M3 Performer Mode
performance UI builder、knob/fader/XY/toggle/trigger、mapping、smoothing、gesture log。

## M4 History Dynamics
4 history layers、10Hz body capture、facing attention、dwell、decay、transformed read、session branch/mix、time/body filter、influence visualization。

## M5 Packaging and Hardening
.roomsynth ZIP、assets、sessions、history、snapshots、autosave、Undo/Redo、dedup audio、error recovery、16/16/16 load test。
# 9. Acceptance Tests

1. 任意多角形の部屋を作成・再編集できる
2. スピーカー、マイク、演奏者、聴者、壁をドラッグと数値で配置できる
3. 聴者／演奏者をクリック・一覧・ショートカットで切替しクロスフェードする
4. 距離により音量が変化する
5. 距離/343m/s相当の遅延が確認できる
6. 指向性により前後でgainが変わる
7. 壁材質により減衰・高域が変わる
8. 身体遮蔽によりgain・高域が変わる
9. 頭部遮蔽により左右差が生じる
10. 仮想マイク信号がgraphへ入る
11. FeedbackDelay経由で再帰が成立する
12. Delayなし循環はcompile error
13. Emergency Stopで即時ミュート
14. 演奏UI操作がparameterとgesture historyへ反映
15. body historyを10Hzで保存
16. 一定方向の持続でfacing attentionを記録
17. 未使用履歴が減衰
18. 複数sessionの各layerを別weightで混合
19. 過去時点から再開時にbranchを生成
20. .roomsynth保存→再読込で復元
21. Undo/Redoが正確に動作
22. 16 speakers / 16 mics / 16 bodiesで重大な音切れなし
23. 解析レイヤーを個別表示
24. 聴取モードで解析情報を非表示
25. NaN/過大信号時に該当経路を停止し安全を維持
# 10. Codex Master Prompt

あなたはこのリポジトリの主任実装者です。`docs/specification/`配下の仕様書をすべて読み、`AGENTS.md`に従ってください。

## 目的
Mac上のGoogle Chromeで動作する2D音場シミュレーション・編集・聴取アプリを実装します。ユーザーは任意多角形の部屋にスピーカー、仮想マイク、演奏者、聴者を配置し、演奏者または聴者として移動し、その身体の左右耳で音を聴取します。

距離減衰、伝搬遅延、指向性、壁透過、身体遮蔽、頭部遮蔽を計算してください。仮想マイクからシンセグラフへ入力し、処理結果を仮想スピーカーへ戻す再帰系を実装します。再帰はFeedbackDelay経由のみ許可します。

音、空間、演奏、身体の4履歴レイヤーを独立保存し、過去セッションを分岐・混合し、現在の音場へ作用させます。

## 技術
TypeScript, Vite, React, PixiJS, Web Audio API, AudioWorklet, React Flow, Zustand, IndexedDB, Vitest, Playwright。将来Tauri化可能な構成。

## 重要ルール
1. 音声処理はReactから分離
2. AudioWorkletでリアルタイム処理
3. UIだけ作って完了扱いにしない
4. 各Milestoneに受け入れテストを追加
5. 既存テストを壊さない
6. 設計判断はdocs/decisionsへADRとして記録
7. 安全機構を最初から入れる
8. Emergency Stop常備
9. 任意循環禁止、FeedbackDelayのみ
10. Main Threadで音声ブロック処理禁止
11. Worklet内の不要allocation禁止
12. 16/16/16を最終動作保証目標
13. ライブセッションは巻き戻さない
14. 過去から再開時はbranch
15. 履歴4レイヤーを混同しない

## 実装順序
Phase 0 → M1 → M2 → M3 → M4 → M5

最初にリポジトリを初期化し、Phase 0の成果物とテストを実装してください。
# AGENTS.md

## Mission
2D音場内を身体として移動し、左右耳で聴取できるRoom Synth Simulatorを構築する。

## Source of Truth
- docs/specification/
- 09_ACCEPTANCE_TESTS.md
- 08_MILESTONES.md

## Working Rules
- 変更前に関連仕様を読む
- 実装とテストを同一タスクで行う
- TypeScript strict
- any乱用禁止
- 音響処理はAudioWorklet
- Reactから音声ブロックを処理しない
- graph compileとruntimeを分離
- invalid cycleはcompile時拒否
- FeedbackDelayだけ循環可能
- master limiter必須
- emergency stop必須
- 履歴4レイヤーを独立保持
- live sessionは巻き戻さない
- 過去から再開時はbranch
- 設計判断はADRへ記録

## Definition of Done
implementation, unit tests, integration tests, relevant e2e, typecheck, lint, no regression, acceptance criteria verified, documentation updated。
