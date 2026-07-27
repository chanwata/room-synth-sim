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
