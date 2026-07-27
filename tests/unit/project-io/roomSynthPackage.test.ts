import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { sampleProject } from "../../../src/domain/project/project";
import {
  buildRoomSynthPackage,
  importRoomSynthPackage,
  RoomSynthPackageError,
} from "../../../src/project-io/package/roomSynthPackage";

describe(".roomsynth package", () => {
  it("round-trips the complete project and four history layers", async () => {
    const project = structuredClone(sampleProject);
    const bytes = await buildRoomSynthPackage(
      project,
      [],
      "2026-07-27T12:00:00.000Z",
    );
    const imported = await importRoomSynthPackage(bytes);

    expect(imported.project).toEqual(project);
    expect(imported.manifest.sessionIds).toEqual(
      project.history.sessions.map((session) => session.id),
    );
    expect(imported.assets.size).toBe(0);
  });

  it("deduplicates equal audio assets by SHA-256", async () => {
    const data = new Uint8Array([1, 2, 3, 4, 5]);
    const bytes = await buildRoomSynthPackage(structuredClone(sampleProject), [
      {
        id: "asset-a",
        fileName: "a.wav",
        mimeType: "audio/wav",
        data,
      },
      {
        id: "asset-b",
        fileName: "b.wav",
        mimeType: "audio/wav",
        data,
      },
    ]);
    const files = unzipSync(bytes);
    const assetPaths = Object.keys(files).filter((path) =>
      path.startsWith("assets/"),
    );
    const imported = await importRoomSynthPackage(bytes);

    expect(assetPaths).toHaveLength(1);
    expect(imported.project.assets).toHaveLength(2);
    expect(imported.assets.get("asset-a")).toEqual(data);
    expect(imported.assets.get("asset-b")).toEqual(data);
  });

  it("migrates the pre-asset project schema to version 1", async () => {
    const bytes = await buildRoomSynthPackage(structuredClone(sampleProject));
    const files = unzipSync(bytes);
    const project = JSON.parse(strFromU8(files["project.json"] ?? new Uint8Array())) as
      Record<string, unknown>;
    project.schemaVersion = 0;
    delete project.assets;
    files["project.json"] = strToU8(JSON.stringify(project));

    const imported = await importRoomSynthPackage(zipSync(files));
    expect(imported.project.schemaVersion).toBe(1);
    expect(imported.project.assets).toEqual([]);
  });

  it("rejects modified asset content", async () => {
    const bytes = await buildRoomSynthPackage(structuredClone(sampleProject), [
      {
        id: "asset-a",
        fileName: "a.wav",
        mimeType: "audio/wav",
        data: new Uint8Array([1, 2, 3]),
      },
    ]);
    const files = unzipSync(bytes);
    const assetPath = Object.keys(files).find((path) =>
      path.startsWith("assets/"),
    );
    expect(assetPath).toBeDefined();
    if (assetPath === undefined) {
      return;
    }
    files[assetPath] = new Uint8Array([9, 9, 9]);
    const tampered = zipSync(files);

    await expect(importRoomSynthPackage(tampered)).rejects.toMatchObject({
      code: "ASSET_HASH_MISMATCH",
    });
  });

  it("rejects parent-directory paths before extraction", async () => {
    const malicious = zipSync({
      "../outside.txt": strToU8("unsafe"),
    });

    await expect(importRoomSynthPackage(malicious)).rejects.toEqual(
      expect.objectContaining<Partial<RoomSynthPackageError>>({
        code: "UNSAFE_PATH",
      }),
    );
  });
});
