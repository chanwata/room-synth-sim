# Room Synth 2D Simulator

2D空間を身体として移動し、左右耳ごとの音響経路を体験・編集するブラウザアプリです。空間編集、再帰可能な音声Graph、演奏UI、4層の履歴、ポータブルな`.roomsynth`保存形式までを一体化しています。

## Features

- 任意多角形の部屋、壁材質、Speaker、VirtualMicrophone、Listener、Performerの空間編集
- 距離・伝搬遅延・指向性・壁透過・身体／頭部遮蔽を左右耳ごとに計算
- WASD、click-to-move、mouse-facing、衝突、NPC behavior
- typed synth graph、FeedbackDelay再帰、AudioFile、VirtualMicrophone、HistoryAudio
- knob、fader、XY、toggle、triggerによる演奏UIとgesture記録
- Audio / Spatial / Performer / Bodyを分離した10 Hz履歴、branch、mix、decay
- IndexedDB autosave/recovery、Undo/Redo、`.roomsynth` import/export、offline cache
- AudioWorklet内のdelay/filter/runtime/limiter、fault検出、Emergency Stop

## Requirements

- Node.js 22.12以上
- npm 10以上
- macOS
- Google Chrome

## Setup

```sh
npm install
npm run dev
```

Viteが表示したローカルURLをChromeで開きます。音声の開始には、ブラウザ上で「Start Audio」を押すユーザー操作が必要です。

Node.jsの版は`.nvmrc`でも固定しています。

## Public demo

`main`へのpush時にGitHub Actionsがlint、strict typecheck、Vitest、production build、Chrome E2Eを実行し、成功したbuildだけをGitHub Pagesへ公開します。

公開先: `https://chanwata.github.io/room-synth-sim/`

## Operation

- `Edit`: Spatial / Graph / Performance / Historyを編集
- `Preview`: コンパクトな移動・聴取確認
- `Experience`: ListeningとAnalysisを切替。`M`でmonitor対象を循環
- `Developer`: Worklet meter、CPU負荷、dropout、fault、全音響経路を確認

上部の`Save`と`Load`はIndexedDB、`Export .roomsynth`と`Import`は持ち運び用ZIP、`Recover`は最新の回復snapshotを使用します。Undo/Redoはボタンに加えて標準の`Cmd/Ctrl+Z`、`Cmd/Ctrl+Shift+Z`に対応します。

## Checks

```sh
npm run verify
npm run test:e2e
npm run test:load
```

E2EテストはmacOSに導入済みのGoogle Chromeを使用します。

本番buildではService Workerを登録します。一度表示した同一originのresourceはoffline時にも再利用できます。

## Documentation

実装仕様は [`docs/specification/`](docs/specification/)、計画は [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)、25項目の検証対応表は [`docs/ACCEPTANCE_STATUS.md`](docs/ACCEPTANCE_STATUS.md)、独立監査で確認した既知の制約は [`docs/AUDIT_REPORT.md`](docs/AUDIT_REPORT.md)、設計判断は [`docs/decisions/`](docs/decisions/) を参照してください。
