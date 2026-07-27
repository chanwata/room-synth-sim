import {
  strFromU8,
  strToU8,
  unzipSync,
  zipSync,
  type Unzipped,
  type Zippable,
} from "fflate";
import type {
  ProjectAssetDescriptor,
  ProjectSnapshot,
} from "../../domain/project/project";
import { isSynthGraph } from "../../editor/commands/graphCommands";
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  migrateProjectData,
} from "../migrations/projectMigrations";

const PACKAGE_FORMAT = "room-synth";
const PACKAGE_VERSION = 1;
const MAX_FILE_COUNT = 10_000;
const MAX_UNCOMPRESSED_BYTES = 250 * 1024 * 1024;

export interface PackageAssetInput {
  id: string;
  fileName: string;
  mimeType: string;
  data: Uint8Array;
}

interface PackageAssetManifestEntry extends ProjectAssetDescriptor {
  contentPath: string;
}

export interface RoomSynthManifest {
  format: typeof PACKAGE_FORMAT;
  packageVersion: typeof PACKAGE_VERSION;
  projectSchemaVersion: number;
  createdAt: string;
  projectPath: "project.json";
  snapshotPath: "snapshots/latest.json";
  assets: PackageAssetManifestEntry[];
  sessionIds: string[];
}

export interface ImportedRoomSynthPackage {
  manifest: RoomSynthManifest;
  project: ProjectSnapshot;
  assets: Map<string, Uint8Array>;
}

export class RoomSynthPackageError extends Error {
  constructor(
    public readonly code:
      | "INVALID_ZIP"
      | "UNSAFE_PATH"
      | "PACKAGE_TOO_LARGE"
      | "TOO_MANY_FILES"
      | "MISSING_MANIFEST"
      | "UNSUPPORTED_VERSION"
      | "INVALID_PROJECT"
      | "MISSING_ASSET"
      | "ASSET_HASH_MISMATCH",
    message: string,
  ) {
    super(message);
    this.name = "RoomSynthPackageError";
  }
}

function jsonBytes(value: unknown): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(strToU8(JSON.stringify(value, null, 2)));
}

function parseJson(bytes: Uint8Array, label: string): unknown {
  try {
    return JSON.parse(strFromU8(bytes));
  } catch {
    throw new RoomSynthPackageError(
      label === "manifest" ? "MISSING_MANIFEST" : "INVALID_PROJECT",
      `${label} is not valid JSON.`,
    );
  }
}

export async function hashAssetData(data: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    data as Uint8Array<ArrayBuffer>,
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function isManifest(value: unknown): value is RoomSynthManifest {
  return (
    typeof value === "object" &&
    value !== null &&
    "format" in value &&
    value.format === PACKAGE_FORMAT &&
    "packageVersion" in value &&
    value.packageVersion === PACKAGE_VERSION &&
    "projectPath" in value &&
    value.projectPath === "project.json" &&
    "snapshotPath" in value &&
    value.snapshotPath === "snapshots/latest.json" &&
    "assets" in value &&
    Array.isArray(value.assets) &&
    "sessionIds" in value &&
    Array.isArray(value.sessionIds)
  );
}

export function isProjectSnapshot(value: unknown): value is ProjectSnapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "schemaVersion" in value &&
    value.schemaVersion === 1 &&
    "room" in value &&
    typeof value.room === "object" &&
    value.room !== null &&
    "polygon" in value.room &&
    Array.isArray(value.room.polygon) &&
    "walls" in value.room &&
    Array.isArray(value.room.walls) &&
    "speakers" in value &&
    Array.isArray(value.speakers) &&
    "virtualMicrophones" in value &&
    Array.isArray(value.virtualMicrophones) &&
    "bodies" in value &&
    Array.isArray(value.bodies) &&
    "synthGraph" in value &&
    isSynthGraph(value.synthGraph) &&
    "performanceLayout" in value &&
    typeof value.performanceLayout === "object" &&
    value.performanceLayout !== null &&
    "controls" in value.performanceLayout &&
    Array.isArray(value.performanceLayout.controls) &&
    "history" in value &&
    typeof value.history === "object" &&
    value.history !== null &&
    "sessions" in value.history &&
    Array.isArray(value.history.sessions) &&
    "assets" in value &&
    Array.isArray(value.assets)
  );
}

