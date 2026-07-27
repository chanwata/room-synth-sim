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
