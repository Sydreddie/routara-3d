# Design references

The following product documentation and interfaces informed the second pass. The drawings, routing mark, CSS and scene remain local to ROUTARA.

| Product and source | Observation | Application |
|---|---|---|
| [Foxglove 3D panel](https://docs.foxglove.dev/docs/visualization/panels/3d) | Tracking is an explicit relationship between camera and display frame. | Follow uses the selected AMR's position, keeps its own orientation and exits on manual navigation. |
| [Formant Operations](https://www.formant.ai/operations) | Fleet monitoring leads into individual robot telemetry and incident handling. | Keep the floor visible beside availability and connect robot inspection to the warehouse. |
| [OTTO Fleet Manager](https://ottomotors.com/fleet-manager/) | Mission execution and vehicle health share the operational workspace. | Task IDs and current owner connect the queue to the failure and fleet views. |
| [Grafana Logs](https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/visualizations/logs/) | Details and severity provide context for a compact event stream. | Expand individual descriptions, freeze updates, filter by severity and export a bounded selection. |
| [IBM Carbon tables](https://carbondesignsystem.com/components/data-table/usage/) | Search and related actions sit close to the rows they affect. | Put task and fleet filters directly above their tables. |
| [GitHub Primer DataTable](https://primer.style/product/components/data-table/) | Header structure and meaningful row actions help readers scan structured data. | Use consistent columns and a keyboard-accessible robot identity to open telemetry. |
| [Linear display options](https://linear.app/docs/display-options) | Users can change presentation without changing underlying records. | Retain detailed monitoring cards alongside an operational fleet table and persist map options. |
| [Isaac Sim basic usage](https://docs.isaacsim.omniverse.nvidia.com/latest/introduction/quickstart_isaacsim.html) | Camera navigation and playback serve separate purposes. | Keep view commands inside the canvas and simulation speed and pause in the shell. |

Technical references included [Three.js OrbitControls](https://threejs.org/docs/pages/OrbitControls.html) and [React Three Fiber hooks](https://r3f.docs.pmnd.rs/api/hooks). Tailwind Plus required login. No gated assets were used.

## Development branch visual update

The operations view now opens on the live 3D floor with an adjacent 2D selector. Navigation groups daily operations, simulation tools and system pages. Battery meters and text values use telemetry. The warm accent marks selection and primary actions, while robot identity colors still match the map. IBM Plex Sans Variable ships locally via Fontsource under OFL-1.1. No external font request is required.
