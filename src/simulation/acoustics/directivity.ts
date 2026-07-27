import type { Directivity } from "../../domain/entities/entities";

export function decibelsToGain(decibels: number): number {
  return 10 ** (decibels / 20);
}

export function normalizeAngle(angleRad: number): number {
  return Math.atan2(Math.sin(angleRad), Math.cos(angleRad));
}

function customDirectivityGain(
  points: Array<{ angleDeg: number; gain: number }>,
  angleRad: number,
): number {
  if (points.length === 0) {
    return 1;
  }

  const normalizedPoints = points
    .map((point) => ({
      angleDeg: ((point.angleDeg % 360) + 360) % 360,
      gain: Math.max(0, point.gain),
    }))
    .sort((left, right) => left.angleDeg - right.angleDeg);
  const angleDeg = (((angleRad * 180) / Math.PI) % 360 + 360) % 360;

  for (let index = 0; index < normalizedPoints.length; index += 1) {
    const current = normalizedPoints[index];
    const next = normalizedPoints[(index + 1) % normalizedPoints.length];
    if (current === undefined || next === undefined) {
      continue;
    }

    const nextAngle =
      index === normalizedPoints.length - 1
        ? next.angleDeg + 360
        : next.angleDeg;
    const adjustedAngle =
      angleDeg < current.angleDeg ? angleDeg + 360 : angleDeg;
    if (adjustedAngle >= current.angleDeg && adjustedAngle <= nextAngle) {
      const range = nextAngle - current.angleDeg;
      if (range === 0) {
        return current.gain;
      }
      const amount = (adjustedAngle - current.angleDeg) / range;
      return current.gain + (next.gain - current.gain) * amount;
    }
  }

  return normalizedPoints[0]?.gain ?? 1;
}

export function directivityGain(
  directivity: Directivity,
  relativeAngleRad: number,
): number {
  const angle = normalizeAngle(relativeAngleRad);
  if (directivity.type === "omni") {
    return 1;
  }
  if (directivity.type === "custom") {
    return customDirectivityGain(directivity.points, angle);
  }

  const rearGain = Math.min(
    1,
    Math.max(0, decibelsToGain(directivity.rearAttenuationDb)),
  );
  const cardioid = (1 + Math.cos(angle)) / 2;
  return rearGain + (1 - rearGain) * cardioid;
}
