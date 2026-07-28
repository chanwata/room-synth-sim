import type { AudioStatus } from "../store/appStore";

interface FirstRunGuideProps {
  audioStatus: AudioStatus;
  onClose: () => void;
  onOpenEditor: () => void;
  onOpenPresets: () => void;
  onStartListening: () => void;
}

export function FirstRunGuide({
  audioStatus,
  onClose,
  onOpenEditor,
  onOpenPresets,
  onStartListening,
}: FirstRunGuideProps) {
  return (
    <section aria-label="はじめてガイド" className="first-run-guide">
      <div className="guide-introduction">
        <p className="eyebrow">はじめての Room Synth</p>
        <h2>まずは音を鳴らして、部屋を歩いてみましょう</h2>
        <p>
          ボタンを押すと音声を準備し、そのまま試聴画面へ移動します。
        </p>
      </div>
      <div className="guide-primary-action">
        <button
          className="guide-action start-listening-action"
          disabled={audioStatus === "starting"}
          type="button"
          onClick={onStartListening}
        >
          {audioStatus === "starting"
            ? "音を準備しています…"
            : audioStatus === "ready"
              ? "試聴画面へ進む"
              : "音を鳴らして試す"}
        </button>
        <small>
          部屋をタップ、またはWASDキーでリスナーを動かせます。
        </small>
      </div>
      <div className="guide-footer">
        <button className="guide-action" type="button" onClick={onOpenPresets}>
          セット例を選ぶ
        </button>
        <button type="button" onClick={onOpenEditor}>
          空の部屋からつくる
        </button>
        <button className="guide-dismiss" type="button" onClick={onClose}>
          あとで見る
        </button>
      </div>
    </section>
  );
}
