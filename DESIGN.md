# ROUTARA design direction

## Design read

This is a fulfilment control room for warehouse operators, robotics engineers and evaluators. ENERGY 2, RHYTHM 2, MOTION 1. Use the floor plan and moving fleet to establish identity. Keep the surrounding instruments quiet enough to follow a single robot through an incident.

## What belongs on screen

The overview answers where work is moving and which robots are available. The warehouse pairs the floor with an order inspector. Fleet exposes individual vehicles. Delivery records requests, while Tasks orders work by priority or age. Coordination explains ownership. Communication isolates link faults. Failure Lab handles intervention and recovery. Scenarios control repeatable comparisons. Analytics measures results. Logs provide a searchable record. Settings controls the display.

## Visual system

- Charcoal work surface, graphite instruments, warm paper in light mode. Use amber for the selected view and primary action. Green signals availability, ochre indicates a wait, red denotes a fault. Keep vehicle colors consistent with the engine. Pair state colors with words.
- IBM Plex Sans provides open numerals and distinct letter shapes in dense registers. Tabular numbers keep changing readings aligned. Use monospace for robot and task IDs. Small uppercase labels distinguish navigation groups from links.
- Use the existing route mark and repeat its angle in directional cues. Keep familiar Lucide line symbols for actions and destinations. Outward arrows identify links into detailed workspaces. A left indicator identifies the current route.
- Separate sections by 16 to 24 px and related inputs by 8 to 12 px. Use dividers for rows, 4 to 6 px corners for controls and 10 px corners for work areas. Reserve elevation and background dimming for overlays. Keep the floor grid for cell alignment and safety paint for travel corridors.
- Keep the 3D floor dark in both themes to preserve the meaning of route colors. Use a compact rail at tablet widths and a dismissible menu on phones. Keep tables scrollable within their region. Give keyboard and touch users equivalent controls. Honor reduced motion for transitions.
- Live robot movement conveys position and heading. Camera transitions preserve spatial orientation. Continuous orbit requires an explicit command. Use no decorative loops. The time-series fill differentiates completed counts from the pending line.

## Engineering contract

Use the 30 by 45 navigation grid with 2 m cells. Derive physical fixtures, rack extents and pickup points from the same layout used by routing. Floor paint may cross walkable cells. Solid objects must fit inside blocked cells. Keep the four delivery points, dispatch, two charge pads, five home cells and inventory IDs compatible. Test both allocation modes, route connectivity and camera recovery after changes.

The design follows the DURING workflow in [anti-slop](https://github.com/miqdadbadjuber/anti-slop/tree/823aa67) with the UI and responsive checklists. Record the delivery gate separately from the engineering tests.
