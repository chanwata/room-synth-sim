import { beforeEach, describe, expect, it } from "vitest";
import { sampleProject } from "../../src/domain/project/project";
import {
  clearProjectsForTest,
  loadLatestRecoverySnapshot,
  saveRecoverySnapshot,
} from "../../src/project-io/indexeddb/projectRepository";

describe("recovery snapshots", () => {
  beforeEach(async () => {
    await clearProjectsForTest();
  });

  it("returns the newest snapshot for a project", async () => {
    const first = {
      ...structuredClone(sampleProject),
      name: "First recovery",
    };
    const second = {
      ...structuredClone(sampleProject),
      name: "Second recovery",
    };
    await saveRecoverySnapshot(first);
    await new Promise((resolve) => setTimeout(resolve, 2));
    await saveRecoverySnapshot(second);

    await expect(
      loadLatestRecoverySnapshot(sampleProject.id),
    ).resolves.toEqual(second);
  });
});
