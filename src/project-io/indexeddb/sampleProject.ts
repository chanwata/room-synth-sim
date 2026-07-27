import { sampleProject } from "../../domain/project/project";
import { loadProject, saveProject } from "./projectRepository";

export async function saveSampleProject(): Promise<void> {
  await saveProject({
    ...sampleProject,
    updatedAt: new Date().toISOString(),
  });
}

export async function loadSampleProject() {
  const project = await loadProject(sampleProject.id);
  if (project === undefined) {
    throw new Error("Sample project has not been saved yet.");
  }
  return project;
}
