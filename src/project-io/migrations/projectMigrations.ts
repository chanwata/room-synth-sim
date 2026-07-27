export const CURRENT_PROJECT_SCHEMA_VERSION = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Schema 0 was the pre-packaging project shape. Version 1 added the asset
 * descriptor collection while keeping the rest of the project document
 * compatible.
 */
function migrateVersion0(value: Record<string, unknown>): Record<string, unknown> {
  return {
    ...value,
    schemaVersion: 1,
    assets: Array.isArray(value.assets) ? value.assets : [],
  };
}

export function migrateProjectData(value: unknown): unknown {
  if (!isRecord(value)) {
    return value;
  }

  let migrated: Record<string, unknown> = value;
  if (migrated.schemaVersion === 0) {
    migrated = migrateVersion0(migrated);
  }
  return migrated;
}
