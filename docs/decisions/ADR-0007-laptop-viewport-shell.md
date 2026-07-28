# ADR-0007: Laptop viewport shell

## Status

Accepted

## Decision

- On desktop viewports wider than 980px and no taller than 900px, the application shell occupies exactly the visible browser height.
- The global header, primary navigation, audio start, and emergency stop remain visible while the active workspace receives all remaining height.
- Room, graph, performance, history, analysis, and inspector surfaces scroll only inside their own panels when their content exceeds the available space.
- The first-run guide and preset library appear as viewport-contained modal surfaces instead of increasing the page height.
- Mobile layouts keep their document-scrolling behavior because stacked touch layouts need a different interaction model.
- A 1280 × 720 Playwright journey verifies that the first-run guide, listening workspace, spatial editor, graph editor, and preset library do not create page-level scrolling.

## Consequences

A maximized Chrome window on a 13-inch MacBook Air keeps the canvas, global navigation, audio state, and emergency stop in one screen. Dense advanced controls remain reachable through local panel scrolling without moving the application shell.
