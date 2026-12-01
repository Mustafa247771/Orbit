import { fromSatelliteElements } from "@/core/orbit/propagate";
import { predictPasses } from "@/features/passes/model/PassPredictionService";

const elements = {
  OBJECT_NAME: "ISS (ZARYA)",
  OBJECT_ID: "1998-067A",
  EPOCH: "2024-05-01T12:00:00.000Z",
  MEAN_MOTION: 15.5,
  ECCENTRICITY: 0.0005,
  INCLINATION: 51.64,
  RA_OF_ASC_NODE: 120.5,
  ARG_OF_PERICENTER: 80.25,
  MEAN_ANOMALY: 279.9,
  NORAD_CAT_ID: 25544,
  BSTAR: 0.0001,
  MEAN_MOTION_DOT: 0.00002,
  MEAN_MOTION_DDOT: 0,
  ELEMENT_SET_NO: 999,
};

const now = Date.parse("2024-05-01T12:00:00Z");
const location = { latitude: 30.04, longitude: 31.24 };
const satellite = fromSatelliteElements(elements);
const hours = Array.from({ length: 7 * 24 + 2 }, (_, index) => now + index * 3600000);
const forecast = (cloud: number) => ({ times: hours, cloudCover: hours.map(() => cloud) });

describe("predictPasses visibility", () => {
  const clear = predictPasses(satellite, location, forecast(0), { now, maxCloud: 30 });
  const cloudy = predictPasses(satellite, location, forecast(80), { now, maxCloud: 30 });
  const visible = clear.filter((pass) => pass.opticallyVisible);

  it("marks a dark, clear, sunlit pass as visible", () => {
    expect(visible.length).toBeGreaterThan(0);
    for (const pass of visible) {
      expect(pass.sunlit).toBe(true);
      expect(pass.cloudPercent).toBe(0);
    }
  });

  it("marks the same pass as not visible when it is cloudy", () => {
    for (const pass of visible) {
      const sameCloudy = cloudy.find((item) => item.id === pass.id);
      expect(sameCloudy?.opticallyVisible).toBe(false);
      expect(sameCloudy?.reason).toBe("Too cloudy");
    }
  });
});
