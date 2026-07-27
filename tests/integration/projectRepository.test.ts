import { beforeEach, describe, expect, it } from "vitest";
import { sampleProject } from "../../src/domain/project/project";
import {
  clearProjectsForTest,
  loadProject,
  saveProject,
} from "../../src/project-io/indexeddb/projectRepository";

describe("project repository", () => {
  beforeEach(async () => {
    await clearProjectsForTest();
  });

  it("round-trips a project through IndexedDB", async () => {
    await saveProject(sampleProject);

    await expect(loadProject(sampleProject.id)).resolves.toEqual(sampleProject);
  });
});
