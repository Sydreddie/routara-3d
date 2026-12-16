import { Spherical, Vector3 } from "three"

// For each corner solve the horizontal and vertical perspective constraints
// in camera space. Target is on the floor at the footprint centre.
export function frameDistance(width: number, depth: number, height: number,
  fov: number, aspect: number, phi: number, theta: number) {
  const back = new Vector3().setFromSpherical(new Spherical(1, phi, theta))
  const right = new Vector3(Math.cos(theta), 0, -Math.sin(theta))
  const up = new Vector3().crossVectors(back, right)
  const tan = Math.tan(fov * Math.PI / 360)
  let distance = 0
  for (const x of [-width/2, width/2])
    for (const y of [0, height])
      for (const z of [-depth/2, depth/2]) {
        const corner = new Vector3(x,y,z)
        distance = Math.max(distance, corner.dot(back) + 1.1 *
          Math.max(Math.abs(corner.dot(right)) / aspect, Math.abs(corner.dot(up))) / tan)
      }
  return distance
}
