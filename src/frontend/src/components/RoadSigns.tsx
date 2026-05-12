/**
 * RoadSigns – renders 3D road sign meshes in the scene.
 * Signs are purely visual; gameplay logic lives in SignSystem.tsx.
 *
 * Sign anatomy (all local space, Y-up):
 *  - Post: cylinder from y=0 to y=2.4
 *  - Board: box at y=2.7
 */

interface SignProps {
  position: [number, number, number];
  /** Face toward road center (sign is on edge, faces inward) */
  facingSign?: number; // +1 or -1 → rotation around Y
}

// ─── Shared geometry colors ──────────────────────────────────────────────────
const POST_COLOR = "#888888";
const BOARD_RED = "#cc1111";
const BOARD_WHITE = "#f5f5f0";
const BOARD_YELLOW = "#f5c800";
// const BOARD_BLUE    = "#1155cc"; // reserved for future sign types
const TEXT_DARK = "#111111";

function SignPost({ position, facingSign = 1 }: SignProps) {
  const yRot = facingSign > 0 ? -Math.PI / 2 : Math.PI / 2;
  return (
    <group position={position} rotation={[0, yRot, 0]}>
      {/* Post */}
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 2.4, 8]} />
        <meshStandardMaterial
          color={POST_COLOR}
          metalness={0.6}
          roughness={0.4}
        />
      </mesh>
      {/* Post cap */}
      <mesh position={[0, 2.42, 0]}>
        <sphereGeometry args={[0.06, 6, 6]} />
        <meshStandardMaterial
          color={POST_COLOR}
          metalness={0.6}
          roughness={0.4}
        />
      </mesh>
    </group>
  );
}

