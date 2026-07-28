import type { Application, Graphics } from "pixi.js";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { ProjectSnapshot } from "../../domain/project/project";
import type { Vec2 } from "../../domain/shared/types";
import type { EditorSelection } from "../commands/projectCommands";
import {
  setEntityPosition,
  setRoomVertex,
} from "../commands/projectCommands";
import { computeEarPositions } from "../../simulation/geometry/ears";
import { polygonBounds } from "../../simulation/geometry/polygon";
import { orientBodyToward } from "../../simulation/movement/movement";
import type { AcousticPath } from "../../simulation/acoustics/pathSolver";
import { useAppStore, type AnalysisLayer } from "../../store/appStore";

interface CanvasTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

interface SpatialCanvasProps {
  paths: readonly AcousticPath[];
  interactiveMode: "edit" | "experience";
  analysisLayers: Record<AnalysisLayer, boolean>;
  showTechnicalLayers: boolean;
  compact?: boolean;
}

const SNAP_METERS = 0.1;
const HIT_RADIUS_PIXELS = 22;
const BAUHAUS_INK = 0x161616;
const BAUHAUS_PAPER = 0xf2f0e8;
const BAUHAUS_BLUE = 0x1456a0;
const BAUHAUS_RED = 0xd62d20;
const BAUHAUS_YELLOW = 0xf2c230;

function createCanvasTransform(
  project: ProjectSnapshot,
  width: number,
  height: number,
): CanvasTransform {
  const bounds = polygonBounds(project.room.polygon);
  if (bounds === null) {
    return { scale: 50, offsetX: width / 2, offsetY: height / 2 };
  }

  const padding = 44;
  const scale = Math.max(
    1,
    Math.min(
      (width - padding * 2) / Math.max(bounds.width, 0.1),
      (height - padding * 2) / Math.max(bounds.height, 0.1),
    ),
  );
  return {
    scale,
    offsetX:
      padding +
      (width - padding * 2 - bounds.width * scale) / 2 -
      bounds.minX * scale,
    offsetY:
      padding +
      (height - padding * 2 - bounds.height * scale) / 2 -
      bounds.minY * scale,
  };
}

function toScreen(point: Vec2, transform: CanvasTransform): Vec2 {
  return {
    x: point.x * transform.scale + transform.offsetX,
    y: point.y * transform.scale + transform.offsetY,
  };
}

function toWorld(point: Vec2, transform: CanvasTransform): Vec2 {
  return {
    x: (point.x - transform.offsetX) / transform.scale,
    y: (point.y - transform.offsetY) / transform.scale,
  };
}

function snapPoint(point: Vec2): Vec2 {
  return {
    x: Math.round(point.x / SNAP_METERS) * SNAP_METERS,
    y: Math.round(point.y / SNAP_METERS) * SNAP_METERS,
  };
}

function pointToSegmentDistance(point: Vec2, start: Vec2, end: Vec2): number {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }
  const amount = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) /
        lengthSquared,
    ),
  );
  return Math.hypot(
    point.x - (start.x + amount * deltaX),
    point.y - (start.y + amount * deltaY),
  );
}

function findSelection(
  project: ProjectSnapshot,
  point: Vec2,
  transform: CanvasTransform,
  includeRoomGeometry: boolean,
): EditorSelection | null {
  const worldThreshold = HIT_RADIUS_PIXELS / transform.scale;

  if (includeRoomGeometry) {
    const vertexIndex = project.room.polygon.findIndex(
      (vertex) => Math.hypot(vertex.x - point.x, vertex.y - point.y) <= worldThreshold,
    );
    if (vertexIndex >= 0) {
      return { kind: "room-vertex", index: vertexIndex };
    }
  }

  const body = project.bodies.find(
    (candidate) =>
      Math.hypot(
        candidate.position.x - point.x,
        candidate.position.y - point.y,
      ) <= Math.max(candidate.radiusX, worldThreshold),
  );
  if (body !== undefined) {
    return { kind: "body", id: body.id };
  }
  const speaker = project.speakers.find(
    (candidate) =>
      Math.hypot(
        candidate.position.x - point.x,
        candidate.position.y - point.y,
      ) <= worldThreshold,
  );
  if (speaker !== undefined) {
    return { kind: "speaker", id: speaker.id };
  }
  const microphone = project.virtualMicrophones.find(
    (candidate) =>
      Math.hypot(
        candidate.position.x - point.x,
        candidate.position.y - point.y,
      ) <= worldThreshold,
  );
  if (microphone !== undefined) {
    return { kind: "microphone", id: microphone.id };
  }

  if (includeRoomGeometry) {
    const wall = project.room.walls.find(
      (candidate) =>
        pointToSegmentDistance(point, candidate.start, candidate.end) <=
        worldThreshold * 0.7,
    );
    if (wall !== undefined) {
      return { kind: "wall", id: wall.id };
    }
  }
  return null;
}

