/// <reference lib="webworker" />

import {
  buildRoomSynthPackage,
  importRoomSynthPackage,
  type PackageAssetInput,
} from "../project-io/package/roomSynthPackage";
import type { ProjectSnapshot } from "../domain/project/project";

type PackageWorkerRequest =
  | {
      id: string;
      type: "build";
      project: ProjectSnapshot;
      assets: PackageAssetInput[];
    }
  | { id: string; type: "import"; data: Uint8Array };

self.onmessage = (event: MessageEvent<PackageWorkerRequest>) => {
  const request = event.data;
  void (async () => {
    try {
      if (request.type === "build") {
        const data = await buildRoomSynthPackage(
          request.project,
          request.assets,
        );
        self.postMessage({ id: request.id, ok: true, data }, [data.buffer]);
      } else {
        const result = await importRoomSynthPackage(request.data);
        self.postMessage({ id: request.id, ok: true, result });
      }
    } catch (error) {
      self.postMessage({
        id: request.id,
        ok: false,
        error: error instanceof Error ? error.message : "Package operation failed.",
      });
    }
  })();
};

export {};