export async function buildRoomSynthPackage(
  sourceProject: ProjectSnapshot,
  assetInputs: readonly PackageAssetInput[] = [],
  createdAt = new Date().toISOString(),
): Promise<Uint8Array> {
  const files: Zippable = {};
  const contentByHash = new Map<string, Uint8Array<ArrayBuffer>>();
  const manifestAssets: PackageAssetManifestEntry[] = [];
  const inputIds = new Set(assetInputs.map((asset) => asset.id));
  const missingDescriptor = sourceProject.assets.find(
    (asset) => !inputIds.has(asset.id),
  );
  if (missingDescriptor !== undefined) {
    throw new RoomSynthPackageError(
      "MISSING_ASSET",
      `Asset data for ${missingDescriptor.id} is unavailable.`,
    );
  }

  for (const asset of assetInputs) {
    const hash = await hashAssetData(asset.data);
    const contentPath = `assets/${hash}`;
    contentByHash.set(hash, Uint8Array.from(asset.data));
    manifestAssets.push({
      id: asset.id,
      fileName: asset.fileName,
      mimeType: asset.mimeType,
      sha256: hash,
      byteLength: asset.data.byteLength,
      contentPath,
    });
  }
  for (const [hash, data] of contentByHash) {
    files[`assets/${hash}`] = data;
  }

  const project: ProjectSnapshot = {
    ...structuredClone(sourceProject),
    assets: manifestAssets.map((asset) => ({
      id: asset.id,
      fileName: asset.fileName,
      mimeType: asset.mimeType,
      sha256: asset.sha256,
      byteLength: asset.byteLength,
    })),
  };
  const manifest: RoomSynthManifest = {
    format: PACKAGE_FORMAT,
    packageVersion: PACKAGE_VERSION,
    projectSchemaVersion: project.schemaVersion,
    createdAt,
    projectPath: "project.json",
    snapshotPath: "snapshots/latest.json",
    assets: manifestAssets,
    sessionIds: project.history.sessions.map((session) => session.id),
  };

  files["manifest.json"] = jsonBytes(manifest);
  files["project.json"] = jsonBytes(project);
  files["snapshots/latest.json"] = jsonBytes(project);
  for (const session of project.history.sessions) {
    const prefix = `sessions/${session.id}`;
    files[`${prefix}/metadata.json`] = jsonBytes({
      id: session.id,
      name: session.name,
      parentSessionId: session.parentSessionId,
      branchPointSec: session.branchPointSec,
      startedAtEpochMs: session.startedAtEpochMs,
      endedAtEpochMs: session.endedAtEpochMs,
    });
    files[`${prefix}/audio.json`] = jsonBytes(session.layers.audio);
    files[`${prefix}/spatial.json`] = jsonBytes(session.layers.spatial);
    files[`${prefix}/performer.json`] = jsonBytes(session.layers.performer);
    files[`${prefix}/bodies.json`] = jsonBytes(session.layers.bodies);
  }

  return zipSync(files, { level: 6 });
}

function unzipSafely(data: Uint8Array): Unzipped {
  let fileCount = 0;
  let totalUncompressedBytes = 0;
  try {
    return unzipSync(data, {
      filter(file) {
        fileCount += 1;
        totalUncompressedBytes += file.originalSize;
        if (fileCount > MAX_FILE_COUNT) {
          throw new RoomSynthPackageError(
            "TOO_MANY_FILES",
            "The package contains too many files.",
          );
        }
        if (totalUncompressedBytes > MAX_UNCOMPRESSED_BYTES) {
          throw new RoomSynthPackageError(
            "PACKAGE_TOO_LARGE",
            "The expanded package is too large.",
          );
        }
        if (
          file.name.startsWith("/") ||
          file.name.includes("\\") ||
          file.name.split("/").includes("..")
        ) {
          throw new RoomSynthPackageError(
            "UNSAFE_PATH",
            `Unsafe package path: ${file.name}`,
          );
        }
        return true;
      },
    });
  } catch (error) {
    if (error instanceof RoomSynthPackageError) {
      throw error;
    }
    throw new RoomSynthPackageError("INVALID_ZIP", "Unable to expand package.");
  }
}

export async function importRoomSynthPackage(
  data: Uint8Array,
): Promise<ImportedRoomSynthPackage> {
  const files = unzipSafely(data);
  const manifestBytes = files["manifest.json"];
  if (manifestBytes === undefined) {
    throw new RoomSynthPackageError(
      "MISSING_MANIFEST",
      "manifest.json is missing.",
    );
  }
  const manifestValue = parseJson(manifestBytes, "manifest");
  if (!isManifest(manifestValue)) {
    throw new RoomSynthPackageError(
      "UNSUPPORTED_VERSION",
      "The package format or version is unsupported.",
    );
  }

  const projectBytes = files[manifestValue.projectPath];
  if (projectBytes === undefined) {
    throw new RoomSynthPackageError(
      "INVALID_PROJECT",
      "project.json is missing.",
    );
  }
  const projectValue = migrateProjectData(parseJson(projectBytes, "project"));
  if (!isProjectSnapshot(projectValue)) {
    throw new RoomSynthPackageError(
      "INVALID_PROJECT",
      `Project data cannot be migrated to schema version ${CURRENT_PROJECT_SCHEMA_VERSION}.`,
    );
  }

  const assets = new Map<string, Uint8Array>();
  for (const asset of manifestValue.assets) {
    const bytes = files[asset.contentPath];
    if (bytes === undefined) {
      throw new RoomSynthPackageError(
        "MISSING_ASSET",
        `Asset ${asset.id} is missing.`,
      );
    }
    const actualHash = await hashAssetData(bytes);
    if (actualHash !== asset.sha256) {
      throw new RoomSynthPackageError(
        "ASSET_HASH_MISMATCH",
        `Asset ${asset.id} failed its integrity check.`,
      );
    }
    assets.set(asset.id, bytes);
  }

  return { manifest: manifestValue, project: projectValue, assets };
}