function orientedScreenPoint(
  center: Vec2,
  orientationRad: number,
  forwardPixels: number,
  leftPixels: number,
): Vec2 {
  return {
    x:
      center.x +
      Math.cos(orientationRad) * forwardPixels +
      Math.sin(orientationRad) * leftPixels,
    y:
      center.y +
      Math.sin(orientationRad) * forwardPixels -
      Math.cos(orientationRad) * leftPixels,
  };
}

function screenPolygon(points: readonly Vec2[]): number[] {
  return points.flatMap((point) => [point.x, point.y]);
}

function selectionMatches(
  selected: EditorSelection | null,
  kind: "speaker" | "microphone" | "body",
  id: string,
): boolean {
  return selected?.kind === kind && selected.id === id;
}

function drawScene(
  app: Application,
  GraphicsConstructor: typeof Graphics,
  project: ProjectSnapshot,
  selected: EditorSelection | null,
  monitorBodyId: string | null,
  transform: CanvasTransform,
  paths: readonly AcousticPath[],
  showTechnicalLayers: boolean,
  analysisLayers: Record<AnalysisLayer, boolean>,
): void {
  for (const child of app.stage.removeChildren()) {
    child.destroy();
  }

  const roomPoints = project.room.polygon.flatMap((point) => {
    const screen = toScreen(point, transform);
    return [screen.x, screen.y];
  });
  const room = new GraphicsConstructor()
    .poly(roomPoints, true)
    .fill({ color: BAUHAUS_PAPER, alpha: 0.98 })
    .stroke({ color: BAUHAUS_INK, alpha: 1, width: 2 });
  app.stage.addChild(room);

  if (showTechnicalLayers && analysisLayers.speakerReach) {
    for (const speaker of project.speakers) {
      const center = toScreen(speaker.position, transform);
      const reachGraphic = new GraphicsConstructor();
      for (const radiusMeters of [1, 3, 6]) {
        reachGraphic
          .circle(center.x, center.y, radiusMeters * transform.scale)
          .stroke({
            color: BAUHAUS_BLUE,
            alpha: radiusMeters === 1 ? 0.26 : 0.12,
            width: 1,
          });
      }
      app.stage.addChild(reachGraphic);
    }
  }

  if (showTechnicalLayers && analysisLayers.wallTransmission) {
    for (const wall of project.room.walls) {
      const start = toScreen(wall.start, transform);
      const end = toScreen(wall.end, transform);
      const wallGraphic = new GraphicsConstructor()
        .moveTo(start.x, start.y)
        .lineTo(end.x, end.y)
        .stroke({
          color:
            wall.transmissionGain > 0.8
              ? BAUHAUS_BLUE
              : wall.transmissionGain > 0.2
                ? BAUHAUS_YELLOW
                : BAUHAUS_RED,
          alpha: 0.9,
          width: selected?.kind === "wall" && selected.id === wall.id ? 5 : 3,
        });
      app.stage.addChild(wallGraphic);
    }
  }

  if (showTechnicalLayers && analysisLayers.speakerToEar) {
    for (const path of paths) {
      const start = toScreen(path.start, transform);
      const end = toScreen(path.end, transform);
      const pathGraphic = new GraphicsConstructor()
        .moveTo(start.x, start.y)
        .lineTo(end.x, end.y)
        .stroke({
          color: BAUHAUS_BLUE,
          alpha: Math.max(0.18, Math.min(0.8, path.gain)),
          width: 2,
        });
      app.stage.addChild(pathGraphic);
    }
  }

  if (showTechnicalLayers && analysisLayers.delay) {
    for (const path of paths) {
      const start = toScreen(path.start, transform);
      const end = toScreen(path.end, transform);
      const midpoint = {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      };
      const delayMilliseconds = path.delaySeconds * 1_000;
      const delayGraphic = new GraphicsConstructor()
        .circle(
          midpoint.x,
          midpoint.y,
          Math.max(2.5, Math.min(10, delayMilliseconds)),
        )
        .fill({ color: BAUHAUS_YELLOW, alpha: 0.7 })
        .stroke({ color: BAUHAUS_INK, alpha: 0.9, width: 1 });
      app.stage.addChild(delayGraphic);
    }
  }

  if (showTechnicalLayers && analysisLayers.occlusion) {
    for (const path of paths) {
      if (path.occludingBodyIds.length === 0 && !path.headShadowed) {
        continue;
      }
      const start = toScreen(path.start, transform);
      const end = toScreen(path.end, transform);
      const occlusionGraphic = new GraphicsConstructor()
        .moveTo(start.x, start.y)
        .lineTo(end.x, end.y)
        .stroke({
          color:
            path.occludingBodyIds.length > 0
              ? BAUHAUS_RED
              : BAUHAUS_YELLOW,
          alpha: 0.85,
          width: path.headShadowed ? 2 : 4,
        });
      app.stage.addChild(occlusionGraphic);
    }
  }

  if (showTechnicalLayers && analysisLayers.bodyTrajectories) {
    const activeSession = project.history.sessions.find(
      (session) => session.id === project.history.currentSessionId,
    );
    const recentFrames = activeSession?.layers.spatial.slice(-120) ?? [];
    for (const body of project.bodies) {
      const points = recentFrames.flatMap((frame) => {
        const bodyFrame = frame.bodies.find(
          (candidate) => candidate.bodyId === body.id,
        );
        if (bodyFrame === undefined) {
          return [];
        }
        return [toScreen(bodyFrame.position, transform)];
      });
      if (points.length < 2) {
        continue;
      }
      const trajectoryGraphic = new GraphicsConstructor().moveTo(
        points[0]?.x ?? 0,
        points[0]?.y ?? 0,
      );
      for (const point of points.slice(1)) {
        trajectoryGraphic.lineTo(point.x, point.y);
      }
      trajectoryGraphic.stroke({
        color:
          body.role === "performer" ? BAUHAUS_RED : BAUHAUS_INK,
        alpha: 0.5,
        width: 2,
      });
      app.stage.addChild(trajectoryGraphic);
    }
  }

  for (const speaker of project.speakers) {
    const center = toScreen(speaker.position, transform);
    if (
      showTechnicalLayers &&
      analysisLayers.historyInfluence &&
      project.history.mixSources.length > 0
    ) {
      const historyHalo = new GraphicsConstructor()
        .circle(
          center.x,
          center.y,
          20 + Math.min(60, project.history.mixSources.length * 8),
        )
        .stroke({ color: BAUHAUS_RED, alpha: 0.55, width: 2 });
      app.stage.addChild(historyHalo);
    }
    const selectedSpeaker = selectionMatches(
      selected,
      "speaker",
      speaker.id,
    );
    const speakerSize = selectedSpeaker ? 13 : 10;
    const speakerGraphic = new GraphicsConstructor()
      .poly(
        [
          center.x + Math.cos(speaker.orientationRad) * speakerSize,
          center.y + Math.sin(speaker.orientationRad) * speakerSize,
          center.x +
            Math.cos(speaker.orientationRad + 2.45) * speakerSize,
          center.y +
            Math.sin(speaker.orientationRad + 2.45) * speakerSize,
          center.x +
            Math.cos(speaker.orientationRad - 2.45) * speakerSize,
          center.y +
            Math.sin(speaker.orientationRad - 2.45) * speakerSize,
        ],
        true,
      )
      .fill({
        color: BAUHAUS_BLUE,
        alpha: speaker.enabled ? 1 : 0.35,
      })
      .stroke({
        color: selectedSpeaker ? BAUHAUS_YELLOW : BAUHAUS_INK,
        width: selectedSpeaker ? 4 : 1.5,
      })
      .moveTo(center.x, center.y)
      .lineTo(
        center.x + Math.cos(speaker.orientationRad) * 19,
        center.y + Math.sin(speaker.orientationRad) * 19,
      )
      .stroke({ color: BAUHAUS_INK, width: 2 });
    app.stage.addChild(speakerGraphic);
  }

  if (showTechnicalLayers) {
    for (const microphone of project.virtualMicrophones) {
      const center = toScreen(microphone.position, transform);
      const selectedMicrophone = selectionMatches(
        selected,
        "microphone",
        microphone.id,
      );
      const radius = selectedMicrophone ? 11 : 8;
      const microphoneGraphic = new GraphicsConstructor()
        .circle(center.x, center.y, radius)
        .fill({
          color: BAUHAUS_BLUE,
          alpha: microphone.enabled ? 0.9 : 0.3,
        })
        .stroke({
          color: selectedMicrophone ? BAUHAUS_YELLOW : BAUHAUS_INK,
          width: selectedMicrophone ? 4 : 1.5,
        })
        .moveTo(center.x - radius * 0.55, center.y)
        .lineTo(center.x + radius * 0.55, center.y)
        .moveTo(center.x, center.y - radius * 0.55)
        .lineTo(center.x, center.y + radius * 0.55)
        .stroke({ color: BAUHAUS_PAPER, width: 1.5 });
      app.stage.addChild(microphoneGraphic);
    }
  }

  for (const body of project.bodies) {
    const selectedBody = selectionMatches(selected, "body", body.id);
    const monitored = body.id === monitorBodyId;
    const center = toScreen(body.position, transform);
    const roleColor =
      body.role === "performer" ? BAUHAUS_RED : BAUHAUS_BLUE;
    const neckLeft = orientedScreenPoint(
      center,
      body.orientationRad,
      -4,
      5,
    );
    const shoulderLeft = orientedScreenPoint(
      center,
      body.orientationRad,
      -10,
      14,
    );
    const upperArmLeft = orientedScreenPoint(
      center,
      body.orientationRad,
      -17,
      15,
    );
    const rearLeft = orientedScreenPoint(
      center,
      body.orientationRad,
      -28,
      9,
    );
    const rearCenter = orientedScreenPoint(
      center,
      body.orientationRad,
      -30,
      0,
    );
    const rearRight = orientedScreenPoint(
      center,
      body.orientationRad,
      -28,
      -9,
    );
    const upperArmRight = orientedScreenPoint(
      center,
      body.orientationRad,
      -17,
      -15,
    );
    const shoulderRight = orientedScreenPoint(
      center,
      body.orientationRad,
      -10,
      -14,
    );
    const neckRight = orientedScreenPoint(
      center,
      body.orientationRad,
      -4,
      -5,
    );

    const haloGraphic = new GraphicsConstructor();
    if (monitored) {
      haloGraphic
        .circle(center.x, center.y, 27)
        .stroke({ color: BAUHAUS_BLUE, alpha: 0.9, width: 3 });
    }

    if (selectedBody) {
      haloGraphic
        .circle(center.x, center.y, 32)
        .stroke({ color: BAUHAUS_YELLOW, width: 4 });
    }
    app.stage.addChild(haloGraphic);

    const torsoPoints = screenPolygon([
      neckLeft,
      shoulderLeft,
      upperArmLeft,
      rearLeft,
      rearCenter,
      rearRight,
      upperArmRight,
      shoulderRight,
      neckRight,
    ]);
    const bodyGraphic = new GraphicsConstructor()
      .poly(torsoPoints, true)
      .fill({
        color: body.enabled ? roleColor : BAUHAUS_PAPER,
        alpha: body.enabled ? 0.96 : 1,
      })
      .stroke({ color: BAUHAUS_INK, width: 2 })
      .moveTo(shoulderLeft.x, shoulderLeft.y)
      .lineTo(shoulderRight.x, shoulderRight.y)
      .stroke({ color: BAUHAUS_PAPER, alpha: 0.7, width: 1.5 })
      .circle(center.x, center.y, 10.5)
      .fill({ color: BAUHAUS_PAPER })
      .stroke({ color: BAUHAUS_INK, width: 2.25 });

    const hairStart = body.orientationRad + Math.PI / 2;
    const hairEnd = body.orientationRad + (Math.PI * 3) / 2;
    const hairStartPoint = {
      x: center.x + Math.cos(hairStart) * 8.3,
      y: center.y + Math.sin(hairStart) * 8.3,
    };
    const leftEye = orientedScreenPoint(
      center,
      body.orientationRad,
      3,
      3.2,
    );
    const rightEye = orientedScreenPoint(
      center,
      body.orientationRad,
      3,
      -3.2,
    );
    const nose = orientedScreenPoint(
      center,
      body.orientationRad,
      10,
      0,
    );
    bodyGraphic
      .moveTo(hairStartPoint.x, hairStartPoint.y)
      .arc(center.x, center.y, 8.3, hairStart, hairEnd)
      .stroke({ color: BAUHAUS_INK, width: 3.5 })
      .circle(leftEye.x, leftEye.y, 1.15)
      .circle(rightEye.x, rightEye.y, 1.15)
      .fill({ color: BAUHAUS_INK })
      .moveTo(center.x, center.y)
      .lineTo(nose.x, nose.y)
      .stroke({ color: roleColor, width: 2 })
      .circle(nose.x, nose.y, 2)
      .fill({ color: roleColor })
      .stroke({ color: BAUHAUS_INK, width: 1 });

    if (!body.enabled) {
      const disabledStart = orientedScreenPoint(
        center,
        body.orientationRad,
        -26,
        11,
      );
      const disabledEnd = orientedScreenPoint(
        center,
        body.orientationRad,
        8,
        -11,
      );
      bodyGraphic
        .moveTo(disabledStart.x, disabledStart.y)
        .lineTo(disabledEnd.x, disabledEnd.y)
        .stroke({ color: roleColor, width: 2.5 });
    }
    app.stage.addChild(bodyGraphic);

    const ears = computeEarPositions(body);
    const leftEar = toScreen(ears.left, transform);
    const rightEar = toScreen(ears.right, transform);
    const earRadius = monitored ? 3.8 : 3.2;
    const leftOutward = body.orientationRad - Math.PI / 2;
    const rightOutward = body.orientationRad + Math.PI / 2;
    const leftEarStart = {
      x: leftEar.x + Math.cos(leftOutward - Math.PI / 2) * earRadius,
      y: leftEar.y + Math.sin(leftOutward - Math.PI / 2) * earRadius,
    };
    const rightEarStart = {
      x: rightEar.x + Math.cos(rightOutward - Math.PI / 2) * earRadius,
      y: rightEar.y + Math.sin(rightOutward - Math.PI / 2) * earRadius,
    };
    const earsGraphic = new GraphicsConstructor()
      .moveTo(leftEarStart.x, leftEarStart.y)
      .arc(
        leftEar.x,
        leftEar.y,
        earRadius,
        leftOutward - Math.PI / 2,
        leftOutward + Math.PI / 2,
      )
      .stroke({ color: BAUHAUS_RED, width: 2.25 })
      .moveTo(rightEarStart.x, rightEarStart.y)
      .arc(
        rightEar.x,
        rightEar.y,
        earRadius,
        rightOutward - Math.PI / 2,
        rightOutward + Math.PI / 2,
      )
      .stroke({ color: BAUHAUS_BLUE, width: 2.25 });
    app.stage.addChild(earsGraphic);
  }

  if (showTechnicalLayers) {
    project.room.polygon.forEach((vertex, index) => {
      const screen = toScreen(vertex, transform);
      const vertexGraphic = new GraphicsConstructor()
        .circle(
          screen.x,
          screen.y,
          selected?.kind === "room-vertex" && selected.index === index ? 7 : 4,
        )
        .fill({ color: BAUHAUS_YELLOW, alpha: 0.95 })
        .stroke({ color: BAUHAUS_INK, width: 1 });
      app.stage.addChild(vertexGraphic);
    });
  }
}

