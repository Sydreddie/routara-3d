import { describe, it, expect } from "vitest"
import { PerspectiveCamera, Spherical, Vector3 } from "three"
import { frameDistance } from "./framing"

describe("warehouse framing", () => {
  for (const aspect of [0.65, 1, 1.6, 2.4]) {
    for (const [phi, theta] of [[0.0001,0],[0.54,0],[Math.acos(1/Math.sqrt(3)),Math.PI/4]]) {
      it(`fits all corners at ${aspect} and inclination ${phi}`, () => {
        const camera = new PerspectiveCamera(58,aspect,0.1,1500)
        const distance = frameDistance(90,60,6,58,aspect,phi,theta)
        camera.position.setFromSpherical(new Spherical(distance,phi,theta))
        camera.lookAt(0,0,0)
        camera.updateMatrixWorld()
        for (const x of [-45,45]) for (const y of [0,6]) for (const z of [-30,30]) {
          const p = new Vector3(x,y,z).project(camera)
          expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(.92)
          expect(Math.abs(p.z)).toBeLessThan(1)
        }
      })
    }
  }
})
