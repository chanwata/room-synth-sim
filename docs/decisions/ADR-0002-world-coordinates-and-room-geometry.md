# ADR-0002: World coordinates and room geometry

## Status

Accepted

## Decision

- World distance is measured in meters.
- The positive x-axis points right and the positive y-axis points down, matching the PixiJS canvas.
- Orientation zero points right; positive angles rotate clockwise.
- A point on a room boundary counts as inside the room.
- A body is represented by an oriented ellipse, and its ears are independent points on its local left/right axis.
- Geometry uses an epsilon of `1e-9` for numeric predicates.
- Room dimensions remain unlimited. Spans below 0.1 m or above 1,000 m produce warnings rather than validation errors.
- The initial material values are editable simulation defaults, not calibrated real-world measurements.

## Consequences

UI coordinates do not require a y-axis inversion before entering the simulation. Direction, ear placement, collision, and acoustic path code must use the same clockwise convention. Extreme artwork scales remain possible while the editor can warn about likely precision or performance problems.
