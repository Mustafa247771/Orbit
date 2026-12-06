/* eslint-disable react/no-unknown-property -- React Three Fiber props, not HTML attributes. */
import { Canvas, useFrame, type RootState } from "@react-three/fiber/native";
import { useRef } from "react";
import { View } from "react-native";
import * as THREE from "three";

import { quietPixelStorei } from "@/components/three/expoGl";
import { useReduceMotion } from "@/viewmodels/useReduceMotion";
import colors from "@/theme/colors";
import type {
  ArrowTone,
  CameraFinderState,
} from "../viewmodels/useCameraFinder";
import {
  ARROW_SCALE,
  STAR_CENTRE_Y,
  STAR_PULSE,
  dartGeometry,
  dartOutline,
  orientArrow,
  starGeometry,
} from "./arrowGeometry";

// The fov is the one screenPosition in model/pointing.ts uses, so the arrow's
// axis converges on the ring. Without `rotation` r3f turns the camera to look
// at the origin. Kept outside the component so re-renders pass the same object.
const CAMERA = {
  position: [0, 0, 0] as [number, number, number],
  rotation: [0, 0, 0] as [number, number, number],
  fov: 60,
};

// Under the reticle and above the bottom text whichever way it points: the
// arrow reaches about 0.5 from this pivot (arrowReach), and at this depth the
// view is 1.7 tall to either side of the centre.
const POSITION = [0, -0.6, -3] as const;

const TONES: Record<
  ArrowTone,
  { body: string; light: string; opacity: number; pulse: number }
> = {
  seeking: { body: colors.cyan, light: colors.ice, opacity: 1, pulse: 3 },
  aligned: { body: colors.accent, light: colors.ice, opacity: 1, pulse: 8 },
  below: { body: colors.gold, light: colors.gold, opacity: 0.7, pulse: 2 },
};

// Per second; the sensors only report about every 100 ms.
const EASE_RATE = 12;
const SPIN_RATE = 0.8;

// Scratch value, so no frame allocates.
const goal = new THREE.Quaternion();

function prepare(state: RootState) {
  quietPixelStorei(state);
  // The camera preview shows through everything but the arrow.
  state.gl.setClearColor(colors.space, 0);
}

type Arrow = NonNullable<CameraFinderState["arrow"]>;

/** A 3D arrow over the camera preview, pointing at the target in space. */
export function CameraArrow3D({ arrow }: { arrow: Arrow }) {
  const reduceMotion = useReduceMotion();

  return (
    <View pointerEvents="none" className="absolute inset-0">
      <Canvas pointerEvents="none" camera={CAMERA} onCreated={prepare}>
        <ambientLight intensity={0.55} />
        <directionalLight position={[2, 3, 2]} intensity={1.2} />
        <directionalLight position={[-3, 0, 1]} intensity={0.45} />
        <Pointer arrow={arrow} snap={reduceMotion} />
      </Canvas>
    </View>
  );
}

function Pointer({ arrow, snap }: { arrow: Arrow; snap: boolean }) {
  const holder = useRef<THREE.Group>(null);
  const sparkle = useRef<THREE.Group>(null);
  const placed = useRef(false);
  const time = useRef(0);
  const { body, light, opacity, pulse } = TONES[arrow.tone];

  useFrame((_, delta) => {
    const object = holder.current;
    if (!object) return;
    const { x, y, z } = arrow.direction;
    // Three's camera looks down -z.
    orientArrow({ x, y, z: -z }, goal);
    // The first frame snaps too, or the arrow would swing in from straight up.
    if (snap || !placed.current) object.quaternion.copy(goal);
    else object.quaternion.slerp(goal, 1 - Math.exp(-EASE_RATE * delta));
    placed.current = true;

    // The star turns about the arrow's axis and breathes; faster once aligned.
    const star = sparkle.current;
    if (star && !snap) {
      time.current += delta;
      star.rotation.y = time.current * SPIN_RATE;
      star.scale.setScalar(
        1 + STAR_PULSE * Math.sin(time.current * pulse),
      );
    }
  });

  // Always transparent: switching it later would need a new shader.
  const star = (
    <mesh geometry={starGeometry()} dispose={null}>
      <meshBasicMaterial
        color={light}
        side={THREE.DoubleSide}
        toneMapped={false}
        transparent
        opacity={opacity}
      />
    </mesh>
  );

  return (
    <group ref={holder} position={POSITION}>
      <group scale={ARROW_SCALE}>
        <mesh geometry={dartGeometry()} dispose={null}>
          <meshStandardMaterial
            color={body}
            emissive={body}
            emissiveIntensity={0.55}
            roughness={0.35}
            metalness={0.45}
            toneMapped={false}
            transparent
            opacity={opacity}
          />
        </mesh>
        <lineSegments geometry={dartOutline()} dispose={null}>
          <lineBasicMaterial
            color={light}
            toneMapped={false}
            transparent
            opacity={opacity}
          />
        </lineSegments>
        <group ref={sparkle} position={[0, STAR_CENTRE_Y, 0]}>
          {star}
          <group rotation={[0, Math.PI / 2, 0]}>{star}</group>
        </group>
      </group>
    </group>
  );
}
