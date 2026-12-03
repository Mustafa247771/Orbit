import colors from "@/theme/colors";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

import type { Vec3 } from "../viewmodels/useEarthViewModel";

type OrbitPathProps = {
  points: Vec3[];
};

export function OrbitPath({ points }: OrbitPathProps) {
  const line = useMemo(() => {
    const geometry = new THREE.BufferGeometry().setFromPoints(
      points.map(({ x, y, z }) => new THREE.Vector3(x, y, z)),
    );

    const material = new THREE.LineBasicMaterial({
      color: colors.accent,
      transparent: true,
      opacity: 0.25,
    });
    return new THREE.LineLoop(geometry, material);
  }, [points]);

  useEffect(
    () => () => {
      line.geometry.dispose();
      line.material.dispose();
    },
    [line],
  );

  return <primitive object={line} />;
}
