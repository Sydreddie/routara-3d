# Camera fixes and evidence

The original rig placed the camera at a constant offset scaled by panel proportions. Its layout effect repositioned the camera, its follow path could fall back to the first robot and the toolbar maintained separate state. Overhead beams obscured the grid and fixed-size HTML labels overlapped in oblique views.

## Implementation

- WarehouseScene retains Drei OrbitControls and the demand renderer. CameraRig runs after the controls update, caps frame delta at 80 ms and interpolates spherical angles along the short arc with exponential time-based smoothing.
- framing.ts projects eight corners of the 90 × 60 × 6 operational volume onto the view axes. Each corner imposes a horizontal and vertical distance constraint plus its depth. The maximum with 10% padding fits the active aspect and vertical FOV.
- Top uses a 0.0001 radian offset to avoid a pole singularity. Isometric uses a 45 degree azimuth and architectural inclination in perspective. Reset fits the floor and resets the target. Pan stays on the footprint. Orbit distance starts at 14 and the lower viewing angle keeps the eye above the racks.
- Follow tracks only the selected robot with a 24-unit offset. Missing targets release tracking. Wheel or drag beyond the movement threshold hands back control. Pointer-up and cancellation clear gesture state. Camera listeners are disposed through AbortController.
- The open roof preserves floor geometry. Styling uses brighter neutral fill, smaller markers and visibility checks about every 90 ms during camera movement. Selection takes precedence. Menus remain available when markers are hidden.

## Evidence

Twelve Vitest projection cases cover three presets and four aspect ratios. Local browser checks included multiple drags, both simulated wheel directions, repeated zoom-out, rotate and tilt controls, cinematic, fit, top, isometric, rack and destination selection, moving robot follow, explicit exit, manual interruption, failure while tracking, collapse and expand, panel full screen, route changes and 2D/3D switching. Full screen widened the canvas from 856 to 1416 px at 1440 × 900. At default framing 17 location buttons were present. Isometric suppressed one overlap and repeated zoom-out suppressed six. The 3D map stayed available at all four requested sizes.

Limits include unmeasured GPU frame-time distribution, no dedicated right-drag automation, no forced pointer-cancel or context-loss tests and no exhaustive proof against intersection at every camera pose. Remounting the 3D view starts a fitted view. Manual framing is preserved while mounted. Full screen maximizes the map within the application.
