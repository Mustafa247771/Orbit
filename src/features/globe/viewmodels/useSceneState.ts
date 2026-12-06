import { eciAxesToScene } from "@/core/orbit/frames";
import {
  SKY_BODIES,
  solarBodyState,
  type SkyBody,
} from "@/core/orbit/solarSystem";
import { createSunDirectionSampler, isSunlit } from "@/core/orbit/sun";
import type { Vec3 } from "@/core/orbit/types";
import type { OrbitCatalogue } from "@/core/satellites/OrbitCatalogue";
import { gstime } from "satellite.js";
import { useCallback, useMemo, useRef } from "react";

export type SolarBodyState = ReturnType<typeof solarBodyState>;

/** Where the selected satellite is, and how the Sun lights it. */
export type FocusedState = {
  position: Vec3;
  velocity: Vec3;
  sunDirection: Vec3;
  sunlit: boolean;
};

const BODY_REFRESH_MS = 1000;

/**
 * What the 3D scene reads every frame, as plain getters: the Sun, the Earth's
 * turn, satellites and the planets. The scene never touches the orbit model.
 */
export function useSceneState(catalogue: OrbitCatalogue, getDate: () => Date) {
  const sampleSun = useMemo(() => createSunDirectionSampler(60_000), []);
  const bodies = useRef(new Map<SkyBody, { at: number; state: SolarBodyState }>());

  const getSunDirection = useCallback(
    () => eciAxesToScene(sampleSun(getDate())),
    [sampleSun, getDate],
  );
  const getEarthRotation = useCallback(() => gstime(getDate()), [getDate]);

  const getSatelliteState = useCallback(
    (id: number, date: Date) => catalogue.sceneState(id, date),
    [catalogue],
  );
  const getSatellitePosition = useCallback(
    (id: number): Vec3 | null =>
      catalogue.sceneState(id, getDate())?.position ?? null,
    [catalogue, getDate],
  );
  const getFocusedState = useCallback(
    (id: number): FocusedState | null => {
      const state = catalogue.sceneState(id, getDate());
      if (!state) return null;
      const sunDirection = getSunDirection();
      return {
        position: state.position,
        velocity: state.velocity,
        sunDirection,
        // Scene positions are in Earth radii, with the same axes as the Sun.
        sunlit: isSunlit(state.position, sunDirection, 1),
      };
    },
    [catalogue, getDate, getSunDirection],
  );

  // The planets barely move: a state is reused for a second.
  const getSolarBodyState = useCallback(
    (body: SkyBody): SolarBodyState => {
      const date = getDate();
      const known = bodies.current.get(body);
      if (known && Math.abs(date.getTime() - known.at) < BODY_REFRESH_MS)
        return known.state;
      const state = solarBodyState(body, date);
      bodies.current.set(body, { at: date.getTime(), state });
      return state;
    },
    [getDate],
  );

  return {
    getSunDirection,
    getEarthRotation,
    getSatelliteState,
    getSatellitePosition,
    getFocusedState,
    skyBodies: SKY_BODIES,
    getSolarBodyState,
  };
}
