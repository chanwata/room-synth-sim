# ADR-0008: Listener glyph and patched preset catalog

## Status

Accepted

人物記号の配色と造形はADR-0010で更新された。プリセット接続に関する判断は引き続き有効。

## Decision

- People use a top-down glyph with separate shoulders, head, hair line, eyes, nose direction, and left/right ear markers.
- Listener bodies use blue, performer bodies use red, and selection remains yellow. The monitored person receives a blue outer ring.
- Ear markers are always visible because left/right listening points are part of the product’s primary interaction, not optional technical decoration.
- Every preset graph is complete at load time: all audio-processing inputs and outputs are connected, every speaker has a fed output node, and every included virtual microphone feeds a downstream node.
- Presets that do not use a room microphone omit it instead of presenting an unconnected input.
- The catalog includes eight distinct patched examples covering basic, stereo, delay, microphone feedback, dual drone, granular noise, split delay, and room granulation workflows.

## Consequences

The listener reads as a person with an unambiguous facing direction and left/right ears at normal canvas scale. Loading any example produces a valid, inspectable synth patch without requiring the user to discover and repair orphaned nodes first.
