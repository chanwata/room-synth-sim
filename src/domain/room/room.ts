import type { Id, Vec2 } from "../shared/types";

export interface Wall {
  id: Id;
  start: Vec2;
  end: Vec2;
  materialId: Id;
  transmissionGain: number;
  lowpassCutoffHz: number;
  enabled: boolean;
}

export interface Room {
  id: Id;
  name: string;
  polygon: Vec2[];
  walls: Wall[];
  unit: "meter";
}

export interface MaterialPreset {
  id: Id;
  name: string;
  transmissionGain: number;
  lowpassCutoffHz: number;
}

export const standardMaterialPresets = [
  {
    id: "material-concrete",
    name: "Concrete",
    transmissionGain: 0.05,
    lowpassCutoffHz: 900,
  },
  {
    id: "material-wood",
    name: "Wood",
    transmissionGain: 0.25,
    lowpassCutoffHz: 1_800,
  },
  {
    id: "material-glass",
    name: "Glass",
    transmissionGain: 0.4,
    lowpassCutoffHz: 3_500,
  },
  {
    id: "material-curtain",
    name: "Curtain",
    transmissionGain: 0.15,
    lowpassCutoffHz: 1_200,
  },
  {
    id: "material-opening",
    name: "Opening",
    transmissionGain: 1,
    lowpassCutoffHz: 20_000,
  },
] as const satisfies ReadonlyArray<MaterialPreset>;

export function createWallsFromPolygon(
  roomId: Id,
  polygon: readonly Vec2[],
  material: MaterialPreset,
): Wall[] {
  if (polygon.length < 2) {
    return [];
  }

  return polygon.map((start, index) => {
    const end = polygon[(index + 1) % polygon.length];
    if (end === undefined) {
      throw new Error("Unable to close room polygon.");
    }

    return {
      id: `${roomId}:wall:${index}`,
      start: { ...start },
      end: { ...end },
      materialId: material.id,
      transmissionGain: material.transmissionGain,
      lowpassCutoffHz: material.lowpassCutoffHz,
      enabled: true,
    };
  });
}
