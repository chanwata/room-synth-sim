# 3. Data Model

```ts
type Vec2 = { x: number; y: number };
type Id = string;

type Directivity =
  | { type: "omni" }
  | { type: "cardioid"; rearAttenuationDb: number }
  | { type: "custom"; points: Array<{ angleDeg: number; gain: number }> };

interface Room { id: Id; name: string; polygon: Vec2[]; walls: Wall[]; unit: "meter"; }
interface Wall { id: Id; start: Vec2; end: Vec2; materialId: Id; transmissionGain: number; lowpassCutoffHz: number; enabled: boolean; }
interface Speaker { id: Id; name: string; position: Vec2; orientationRad: number; directivity: Directivity; maxGain: number; delayMs: number; enabled: boolean; graphOutputPortId: Id; }
interface VirtualMicrophone { id: Id; name: string; position: Vec2; orientationRad: number; directivity: Directivity; sensitivity: number; inputGain: number; enabled: boolean; graphInputPortId: Id; }
type BodyRole = "listener" | "performer";
type BehaviorMode = "static" | "path" | "random" | "soundReactive";
interface Body { id: Id; name: string; role: BodyRole; position: Vec2; velocity: Vec2; orientationRad: number; radiusX: number; radiusY: number; earOffset: number; behaviorMode: BehaviorMode; path?: Vec2[]; enabled: boolean; }
interface MaterialPreset { id: Id; name: string; transmissionGain: number; lowpassCutoffHz: number; }
interface SynthGraph { version: number; nodes: GraphNode[]; edges: GraphEdge[]; }
interface GraphNode { id: Id; type: string; position: Vec2; params: Record<string, number|string|boolean>; enabled: boolean; }
interface GraphEdge { id: Id; sourceNodeId: Id; sourcePort: string; targetNodeId: Id; targetPort: string; }
interface HistoryMixSource { sessionId: Id; layer: "audio"|"spatial"|"performer"|"bodies"; weight: number; timeRange?: {startSec:number;endSec:number}; bodyIds?: Id[]; performerIds?: Id[]; }
```
