import { addGraphNode } from "../editor/commands/graphCommands";
import { useAppStore } from "../store/appStore";

interface SpatialIoGuideProps {
  onSelectNode: (nodeId: string) => void;
}

export function SpatialIoGuide({
  onSelectNode,
}: SpatialIoGuideProps) {
  const project = useAppStore((state) => state.project);
  const executeProjectCommand = useAppStore(
    (state) => state.executeProjectCommand,
  );

  const addBoundNode = (
    type: "SpeakerOutput" | "VirtualMicrophone",
    entityId: string,
  ) => {
    const binding: Readonly<Record<string, string>> =
      type === "SpeakerOutput"
        ? { speakerId: entityId }
        : { microphoneId: entityId };
    const result = addGraphNode(
      type,
      {
        x: type === "VirtualMicrophone" ? 60 : 620,
        y: 110 + (project.synthGraph.nodes.length % 5) * 90,
      },
      binding,
    );
    executeProjectCommand(result.command);
    onSelectNode(result.nodeId);
  };

  return (
    <section aria-label="空間との接続ガイド" className="spatial-io-guide">
      <div className="signal-flow-explainer">
        <p className="eyebrow">空間とシンセをつなぐ3ステップ</p>
        <ol>
          <li>
            <span>1</span>
            <div>
              <strong>空間に置く</strong>
              <small>空間タブでスピーカーと仮想マイクを配置</small>
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <strong>部屋へ音を出す</strong>
              <small>シンセ → スピーカー出力 → 部屋</small>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <strong>部屋の音を戻す</strong>
              <small>部屋 → 仮想マイク入力 → シンセの加工</small>
            </div>
          </li>
        </ol>
      </div>

      <div className="io-binding-groups">
        <div className="io-binding-group">
          <header>
            <strong>スピーカー出力</strong>
            <span>シンセの右端につなぐ</span>
          </header>
          {project.speakers.length === 0 ? (
            <p className="muted-copy">
              空間タブでスピーカーを置くと、出力先がここに現れます。
            </p>
          ) : (
            project.speakers.map((speaker) => {
              const outputNode = project.synthGraph.nodes.find(
                (node) =>
                  node.type === "SpeakerOutput" &&
                  node.params.speakerId === speaker.id,
              );
              const connected =
                outputNode !== undefined &&
                project.synthGraph.edges.some(
                  (edge) => edge.targetNodeId === outputNode.id,
                );
              return (
                <div className="io-binding-row" key={speaker.id}>
                  <span
                    aria-hidden="true"
                    className="io-icon speaker-io-icon"
                  />
                  <div>
                    <strong>{speaker.name}</strong>
                    <small>
                      {connected
                        ? "シンセの出力と接続済み"
                        : outputNode === undefined
                          ? "出力ノードがありません"
                          : "出力ノードへ線をつないでください"}
                    </small>
                  </div>
                  <span
                    className={
                      connected
                        ? "io-status connected"
                        : "io-status needs-connection"
                    }
                  >
                    {connected ? "接続済み" : "未接続"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      outputNode === undefined
                        ? addBoundNode("SpeakerOutput", speaker.id)
                        : onSelectNode(outputNode.id)
                    }
                  >
                    {outputNode === undefined ? "出力を作る" : "ノードを見る"}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="io-binding-group">
          <header>
            <strong>仮想マイク入力</strong>
            <span>シンセの左端からつなぐ</span>
          </header>
          {project.virtualMicrophones.length === 0 ? (
            <p className="muted-copy">
              空間タブで仮想マイクを置くと、入力元がここに現れます。
            </p>
          ) : (
            project.virtualMicrophones.map((microphone) => {
              const inputNode = project.synthGraph.nodes.find(
                (node) =>
                  node.type === "VirtualMicrophone" &&
                  node.params.microphoneId === microphone.id,
              );
              const connected =
                inputNode !== undefined &&
                project.synthGraph.edges.some(
                  (edge) => edge.sourceNodeId === inputNode.id,
                );
              return (
                <div className="io-binding-row" key={microphone.id}>
                  <span
                    aria-hidden="true"
                    className="io-icon microphone-io-icon"
                  />
                  <div>
                    <strong>{microphone.name}</strong>
                    <small>
                      {connected
                        ? "シンセの加工へ接続済み"
                        : inputNode === undefined
                          ? "入力ノードがありません"
                          : "入力ノードから線をつないでください"}
                    </small>
                  </div>
                  <span
                    className={
                      connected
                        ? "io-status connected"
                        : "io-status needs-connection"
                    }
                  >
                    {connected ? "接続済み" : "未接続"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      inputNode === undefined
                        ? addBoundNode("VirtualMicrophone", microphone.id)
                        : onSelectNode(inputNode.id)
                    }
                  >
                    {inputNode === undefined ? "入力を作る" : "ノードを見る"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
