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
