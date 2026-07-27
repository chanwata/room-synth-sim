import type { ProjectSnapshot } from "../../domain/project/project";
import type {
  ImportedRoomSynthPackage,
  PackageAssetInput,
} from "./roomSynthPackage";

type WorkerResponse =
  | { id: string; ok: true; data: Uint8Array }
  | { id: string; ok: true; result: ImportedRoomSynthPackage }
  | { id: string; ok: false; error: string };

function runPackageWorker<T>(
  request:
    | {
        type: "build";
        project: ProjectSnapshot;
        assets: PackageAssetInput[];
      }
    | { type: "import"; data: Uint8Array },
): Promise<T> {
  const worker = new Worker(
    new URL("../../workers/projectPackage.worker.ts", import.meta.url),
    { type: "module" },
  );
  const id = globalThis.crypto.randomUUID();
  return new Promise<T>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.id !== id) {
        return;
      }
      worker.terminate();
      if (!event.data.ok) {
        reject(new Error(event.data.error));
        return;
      }
      if ("data" in event.data) {
        resolve(event.data.data as T);
      } else {
        resolve(event.data.result as T);
      }
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("Package worker failed."));
    };
    worker.postMessage({ id, ...request });
  });
}

export function buildPackageInWorker(
  project: ProjectSnapshot,
  assets: PackageAssetInput[] = [],
): Promise<Uint8Array> {
  return runPackageWorker({ type: "build", project, assets });
}

export function importPackageInWorker(
  data: Uint8Array,
): Promise<ImportedRoomSynthPackage> {
  return runPackageWorker({ type: "import", data });
}
