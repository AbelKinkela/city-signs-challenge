import { forwardRef } from "react";
import * as THREE from "three";

interface CarMeshProps {
  /** Optional body color override — used by AI traffic cars */
  bodyColor?: string;
}

/**
 * Low-poly sedan mesh — pure Three.js geometry, no external model files.
 * The group origin is at the car's physics center of mass.
 */
const CarMesh = forwardRef<THREE.Group, CarMeshProps>(
  ({ bodyColor = "#3a4d5c" }, ref) => {
    const cabinColor = bodyColor === "#3a4d5c" ? "#2d3d4a" : bodyColor;
    return (
      // Rotate 180° around Y so the mesh's visual front (+Z) aligns with the
      // physics forward direction (-Z). Without this the car drives backwards
      // and lights appear on the wrong ends.
      <group ref={ref} rotation={[0, Math.PI, 0]}>
        {/* ── Main body ── */}
        <mesh castShadow position={[0, 0, 0]}>
          <boxGeometry args={[1.8, 0.5, 4.2]} />
          <meshStandardMaterial
            color={bodyColor}
            metalness={0.55}
            roughness={0.45}
          />
        </mesh>

        {/* ── Cabin / roof ── */}
        <mesh castShadow position={[0, 0.56, -0.18]}>
          <boxGeometry args={[1.52, 0.46, 2.1]} />
          <meshStandardMaterial
            color={cabinColor}
            metalness={0.4}
            roughness={0.55}
          />
        </mesh>

        {/* ── Windshield (front) ── */}
        <mesh position={[0, 0.54, 0.92]}>
          <planeGeometry args={[1.36, 0.52]} />
          <meshStandardMaterial
            color="#6fa8c0"
            transparent
            opacity={0.55}
            side={THREE.FrontSide}
            metalness={0.1}
            roughness={0.05}
          />
        </mesh>

        {/* ── Rear window ── */}
        <mesh position={[0, 0.52, -1.22]}>
          <planeGeometry args={[1.34, 0.48]} />
          <meshStandardMaterial
            color="#4a7a90"
            transparent
            opacity={0.5}
            side={THREE.FrontSide}
            metalness={0.1}
            roughness={0.05}
          />
        </mesh>

        {/* ── Front bumper ── */}
        <mesh castShadow position={[0, -0.06, 2.25]}>
          <boxGeometry args={[1.72, 0.28, 0.22]} />
          <meshStandardMaterial
            color="#28363f"
            metalness={0.3}
            roughness={0.7}
          />
        </mesh>

        {/* ── Rear bumper ── */}
        <mesh castShadow position={[0, -0.06, -2.25]}>
          <boxGeometry args={[1.72, 0.28, 0.22]} />
          <meshStandardMaterial
            color="#28363f"
            metalness={0.3}
            roughness={0.7}
          />
        </mesh>

        {/* ── Headlights (pair) ── */}
        <mesh position={[0.62, 0.04, 2.37]}>
          <boxGeometry args={[0.32, 0.16, 0.06]} />
          <meshStandardMaterial
            color="#e8f0ff"
            emissive="#ffffff"
            emissiveIntensity={0.4}
          />
        </mesh>
        <mesh position={[-0.62, 0.04, 2.37]}>
          <boxGeometry args={[0.32, 0.16, 0.06]} />
          <meshStandardMaterial
            color="#e8f0ff"
            emissive="#ffffff"
            emissiveIntensity={0.4}
          />
        </mesh>

        {/* ── Taillights (pair) ── */}
        <mesh position={[0.62, 0.04, -2.37]}>
          <boxGeometry args={[0.32, 0.16, 0.06]} />
          <meshStandardMaterial
            color="#cc2020"
            emissive="#ff2020"
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh position={[-0.62, 0.04, -2.37]}>
          <boxGeometry args={[0.32, 0.16, 0.06]} />
          <meshStandardMaterial
            color="#cc2020"
            emissive="#ff2020"
            emissiveIntensity={0.35}
          />
        </mesh>

        {/* ── Wheels — FR / FL / RR / RL ── */}
        {/* Front-right */}
        <mesh
          castShadow
          position={[1.02, -0.22, 1.38]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.35, 0.35, 0.25, 16]} />
          <meshStandardMaterial
            color="#1a1a1a"
            metalness={0.3}
            roughness={0.8}
          />
        </mesh>
        {/* Front-right rim */}
        <mesh position={[1.16, -0.22, 1.38]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 8]} />
          <meshStandardMaterial
            color="#888888"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>

        {/* Front-left */}
        <mesh
          castShadow
          position={[-1.02, -0.22, 1.38]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.35, 0.35, 0.25, 16]} />
          <meshStandardMaterial
            color="#1a1a1a"
            metalness={0.3}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[-1.16, -0.22, 1.38]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 8]} />
          <meshStandardMaterial
            color="#888888"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>

        {/* Rear-right */}
        <mesh
          castShadow
          position={[1.02, -0.22, -1.38]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.35, 0.35, 0.25, 16]} />
          <meshStandardMaterial
            color="#1a1a1a"
            metalness={0.3}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[1.16, -0.22, -1.38]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 8]} />
          <meshStandardMaterial
            color="#888888"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>

        {/* Rear-left */}
        <mesh
          castShadow
          position={[-1.02, -0.22, -1.38]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.35, 0.35, 0.25, 16]} />
          <meshStandardMaterial
            color="#1a1a1a"
            metalness={0.3}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[-1.16, -0.22, -1.38]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 8]} />
          <meshStandardMaterial
            color="#888888"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>

        {/* ── Side mirrors ── */}
        <mesh position={[0.97, 0.24, 0.88]}>
          <boxGeometry args={[0.14, 0.08, 0.2]} />
          <meshStandardMaterial
            color="#2d3d4a"
            metalness={0.4}
            roughness={0.5}
          />
        </mesh>
        <mesh position={[-0.97, 0.24, 0.88]}>
          <boxGeometry args={[0.14, 0.08, 0.2]} />
          <meshStandardMaterial
            color="#2d3d4a"
            metalness={0.4}
            roughness={0.5}
          />
        </mesh>
      </group>
    );
  },
);

CarMesh.displayName = "CarMesh";
export default CarMesh;
