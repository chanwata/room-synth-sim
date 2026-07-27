# Acceptance Status

2026-07-27時点の自動テスト対応表です。独立コード監査により、完全仕様に対しては未達項目が残ることが確認されました。`Pass`は現行テストと実装が条件を直接満たす項目、`Partial`は数理・UI・単体経路のみを検証し、実際の複数bus／Worklet／永続化経路をまだ保証しない項目です。詳細は [`AUDIT_REPORT.md`](AUDIT_REPORT.md) を参照してください。

| # | 状態 | 実装・検証根拠 |
|---:|:---:|---|
| 1 | Pass | 多角形頂点の追加・移動・数値編集・削除、形状検証。`projectCommands.test.ts`、`roomValidation.test.ts` |
| 2 | Pass | Speaker、VirtualMicrophone、Listener、Performerの追加・ドラッグ・数値配置、壁頂点編集。Chrome E2E「edits entities and supports undo」 |
| 3 | Pass | Canvas選択、Monitor一覧、`M`ショートカット、AudioWorklet内150 msスムージング。Chrome E2E、`spatialAcoustics.test.ts` |
| 4 | Partial | 逆距離減衰の数理。複数speakerのWorklet経路は集約される。`spatialAcoustics.test.ts` |
| 5 | Partial | `distance / 343`の数理。複数pathのdelayはWorklet送信前に加重平均される。`spatialAcoustics.test.ts` |
| 6 | Partial | omni/cardioidの向き別gain計算。独立speaker busは未実装。`spatialAcoustics.test.ts` |
| 7 | Partial | 壁交差のtransmission gainとlow-pass計算。独立path runtimeは未実装。`spatialAcoustics.test.ts` |
| 8 | Partial | 楕円身体交差のgain・高域減衰計算。独立path runtimeは未実装。`spatialAcoustics.test.ts` |
| 9 | Partial | 独立耳位置と頭部遮蔽の左右差計算。複数path runtimeは集約される。`ellipseAndEars.test.ts`、`spatialAcoustics.test.ts` |
| 10 | Partial | RuntimeへVirtualMicrophone sampleを渡す単体経路はあるが、microphone ID・位置別の受音busは未実装。`graphRuntime.test.ts` |
| 11 | Pass | FeedbackDelayを状態境界にした再帰、delay clamp、saturation。`graphCompiler.test.ts`、`graphRuntime.test.ts` |
| 12 | Pass | FeedbackDelayを通らない循環を`INVALID_CYCLE`で拒否。`graphCompiler.test.ts` |
| 13 | Partial | main gainとWorkletの即時ミュート実装はあるが、Chrome E2Eは音声開始後の出力停止を計測していない。 |
| 14 | Partial | 5種類のコントロール、mapping/smoothing、gesture記録はあるが、Chrome E2EはWorklet parameter変化を計測していない。 |
| 15 | Pass | Audio/Spatial/Bodyを100 ms周期で独立保存。`historyEngine.test.ts` |
| 16 | Pass | dwellとfacing duration/attentionを別々に計測。`historyEngine.test.ts` |
| 17 | Pass | 未使用時間に対する指数減衰。`historyEngine.test.ts` |
| 18 | Partial | layer weightは動作するが、時間・身体・演奏者filterは選択イベント集合の内容集約には未接続。 |
| 19 | Partial | 基本branchはsourceを変更しないが、live inspection cursorとnested performer timestampに監査指摘あり。 |
| 20 | Partial | Project JSONとpackage asset bytesは往復するが、import後のAudioFile→Worklet復元は未実装。 |
| 21 | Pass | domain command単位のUndo/Redoとキーボード操作。`undoRedo.test.ts`、Chrome E2E |
| 22 | Partial | 16/16/16のmain-thread solver検査。16 microphoneのWorklet routingとdropoutは未計測。`load16x16x16.test.ts` |
| 23 | Partial | 実装済み7 layerは個別切替可能。完全UI仕様の追加layerは未実装。Chrome E2E |
| 24 | Pass | Listeningモードでは解析drawerと技術描画を無効化。Chrome E2E |
| 25 | Pass | NaN/Infinity・過大信号を検出し、出力停止・fault latch・hard limit。`signalSafety.test.ts` |

## Verification commands

```sh
npm run verify
npm run test:e2e
npm run test:load
```
