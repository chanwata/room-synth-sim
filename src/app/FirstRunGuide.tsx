import type { AppMode, AudioStatus } from "../store/appStore";

interface FirstRunGuideProps {
  audioStatus: AudioStatus;
  mode: AppMode;
  onClose: () => void;
  onOpenEditor: () => void;
  onOpenPresets: () => void;
  onOpenPreview: () => void;
  onStartAudio: () => void;
}

export function FirstRunGuide({
  audioStatus,
  mode,
  onClose,
  onOpenEditor,
  onOpenPresets,
  onOpenPreview,
  onStartAudio,
}: FirstRunGuideProps) {
  const audioReady = audioStatus === "ready";
  const previewOpen = mode === "preview" || mode === "experience";

  return (
    <section aria-label="はじめてガイド" className="first-run-guide">
      <div className="guide-introduction">
        <p className="eyebrow">はじめての Room Synth</p>
        <h2>まずは音のある部屋を歩いてみましょう</h2>
        <p>
          スピーカーとの距離や向き、壁の遮りによって、聴こえ方が変わる空間楽器です。
        </p>
      </div>
      <ol className="guide-steps">
        <li className={audioReady ? "complete" : undefined}>
          <span>1</span>
          <div>
            <strong>音を有効にする</strong>
            <small>ブラウザの制限により、最初だけ操作が必要です。</small>
          </div>
          <button
            className="guide-action"
            disabled={audioStatus === "starting"}
            type="button"
            onClick={onStartAudio}
          >
            {audioReady ? "音は有効です ✓" : "音を有効にする"}
          </button>
        </li>
        <li className={previewOpen ? "complete" : undefined}>
          <span>2</span>
          <div>
            <strong>「すぐ試す」を開く</strong>
            <small>用意された部屋ですぐに試聴できます。</small>
          </div>
          <button className="guide-action" type="button" onClick={onOpenPreview}>
            試聴画面を開く
          </button>
        </li>
        <li>
          <span>3</span>
          <div>
            <strong>リスナーを動かす</strong>
            <small>WASDキー、または部屋の中をクリックして移動します。</small>
          </div>
          <kbd>W A S D</kbd>
        </li>
      </ol>
      <div className="guide-footer">
        <button className="guide-action" type="button" onClick={onOpenPresets}>
          セット例から始める
        </button>
        <button type="button" onClick={onOpenEditor}>
          自分で部屋をつくる
        </button>
        <button className="guide-dismiss" type="button" onClick={onClose}>
          ガイドを閉じる
        </button>
      </div>
    </section>
  );
}
