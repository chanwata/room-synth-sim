import type { Id, Vec2 } from "../shared/types";

export type Directivity =
  | { type: "omni" }
  | { type: "cardioid"; rearAttenuationDb: number }
  | {
      type: "custom";
      points: Array<{ angleDeg: number; gain: number }>;
    };

export interface Speaker {
  id: Id;
  name: string;
  position: Vec2;
  orientationRad: number;
  directivity: Directivity;
  maxGain: number;
  delayMs: number;
  enabled: boolean;
  graphOutputPortId: Id;
}

export interface VirtualMicrophone {
  id: Id;
  name: string;
  position: Vec2;
  orientationRad: number;
  directivity: Directivity;
  sensitivity: number;
  inputGain: number;
  enabled: boolean;
  graphInputPortId: Id;
}

export type BodyRole = "listener" | "performer";
export type BehaviorMode = "static" | "path" | "random" | "soundReactive";

export interface Body {
  id: Id;
  name: string;
  role: BodyRole;
  position: Vec2;
  velocity: Vec2;
  orientationRad: number;
  radiusX: number;
  radiusY: number;
  earOffset: number;
  behaviorMode: BehaviorMode;
  path?: Vec2[];
  enabled: boolean;
}
