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
