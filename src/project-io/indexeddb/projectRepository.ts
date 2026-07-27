import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { ProjectSnapshot } from "../../domain/project/project";

const DATABASE_NAME = "room-synth";
const DATABASE_VERSION = 2;
const PROJECT_STORE = "projects";
const RECOVERY_STORE = "recoverySnapshots";

interface RecoverySnapshot {
  id?: number;
  projectId: string;
  createdAt: string;
  project: ProjectSnapshot;
}

interface RoomSynthDatabase extends DBSchema {
  projects: {
    key: string;
    value: ProjectSnapshot;
    indexes: { "by-updated-at": string };
  };
  recoverySnapshots: {
    key: number;
    value: RecoverySnapshot;
    indexes: {
      "by-created-at": string;
      "by-project-id": string;
    };
  };
}

let databasePromise: Promise<IDBPDatabase<RoomSynthDatabase>> | null = null;

function getDatabase(): Promise<IDBPDatabase<RoomSynthDatabase>> {
  databasePromise ??= openDB<RoomSynthDatabase>(
    DATABASE_NAME,
    DATABASE_VERSION,
    {
      upgrade(database) {
        if (!database.objectStoreNames.contains(PROJECT_STORE)) {
          const projectStore = database.createObjectStore(PROJECT_STORE, {
            keyPath: "id",
          });
          projectStore.createIndex("by-updated-at", "updatedAt");
        }
        if (!database.objectStoreNames.contains(RECOVERY_STORE)) {
          const recoveryStore = database.createObjectStore(RECOVERY_STORE, {
            keyPath: "id",
            autoIncrement: true,
          });
          recoveryStore.createIndex("by-created-at", "createdAt");
          recoveryStore.createIndex("by-project-id", "projectId");
        }
      },
    },
  );

  return databasePromise;
}

export async function saveProject(project: ProjectSnapshot): Promise<void> {
  const database = await getDatabase();
  await database.put(PROJECT_STORE, project);
}

export async function loadProject(
  projectId: string,
): Promise<ProjectSnapshot | undefined> {
  const database = await getDatabase();
  return database.get(PROJECT_STORE, projectId);
}

export async function clearProjectsForTest(): Promise<void> {
  const database = await getDatabase();
  await database.clear(PROJECT_STORE);
  await database.clear(RECOVERY_STORE);
}

export async function saveRecoverySnapshot(
  project: ProjectSnapshot,
): Promise<void> {
  const database = await getDatabase();
  await database.add(RECOVERY_STORE, {
    projectId: project.id,
    createdAt: new Date().toISOString(),
    project: structuredClone(project),
  });

  const snapshots = await database.getAllFromIndex(
    RECOVERY_STORE,
    "by-project-id",
    project.id,
  );
  const excess = snapshots
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .slice(0, Math.max(0, snapshots.length - 10));
  await Promise.all(
    excess.map((snapshot) =>
      snapshot.id === undefined
        ? Promise.resolve()
        : database.delete(RECOVERY_STORE, snapshot.id),
    ),
  );
}

export async function loadLatestRecoverySnapshot(
  projectId: string,
): Promise<ProjectSnapshot | undefined> {
  const database = await getDatabase();
  const snapshots = await database.getAllFromIndex(
    RECOVERY_STORE,
    "by-project-id",
    projectId,
  );
  return snapshots.sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  )[0]?.project;
}
