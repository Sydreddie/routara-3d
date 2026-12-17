"""Warehouse navigation grid and layout definition.

45 x 30 cells. Each cell represents a navigable floor position.
3D world coordinates <-> grid cell conversion is handled here.

The floor snapshot and routing obstacles are derived from the same footprints.
"""

from __future__ import annotations
from typing import Set, List, Tuple, Dict, Optional
from dataclasses import dataclass


@dataclass
class ZoneDef:
    zone_id: str
    zone_type: str  # pickup | delivery | restricted | charging | loading
    label: str
    x: float
    z: float
    width: float = 4.0
    depth: float = 4.0
    grid_row_min: int = 0
    grid_row_max: int = 0
    grid_col_min: int = 0
    grid_col_max: int = 0
    is_navigable: bool = True


@dataclass
class RackDef:
    rack_id: str
    x: float
    z: float
    width: float
    depth: float
    levels: int = 4
    grid_row_min: int = 0
    grid_row_max: int = 0
    grid_col_min: int = 0
    grid_col_max: int = 0


class WarehouseGrid:
    def __init__(self, rows: int = 30, cols: int = 45, cell_size: float = 2.0):
        self.rows = rows
        self.cols = cols
        self.cell_size = cell_size
        # World origin so grid maps to a centered warehouse.
        self.origin_x = -((cols * cell_size) / 2.0)
        self.origin_z = -((rows * cell_size) / 2.0)

        self.obstacles: Set[Tuple[int, int]] = set()
        self.restricted: Set[Tuple[int, int]] = set()
        self.navigable: Set[Tuple[int, int]] = set()
        self.zones: Dict[str, ZoneDef] = {}
        self.racks: List[RackDef] = []
        self.charging_stations: List[Dict] = []
        self.delivery_zones: List[Dict] = []
        self.pickup_zones: List[Dict] = []

        self._build_default_layout()

    # ---------------- coordinate conversion ----------------
    def world_to_grid(self, x: float, z: float) -> Tuple[int, int]:
        import math
        row = int(math.floor((z - self.origin_z) / self.cell_size))
        col = int(math.floor((x - self.origin_x) / self.cell_size))
        row = max(0, min(self.rows - 1, row))
        col = max(0, min(self.cols - 1, col))
        return (row, col)

    def grid_to_world(self, row: int, col: int) -> Tuple[float, float]:
        x = self.origin_x + col * self.cell_size + self.cell_size / 2.0
        z = self.origin_z + row * self.cell_size + self.cell_size / 2.0
        return (x, z)

    def is_navigable_cell(self, row: int, col: int) -> bool:
        if not (0 <= row < self.rows and 0 <= col < self.cols):
            return False
        if (row, col) in self.obstacles:
            return False
        if (row, col) in self.restricted:
            return False
        return True

    def rack_pickup(self, rack_id: str) -> Dict[str, object]:
        """Return the canonical aisle interaction point for a rack."""
        if rack_id not in self.rack_pickup_points:
            raise KeyError(f"Unknown rack {rack_id}")
        row, col = self.rack_pickup_points[rack_id]
        x, z = self.grid_to_world(row, col)
        return {"rack_id": rack_id, "row": row, "col": col, "x": x, "z": z}

    # ---------------- layout helpers ----------------
    def _add_rack(self, rack: RackDef) -> None:
        self.racks.append(rack)
        for r in range(rack.grid_row_min, rack.grid_row_max + 1):
            for c in range(rack.grid_col_min, rack.grid_col_max + 1):
                if 0 <= r < self.rows and 0 <= c < self.cols:
                    self.obstacles.add((r, c))

    def _add_zone(self, zone: ZoneDef) -> None:
        self.zones[zone.zone_id] = zone
        for r in range(zone.grid_row_min, zone.grid_row_max + 1):
            for c in range(zone.grid_col_min, zone.grid_col_max + 1):
                if 0 <= r < self.rows and 0 <= c < self.cols:
                    if not zone.is_navigable:
                        self.restricted.add((r, c))
                    else:
                        self.navigable.add((r, c))

    # ---------------- layout building ----------------
    def _build_default_layout(self) -> None:
        rows, cols = self.rows, self.cols

        # Perimeter walls
        for c in range(cols):
            self.obstacles.add((0, c))
            self.obstacles.add((rows - 1, c))
        for r in range(rows):
            self.obstacles.add((r, 0))
            self.obstacles.add((r, cols - 1))

        # Inclusive row/column bounds. Leave rows 14 and 15 clear across
        # the building and keep the original inventory faces on 3 and 25.
        self.facility = {"revision": "fulfilment-1", "racks": [], "fixtures": []}
        for name, r0, r1, c0, c1, levels in [
            ("A-01", 4, 11, 5, 8, 4), ("B-01", 4, 8, 11, 15, 4),
            ("C-01", 4, 11, 18, 19, 4), ("D-01", 4, 10, 24, 25, 4),
            ("E-01", 4, 12, 30, 32, 4), ("F-01", 4, 9, 37, 40, 3),
            ("A-02", 22, 24, 2, 7, 3), ("B-02", 21, 24, 10, 13, 3),
            ("C-02", 18, 24, 17, 18, 4), ("D-02", 17, 24, 24, 25, 4),
            ("E-02", 22, 24, 29, 34, 3), ("F-02", 23, 24, 37, 42, 2),
        ]:
            x, z = self.grid_to_world((r0+r1)/2, (c0+c1)/2)
            self._add_rack(RackDef("RACK-"+name, x, z, (c1-c0+1)*self.cell_size,
                                   (r1-r0+1)*self.cell_size, levels, r0, r1, c0, c1))
            self.facility["racks"].append(dict(id=name, levels=levels,
                rect=dict(rowMin=r0, rowMax=r1, colMin=c0, colMax=c1)))

        # Canonical aisle interaction point for every rack. These points are
        # shared by inventory, API task creation, bidding, routing and UI
        # telemetry; they are never inferred from an item/index position.
        rack_centres = (("A", 5), ("B", 11), ("C", 18), ("D", 25), ("E", 32), ("F", 39))
        self.rack_pickup_points: Dict[str, Tuple[int, int]] = {
            f"RACK-{letter}-01": (3, col) for letter, col in rack_centres
        }
        self.rack_pickup_points.update({
            f"RACK-{letter}-02": (25, col) for letter, col in rack_centres
        })

        for kind, r0, r1, c0, c1 in [
            ("pallet", 10, 11, 11, 14), ("pallet", 6, 10, 2, 4),
            ("pick", 17, 18, 4, 6), ("pick", 17, 18, 10, 12),
            ("charge", 12, 12, 21, 22),
            ("pack", 17, 18, 29, 31), ("roller", 17, 17, 32, 37),
            ("pack", 17, 18, 38, 40), ("pallet", 20, 20, 37, 40),
            ("pallet", 2, 2, 34, 37), ("pallet", 2, 2, 40, 42),
            ("pallet", 11, 12, 38, 40),
            ("column", 11, 11, 27, 27), ("column", 19, 19, 15, 15),
        ]:
            self.facility["fixtures"].append(dict(kind=kind, rowMin=r0, rowMax=r1,
                                                   colMin=c0, colMax=c1))
            self.obstacles.update((r, c) for r in range(r0, r1+1) for c in range(c0, c1+1))

        # --- Zones ---
        # Front staging / pickup zone (row 26-28, aisles)
        self._add_zone(ZoneDef("PICKUP-ZONE", "pickup", "Pickup / Staging", 0.0, 26.0, 16.0, 6.0,
                               26, 28, 2, 27, is_navigable=True))

        # Charging zone (front center)
        self._add_zone(ZoneDef("CHARGING-ZONE", "charging", "Charging Zone", 0.0, -1.0, 6.0, 4.0,
                               13, 14, 21, 22, is_navigable=True))

        # Delivery zones in the back aisle (row 2), one per rack block aisle
        self._add_zone(ZoneDef("DELIVERY-ZONE-01", "delivery", "Delivery Zone 01", -22.0, -26.0, 6.0, 4.0,
                               2, 2, 4, 6, is_navigable=True))
        self._add_zone(ZoneDef("DELIVERY-ZONE-02", "delivery", "Delivery Zone 02", -6.0, -26.0, 6.0, 4.0,
                               2, 2, 10, 12, is_navigable=True))
        self._add_zone(ZoneDef("DELIVERY-ZONE-03", "delivery", "Delivery Zone 03", 10.0, -26.0, 6.0, 4.0,
                               2, 2, 17, 19, is_navigable=True))
        self._add_zone(ZoneDef("DELIVERY-ZONE-04", "delivery", "Delivery Zone 04", 26.0, -26.0, 6.0, 4.0,
                               2, 2, 24, 26, is_navigable=True))

        # Packing & dispatch zones (front-left / front-right staging)
        self._add_zone(ZoneDef("PACKING-ZONE", "pickup", "Packing Zone", -26.0, 24.0, 8.0, 6.0,
                               26, 28, 2, 7, is_navigable=True))
        self._add_zone(ZoneDef("DISPATCH-ZONE", "delivery", "Dispatch Zone", 26.0, 24.0, 8.0, 6.0,
                               26, 28, 23, 28, is_navigable=True))

        # Buffer zones at the far left/right. Robots wait here after delivery.
        self._add_zone(ZoneDef("BUFFER-LEFT", "buffer", "Left Buffer", -41.0, -1.0, 4.0, 6.0,
                               13, 15, 1, 2, is_navigable=True))
        self._add_zone(ZoneDef("BUFFER-RIGHT", "buffer", "Right Buffer", 41.0, -1.0, 4.0, 6.0,
                               13, 15, 42, 43, is_navigable=True))

        # Restricted zone (high voltage) - off the aisles
        self._add_zone(ZoneDef("RESTRICTED-HV", "restricted", "Restricted - High Voltage", -38.0, -30.0, 6.0, 6.0,
                               2, 4, 2, 4, is_navigable=False))

        # Charging station coordinates (world + grid)
        self.charging_stations = [
            dict(station_id=f"CS-{i:02}", x=x, z=z, grid_row=13, grid_col=col)
            for i, col in enumerate((21, 22), 1) for x, z in [self.grid_to_world(13, col)]
        ]

        # Delivery zone destination list (valid unloading locations) - world coords
        # These are the exact centres of the navigable grid cells, so clicking a
        # zone marker in the 3D scene always resolves back to the same (row, col).
        self.delivery_zones = [
            {"zone_id": "DELIVERY-ZONE-01", "x": -34.0, "z": -25.0, "row": 2, "col": 5, "label": "DELIVERY-ZONE-01"},
            {"zone_id": "DELIVERY-ZONE-02", "x": -22.0, "z": -25.0, "row": 2, "col": 11, "label": "DELIVERY-ZONE-02"},
            {"zone_id": "DELIVERY-ZONE-03", "x": -8.0, "z": -25.0, "row": 2, "col": 18, "label": "DELIVERY-ZONE-03"},
            {"zone_id": "DELIVERY-ZONE-04", "x": 6.0, "z": -25.0, "row": 2, "col": 25, "label": "DELIVERY-ZONE-04"},
        ]

        # Pickup zones
        self.pickup_zones = [
            {"zone_id": "PICKUP-ZONE", "x": 0.0, "z": 26.0, "row": 27, "col": 14, "label": "PICKUP-ZONE"},
            {"zone_id": "PACKING-ZONE", "x": -26.0, "z": 24.0, "row": 27, "col": 4, "label": "PACKING-ZONE"},
        ]
        self.dispatch_zone = {"zone_id": "DISPATCH-ZONE", "x": 0.0, "z": 25.0, "row": 27, "col": 25, "label": "DISPATCH-ZONE"}
        self.dispatch_zone["x"], self.dispatch_zone["z"] = self.grid_to_world(27, 25)
        for location in self.delivery_zones + self.pickup_zones:
            location["x"], location["z"] = self.grid_to_world(location["row"], location["col"])

        for zone in self.zones.values():
            zone.x, zone.z = self.grid_to_world((zone.grid_row_min + zone.grid_row_max)/2,
                                                (zone.grid_col_min + zone.grid_col_max)/2)
            zone.width = (zone.grid_col_max - zone.grid_col_min + 1) * self.cell_size
            zone.depth = (zone.grid_row_max - zone.grid_row_min + 1) * self.cell_size
        self.navigable.clear()
        # All non-obstacle interior cells are navigable
        for r in range(1, rows - 1):
            for c in range(1, cols - 1):
                if (r, c) not in self.obstacles and (r, c) not in self.restricted:
                    self.navigable.add((r, c))

    def get_valid_destinations(self) -> List[Dict]:
        return [*self.delivery_zones, self.dispatch_zone]

    def validate_destination(self, row: int, col: int) -> Dict:
        """Validate whether a grid cell is a legal delivery destination."""
        valid = self.is_navigable_cell(row, col)
        reason = ""
        if not valid:
            if (row, col) in self.obstacles:
                reason = "Location inside storage rack or wall"
            elif (row, col) in self.restricted:
                reason = "Location inside restricted zone"
            else:
                reason = "Out of bounds"
        else:
            # Must be within 2 cells of a delivery zone
            in_zone = False
            for z in self.get_valid_destinations():
                if abs(row - z["row"]) <= 2 and abs(col - z["col"]) <= 2:
                    in_zone = True
                    break
            if not in_zone:
                valid = False
                reason = "Not a permitted unloading location"
        return {"valid": valid, "row": row, "col": col, "reason": reason}