// ─── Stop Sign ────────────────────────────────────────────────────────────────
export function StopSign({ position, facingSign = 1 }: SignProps) {
  const yRot = facingSign > 0 ? -Math.PI / 2 : Math.PI / 2;
  return (
    <group position={position}>
      <SignPost position={[0, 0, 0]} facingSign={facingSign} />
      <group position={[0, 2.7, 0]} rotation={[0, yRot, 0]}>
        {/* Octagon approximated as a box with chamfered corners overlay */}
        <mesh castShadow>
          <boxGeometry args={[0.72, 0.72, 0.06]} />
          <meshStandardMaterial
            color={BOARD_RED}
            metalness={0.1}
            roughness={0.5}
          />
        </mesh>
        {/* White border */}
        <mesh position={[0, 0, 0.032]}>
          <boxGeometry args={[0.64, 0.64, 0.01]} />
          <meshStandardMaterial
            color={BOARD_WHITE}
            metalness={0.05}
            roughness={0.6}
          />
        </mesh>
        {/* "STOP" text as 4 thin boxes spelling it out abstractly */}
        <mesh position={[0, 0, 0.038]}>
          <boxGeometry args={[0.44, 0.08, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
        <mesh position={[0, 0.12, 0.038]}>
          <boxGeometry args={[0.44, 0.04, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
        <mesh position={[0, -0.12, 0.038]}>
          <boxGeometry args={[0.44, 0.04, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
        {/* S letter hint — vertical */}
        <mesh position={[-0.18, 0, 0.038]}>
          <boxGeometry args={[0.04, 0.32, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
        {/* P */}
        <mesh position={[-0.06, 0.06, 0.038]}>
          <boxGeometry args={[0.04, 0.2, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
        {/* O */}
        <mesh position={[0.06, 0, 0.038]}>
          <boxGeometry args={[0.04, 0.32, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
        {/* T */}
        <mesh position={[0.18, 0, 0.038]}>
          <boxGeometry args={[0.04, 0.32, 0.005]} />
          <meshStandardMaterial color={BOARD_RED} />
        </mesh>
      </group>
    </group>
  );
}

// ─── Speed Limit Sign ─────────────────────────────────────────────────────────
export function SpeedLimitSign({
  position,
  limit,
  facingSign = 1,
}: SignProps & { limit: number }) {
  const yRot = facingSign > 0 ? -Math.PI / 2 : Math.PI / 2;
  return (
    <group position={position}>
      <SignPost position={[0, 0, 0]} facingSign={facingSign} />
      <group position={[0, 2.7, 0]} rotation={[0, yRot, 0]}>
        {/* Background board */}
        <mesh castShadow>
          <boxGeometry args={[0.7, 0.85, 0.06]} />
          <meshStandardMaterial
            color={BOARD_WHITE}
            metalness={0.05}
            roughness={0.5}
          />
        </mesh>
        {/* Red border */}
        <mesh position={[0, 0, 0.032]}>
          <boxGeometry args={[0.62, 0.78, 0.01]} />
          <meshStandardMaterial
            color={BOARD_RED}
            metalness={0.05}
            roughness={0.5}
          />
        </mesh>
        {/* Inner white */}
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.54, 0.7, 0.01]} />
          <meshStandardMaterial color={BOARD_WHITE} />
        </mesh>
        {/* "SPEED LIMIT" label bar */}
        <mesh position={[0, 0.26, 0.05]}>
          <boxGeometry args={[0.5, 0.12, 0.008]} />
          <meshStandardMaterial color={TEXT_DARK} />
        </mesh>
        {/* Number representation — thick horizontal bars */}
        {/* Render limit as two digit blocks */}
        {limit === 40 && (
          <>
            <mesh position={[-0.09, -0.05, 0.05]}>
              <boxGeometry args={[0.14, 0.28, 0.01]} />
              <meshStandardMaterial color={TEXT_DARK} />
            </mesh>
            <mesh position={[0.09, -0.05, 0.05]}>
              <boxGeometry args={[0.14, 0.28, 0.01]} />
              <meshStandardMaterial color={TEXT_DARK} />
            </mesh>
          </>
        )}
        {limit === 20 && (
          <>
            <mesh position={[-0.09, -0.05, 0.05]}>
              <boxGeometry args={[0.14, 0.22, 0.01]} />
              <meshStandardMaterial color={TEXT_DARK} />
            </mesh>
            <mesh position={[0.09, -0.05, 0.05]}>
              <boxGeometry args={[0.14, 0.22, 0.01]} />
              <meshStandardMaterial color={TEXT_DARK} />
            </mesh>
          </>
        )}
        {/* "km/h" bar */}
        <mesh position={[0, -0.27, 0.05]}>
          <boxGeometry args={[0.44, 0.08, 0.008]} />
          <meshStandardMaterial color={TEXT_DARK} />
        </mesh>
      </group>
    </group>
  );
}

// ─── Turn Sign ────────────────────────────────────────────────────────────────
export function TurnSign({
  position,
  direction,
  facingSign = 1,
}: SignProps & { direction: "left" | "right" }) {
  const yRot = facingSign > 0 ? -Math.PI / 2 : Math.PI / 2;
  const arrowScale = direction === "left" ? -1 : 1;
  return (
    <group position={position}>
      <SignPost position={[0, 0, 0]} facingSign={facingSign} />
      <group position={[0, 2.7, 0]} rotation={[0, yRot, 0]}>
        {/* Board */}
        <mesh castShadow>
          <boxGeometry args={[0.7, 0.7, 0.06]} />
          <meshStandardMaterial
            color={BOARD_YELLOW}
            metalness={0.1}
            roughness={0.4}
          />
        </mesh>
        {/* Black border */}
        <mesh position={[0, 0, 0.032]}>
          <boxGeometry args={[0.62, 0.62, 0.01]} />
          <meshStandardMaterial color={TEXT_DARK} />
        </mesh>
        {/* Yellow inner */}
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.54, 0.54, 0.01]} />
          <meshStandardMaterial color={BOARD_YELLOW} />
        </mesh>
        {/* Arrow body */}
        <mesh position={[arrowScale * 0.04, 0, 0.05]}>
          <boxGeometry args={[0.28, 0.1, 0.012]} />
          <meshStandardMaterial color={TEXT_DARK} />
        </mesh>
        {/* Arrow head (triangle via box rotated 45°) */}
        <mesh
          position={[arrowScale * 0.2, 0, 0.05]}
          rotation={[0, 0, direction === "left" ? -Math.PI / 4 : Math.PI / 4]}
        >
          <boxGeometry args={[0.18, 0.18, 0.012]} />
          <meshStandardMaterial color={TEXT_DARK} />
        </mesh>
        {/* Arrow tail — vertical bar */}
        <mesh position={[arrowScale * -0.1, -0.1, 0.05]}>
          <boxGeometry args={[0.1, 0.2, 0.012]} />
          <meshStandardMaterial color={TEXT_DARK} />
        </mesh>
      </group>
    </group>
  );
}

// ─── Active Sign Glow (highlight when approaching) ───────────────────────────
export function SignGlow({ position }: { position: [number, number, number] }) {
  return (
    <pointLight
      position={[position[0], position[1] + 2.8, position[2]]}
      color="#ffe080"
      intensity={3}
      distance={6}
    />
  );
}

// ─── Road Signs Scene Component ───────────────────────────────────────────────
import { useGameStore } from "../store/gameStore";
import type { RoadSign } from "../types/game";

function renderSign(sign: RoadSign) {
  const [x, , z] = sign.position;
  const facing = x > 0 ? -1 : 1; // signs on right side face left, left side face right
  const pos: [number, number, number] = [x, 0, z];

  switch (sign.type) {
    case "stop":
      return <StopSign key={sign.id} position={pos} facingSign={facing} />;
    case "speed_limit":
      return (
        <SpeedLimitSign
          key={sign.id}
          position={pos}
          limit={sign.speedLimit ?? 40}
          facingSign={facing}
        />
      );
    case "turn_left":
      return (
        <TurnSign
          key={sign.id}
          position={pos}
          direction="left"
          facingSign={facing}
        />
      );
    case "turn_right":
      return (
        <TurnSign
          key={sign.id}
          position={pos}
          direction="right"
          facingSign={facing}
        />
      );
    default:
      return null;
  }
}

export default function RoadSigns() {
  const signs = useGameStore((s) => s.signs);
  const activeSignId = useGameStore((s) => s.activeSignId);
  const activeSign = signs.find((s) => s.id === activeSignId);

  return (
    <group>
      {signs.map(renderSign)}
      {activeSign && !activeSign.triggered && (
        <SignGlow position={activeSign.position as [number, number, number]} />
      )}
    </group>
  );
}
