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
