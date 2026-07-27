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
