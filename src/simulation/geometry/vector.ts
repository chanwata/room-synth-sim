import type { Vec2 } from "../../domain/shared/types";

export const GEOMETRY_EPSILON = 1e-9;

export function isFiniteVec2(value: Vec2): boolean {
  return Number.isFinite(value.x) && Number.isFinite(value.y);
}

export function add(left: Vec2, right: Vec2): Vec2 {
  return { x: left.x + right.x, y: left.y + right.y };
}

export function subtract(left: Vec2, right: Vec2): Vec2 {
  return { x: left.x - right.x, y: left.y - right.y };
}

export function scale(value: Vec2, factor: number): Vec2 {
  return { x: value.x * factor, y: value.y * factor };
}

export function dot(left: Vec2, right: Vec2): number {
  return left.x * right.x + left.y * right.y;
}

export function cross(left: Vec2, right: Vec2): number {
  return left.x * right.y - left.y * right.x;
}

export function lengthSquared(value: Vec2): number {
  return dot(value, value);
}

export function length(value: Vec2): number {
  return Math.sqrt(lengthSquared(value));
}

export function distance(left: Vec2, right: Vec2): number {
  return length(subtract(right, left));
}

export function normalize(value: Vec2): Vec2 | null {
  const magnitude = length(value);
  if (magnitude <= GEOMETRY_EPSILON) {
    return null;
  }

  return {
    x: value.x / magnitude,
    y: value.y / magnitude,
  };
}

export function rotateClockwise(value: Vec2, angleRad: number): Vec2 {
  const cosine = Math.cos(angleRad);
  const sine = Math.sin(angleRad);
  return {
    x: value.x * cosine - value.y * sine,
    y: value.x * sine + value.y * cosine,
  };
}