export function SpatialCanvas({
  paths,
  interactiveMode,
  analysisLayers,
  showTechnicalLayers,
  compact = false,
}: SpatialCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const graphicsConstructorRef = useRef<typeof Graphics | null>(null);
  const transformRef = useRef<CanvasTransform>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const dragSelectionRef = useRef<EditorSelection | null>(null);
  const project = useAppStore((state) => state.project);
  const selected = useAppStore((state) => state.selected);
  const monitorBodyId = useAppStore((state) => state.monitorBodyId);
  const setSelected = useAppStore((state) => state.setSelected);
  const setMonitorBodyId = useAppStore((state) => state.setMonitorBodyId);
  const setMovementTarget = useAppStore((state) => state.setMovementTarget);
  const beginProjectTransaction = useAppStore(
    (state) => state.beginProjectTransaction,
  );
  const applyTransientProjectCommand = useAppStore(
    (state) => state.applyTransientProjectCommand,
  );
  const commitProjectTransaction = useAppStore(
    (state) => state.commitProjectTransaction,
  );
  const updateRuntimeProject = useAppStore(
    (state) => state.updateRuntimeProject,
  );
  const [ready, setReady] = useState(false);
  const [resizeVersion, setResizeVersion] = useState(0);

  const ariaDescription = useMemo(
    () =>
      `${project.room.name}: スピーカー ${project.speakers.length}台、` +
      `仮想マイク ${project.virtualMicrophones.length}台、人 ${project.bodies.length}人`,
    [project],
  );
  const activeAnalysisLayers = useMemo(
    () =>
      Object.entries(analysisLayers)
        .filter(([, enabled]) => enabled)
        .map(([layer]) => layer)
        .join(" "),
    [analysisLayers],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (
      container === null ||
      navigator.userAgent.toLowerCase().includes("jsdom")
    ) {
      return;
    }

    let cancelled = false;
    let initializedApp: Application | null = null;
    void import("pixi.js").then(async ({ Application, Graphics }) => {
      const app = new Application();
      await app.init({
        resizeTo: container,
        antialias: true,
        backgroundAlpha: 0,
        resolution: 1,
      });
      initializedApp = app;
      if (cancelled) {
        app.destroy();
        return;
      }
      graphicsConstructorRef.current = Graphics;
      app.canvas.setAttribute("aria-label", "部屋の空間キャンバス");
      container.appendChild(app.canvas);
      appRef.current = app;
      setReady(true);
    });

    const resizeObserver = new ResizeObserver(() => {
      setResizeVersion((version) => version + 1);
    });
    resizeObserver.observe(container);

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      setReady(false);
      appRef.current = null;
      graphicsConstructorRef.current = null;
      if (initializedApp !== null) {
        initializedApp.destroy({ removeView: true }, { children: true });
      }
    };
  }, []);

  useEffect(() => {
    const app = appRef.current;
    const GraphicsConstructor = graphicsConstructorRef.current;
    const container = containerRef.current;
    if (
      !ready ||
      app === null ||
      GraphicsConstructor === null ||
      container === null
    ) {
      return;
    }
    const transform = createCanvasTransform(
      project,
      container.clientWidth,
      container.clientHeight,
    );
    transformRef.current = transform;
    drawScene(
      app,
      GraphicsConstructor,
      project,
      selected,
      monitorBodyId,
      transform,
      paths,
      showTechnicalLayers,
      analysisLayers,
    );
  }, [
    analysisLayers,
    monitorBodyId,
    paths,
    project,
    ready,
    resizeVersion,
    selected,
    showTechnicalLayers,
  ]);

  const worldPointFromEvent = (event: ReactPointerEvent): Vec2 => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return toWorld(
      { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
      transformRef.current,
    );
  };

  const handlePointerDown = (event: ReactPointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = worldPointFromEvent(event);
    const hit = findSelection(
      project,
      point,
      transformRef.current,
      interactiveMode === "edit",
    );

    if (interactiveMode === "edit") {
      setSelected(hit);
      if (
        hit?.kind === "speaker" ||
        hit?.kind === "microphone" ||
        hit?.kind === "body" ||
        hit?.kind === "room-vertex"
      ) {
        beginProjectTransaction();
        dragSelectionRef.current = hit;
      }
      return;
    }

    if (hit?.kind === "body") {
      setMonitorBodyId(hit.id);
    } else {
      setMovementTarget(point);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent) => {
    const point = worldPointFromEvent(event);
    const dragSelection = dragSelectionRef.current;
    if (interactiveMode === "edit" && dragSelection !== null) {
      const snapped = snapPoint(point);
      if (dragSelection.kind === "room-vertex") {
        applyTransientProjectCommand(
          setRoomVertex(dragSelection.index, snapped),
        );
      } else if (
        dragSelection.kind === "speaker" ||
        dragSelection.kind === "microphone" ||
        dragSelection.kind === "body"
      ) {
        applyTransientProjectCommand(
          setEntityPosition(dragSelection, snapped),
        );
      }
      return;
    }

    if (interactiveMode === "experience" && monitorBodyId !== null) {
      updateRuntimeProject(orientBodyToward(project, monitorBodyId, point));
    }
  };

  const handlePointerUp = (event: ReactPointerEvent) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (dragSelectionRef.current !== null) {
      dragSelectionRef.current = null;
      commitProjectTransaction();
    }
  };

  return (
    <div
      aria-label={ariaDescription}
      className={compact ? "spatial-canvas compact" : "spatial-canvas"}
      data-active-analysis-layers={
        showTechnicalLayers ? activeAnalysisLayers : ""
      }
      data-testid="spatial-canvas"
      ref={containerRef}
      role="application"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <span className="canvas-hint">
        {interactiveMode === "edit"
          ? "ドラッグで位置を移動 · 0.1 m グリッド"
          : "部屋をタップ／クリックして移動 · 人をドラッグして向きを変更"}
      </span>
    </div>
  );
}
