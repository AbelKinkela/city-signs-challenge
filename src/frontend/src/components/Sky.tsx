/**
 * Sky – large sphere with vertex-color gradient.
 * Deep blue at top → light blue at 60° → warm orange-white near horizon.
 * Rendered with THREE.BackSide so it's visible from inside.
 * No textures — pure vertex color interpolation.
 */

import { useMemo } from "react";
import * as THREE from "three";

const SKY_RADIUS = 1000;

export default function Sky() {
  const geometry = useMemo(() => {
    const geo = new THREE.SphereGeometry(SKY_RADIUS, 32, 24);
    const colors: number[] = [];
    const posArr = geo.attributes.position.array as Float32Array;
    const count = posArr.length / 3;

    // Colour stops
    const deepBlue = new THREE.Color("#1a3a6b");
    const skyBlue = new THREE.Color("#87ceeb");
    const horizon = new THREE.Color("#ffe0c0");

    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const y = posArr[i * 3 + 1];
      // normalised height: -1 (bottom) to +1 (top)
      const t = y / SKY_RADIUS; // -1..1

      if (t >= 0) {
        // top half: deep blue (t=1) → sky blue (t=0)
        tmp.lerpColors(skyBlue, deepBlue, t);
      } else {
        // bottom half: horizon (t=-1) → sky blue (t=0)
        tmp.lerpColors(horizon, skyBlue, -t);
      }

      colors.push(tmp.r, tmp.g, tmp.b);
    }

    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, []);

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} />
    </mesh>
  );
}
