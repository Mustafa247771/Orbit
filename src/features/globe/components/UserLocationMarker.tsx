import { useFrame } from "@react-three/fiber/native";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { geodeticToScene } from "@/core/orbit/frames";
import type { Coordinates } from "@/core/location/location";
import colors from "@/theme/colors";

const SURFACE = 1.004;
const DOT_RADIUS = 0.014;
// Cyan: not used by any satellite family, so the marker stands out from the orbit paths.
const MARKER_COLOR = colors.cyan;
const PULSE_SECONDS = 2;
const FORWARD = new THREE.Vector3(0, 0, 1);

type UserLocationMarkerProps = {
  coordinates: Coordinates;
  reduceMotion: boolean;
};

/** "You are here": an accent dot with a soft ring. Place it inside the rotating Earth group. */
export function UserLocationMarker({
  coordinates,
  reduceMotion,
}: UserLocationMarkerProps) {
  const ring = useRef<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>(null);
  const { position, facing } = useMemo(() => {
    const { x, y, z } = geodeticToScene(coordinates, SURFACE);
    const normal = new THREE.Vector3(x, y, z).normalize();
    return {
      position: [x, y, z] as const,
      facing: new THREE.Quaternion().setFromUnitVectors(FORWARD, normal),
    };
  }, [coordinates]);

  useFrame(({ clock }) => {
    if (!ring.current || reduceMotion) return;
    const phase = (clock.getElapsedTime() % PULSE_SECONDS) / PULSE_SECONDS;
    ring.current.scale.setScalar(1 + phase);
    ring.current.material.opacity = 0.7 * (1 - phase);
  });

  return (
    <group position={position} quaternion={facing}>
      <mesh>
        <circleGeometry args={[DOT_RADIUS, 24]} />
        <meshBasicMaterial color={MARKER_COLOR} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[DOT_RADIUS * 1.8, DOT_RADIUS * 2.3, 32]} />
        <meshBasicMaterial
          color={MARKER_COLOR}
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
