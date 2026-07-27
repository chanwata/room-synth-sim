import type {
  GraphNodeType,
  GraphParameterValue,
} from "../domain/graph/graph";
import type {
  HistoryLayerName,
  HistoryReadTransform,
} from "../domain/history/history";
import type {
  MappingCurve,
  PerformanceControlType,
} from "../domain/performance/performance";
import type {
  AnalysisLayer,
  AppMode,
  AudioStatus,
  EditorTab,
} from "../store/appStore";

export const modeCopy: Record<
  AppMode,
  { label: string; description: string }
> = {
  edit: {
    label: "つくる",
    description: "部屋・音源・音の流れを編集します。",
  },
  preview: {
    label: "すぐ試す",
    description: "リスナーを動かして、音の変化を手軽に試します。",
  },
  experience: {
    label: "聴いて歩く",
    description: "部屋を歩きながら、音の届き方を体験・分析します。",
  },
  developer: {
    label: "診断",
    description: "音声処理の状態や負荷、音の経路を確認します。",
  },
};

export const audioStatusLabels: Record<AudioStatus, string> = {
  idle: "停止中",
  starting: "準備中…",
  ready: "再生できます",
  muted: "緊急停止中",
  error: "エラー",
};

export const operationLabels = {
  idle: "変更は自動保存されます",
  working: "処理中…",
  saved: "保存しました",
  autosaved: "自動保存しました",
  loaded: "読み込みました",
  exported: "ファイルを書き出しました",
  imported: "ファイルを読み込みました",
  recovered: "直前の状態に復元しました",
  preset: "セット例を読み込みました",
  error: "処理できませんでした",
} as const;

export const editorTabCopy: Record<
  EditorTab,
  { label: string; description: string }
> = {
  spatial: {
    label: "空間",
    description: "部屋の形と、スピーカーや人の位置を編集します。",
  },
  graph: {
    label: "音の流れ",
    description: "音を作る処理を線でつなぎます。最初はそのままでも使えます。",
  },
  performance: {
    label: "演奏パネル",
    description: "演奏中に触るノブやフェーダーを用意します。",
  },
  history: {
    label: "履歴",
    description: "音・移動・演奏の記録を確認し、過去から分岐します。",
  },
};

export const analysisLayerLabels: Record<AnalysisLayer, string> = {
  speakerReach: "スピーカーが届く範囲",
  speakerToEar: "スピーカーから耳までの経路",
  delay: "音が届くまでの遅れ",
  wallTransmission: "壁を通り抜ける音",
  occlusion: "人や物による遮り",
  bodyTrajectories: "人の移動軌跡",
  historyInfluence: "過去の記録の影響",
};

export const graphNodeLabels: Record<GraphNodeType, string> = {
  Oscillator: "オシレーター",
  Noise: "ノイズ",
  AudioFile: "音声ファイル",
  VirtualMicrophone: "仮想マイク",
  HistoryAudio: "履歴の音声",
  Gain: "音量",
  Mixer: "ミキサー",
  MatrixMixer: "マトリクスミキサー",
  Delay: "ディレイ",
  FeedbackDelay: "フィードバック・ディレイ",
  Filter: "フィルター",
  Saturation: "サチュレーション",
  Granular: "グラニュラー",
  SpatialRouter: "空間ルーター",
  ListenerPosition: "リスナーの位置",
  PerformerPosition: "演奏者の位置",
  Distance: "距離",
  DwellHistory: "滞在時間の履歴",
  PerformerGestureHistory: "演奏操作の履歴",
  Random: "ランダム",
  LFO: "LFO",
  SpeakerOutput: "スピーカー出力",
  MonitorOutput: "モニター出力",
  Recorder: "録音",
};

const parameterLabels: Record<string, string> = {
  frequencyHz: "周波数 (Hz)",
  waveform: "波形",
  gain: "音量",
  amplitude: "振幅",
  delayMs: "遅延 (ms)",
  feedback: "フィードバック量",
  wet: "エフェクト量",
  cutoffHz: "カットオフ周波数 (Hz)",
  resonance: "レゾナンス",
  drive: "歪み量",
  grainMs: "粒の長さ (ms)",
  density: "密度",
  jitter: "揺らぎ",
  rateHz: "速さ (Hz)",
  depth: "深さ",
  seed: "乱数シード",
  channel: "チャンネル",
  speakerId: "出力先のスピーカー",
  microphoneId: "入力元の仮想マイク",
};

export function parameterLabel(parameter: string): string {
  return parameterLabels[parameter] ?? parameter;
}

export const entityKindLabels = {
  speaker: "スピーカー",
  microphone: "仮想マイク",
  body: "人",
} as const;

export const bodyRoleLabels = {
  listener: "リスナー",
  performer: "演奏者",
} as const;

export const behaviorLabels = {
  static: "固定",
  path: "経路に沿って移動",
  random: "ランダムに移動",
  soundReactive: "音に反応",
} as const;

export const controlTypeLabels: Record<PerformanceControlType, string> = {
  knob: "ノブ",
  fader: "フェーダー",
  xy: "XYパッド",
  toggle: "オン／オフ",
  trigger: "トリガー",
};

export const mappingCurveLabels: Record<MappingCurve, string> = {
  linear: "直線",
  exponential: "指数",
};

export const historyLayerLabels: Record<HistoryLayerName, string> = {
  audio: "音声",
  spatial: "空間・移動",
  performer: "演奏操作",
  bodies: "人の状態",
};

export const historyTransformLabels: Record<
  keyof HistoryReadTransform,
  string
> = {
  timingJitter: "タイミングの揺らぎ",
  spectralShift: "音色の変化",
  spatialRemap: "位置の置き換え",
  gainDrift: "音量の揺らぎ",
  partialForgetting: "記録の薄れ",
};

export function displayParameterValue(value: GraphParameterValue): string {
  if (typeof value === "boolean") {
    return value ? "オン" : "オフ";
  }
  return String(value);
}
