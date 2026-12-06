import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { elements } from "./fixtures/satellite-elements.mjs";
const { fromSatelliteElements } =
  await import("../src/core/orbit/propagate.ts");
const { predictPasses } =
  await import("../src/features/passes/model/PassPredictionService.ts");
const { cloudsAt } =
  await import("../src/features/passes/model/cloudForecast.ts");
const { passView, nextPassView, passDetailRows } =
  await import("../src/features/passes/model/passViews.ts");

const now = Date.parse("2024-05-01T12:00:00Z");
test("real orbital predictions render in the current pass components without false visibility", () => {
  const predictions = predictPasses(
    fromSatelliteElements(elements),
    { latitude: 30.04, longitude: 31.24 },
    null,
    { now },
  );
  assert.ok(predictions.length > 0);
  for (const prediction of predictions) {
    assert.ok(prediction.endAt > prediction.startAt);
    assert.equal(prediction.opticallyVisible, false);
    assert.equal(passView(prediction).quality, "Unknown");
    assert.equal(nextPassView(prediction).quality, "Unknown");
    assert.equal(
      passDetailRows(prediction).find((row) => row.label === "Cloud cover")
        .value,
      "Unknown",
    );
    assert.ok(!JSON.stringify(passView(prediction)).includes("NaN"));
    assert.ok(passView(prediction).elevation.endsWith("°"));
    assert.ok(
      passDetailRows(prediction).every((row) => !row.value.includes("?")),
    );
  }
});

test("weather gaps and invalid cloud values remain unknown", () => {
  assert.equal(cloudsAt(null, now), null);
  assert.equal(cloudsAt({ times: [now], cloudCover: [20] }, now), 20);
  assert.equal(
    cloudsAt({ times: [now + 3 * 3600000], cloudCover: [20] }, now),
    null,
  );
  for (const value of [NaN, -1, 101, undefined]) {
    assert.equal(cloudsAt({ times: [now], cloudCover: [value] }, now), null);
  }
});

const location = { latitude: 30.04, longitude: 31.24 };
const satellite = fromSatelliteElements(elements);
const times = Array.from(
  { length: 7 * 24 + 2 },
  (_, index) => now + index * 3600000,
);
const forecast = (cloud) => ({ times, cloudCover: times.map(() => cloud) });

test("real predictions mark clear, sunlit night passes visible and reject excessive clouds", () => {
  const clear = predictPasses(satellite, location, forecast(0), {
    now,
    maxCloud: 30,
  });
  const visible = clear.filter((pass) => pass.opticallyVisible);
  assert.ok(visible.length > 0);
  const cloudy = predictPasses(satellite, location, forecast(80), {
    now,
    maxCloud: 30,
  });
  for (const pass of visible) {
    assert.equal(pass.sunlit, true);
    assert.equal(passView(pass).quality, "Good");
    assert.equal(pass.reason, "Predicted viewing conditions are favorable");
    const hidden = cloudy.find((item) => item.id === pass.id);
    assert.equal(hidden.opticallyVisible, false);
    assert.equal(hidden.reason, "Too cloudy");
    assert.equal(passView(hidden).quality, "Not visible");
    assert.equal(nextPassView(pass).clouds, "0%");
  }
  const permissive = predictPasses(satellite, location, forecast(80), {
    now,
    maxCloud: 90,
  });
  assert.equal(
    permissive.filter((pass) => pass.opticallyVisible).length,
    visible.length,
  );
});

test("a pass visible only away from its peak is still reported visible", () => {
  const london = { latitude: 51.5, longitude: -0.12 };
  const clear = predictPasses(satellite, london, forecast(0), { now });
  const cloudy = predictPasses(satellite, london, forecast(80), { now });
  // The cloudy twin's reason is the peak verdict, so it names any other fault.
  const offPeak = clear.find(
    (pass) =>
      pass.opticallyVisible &&
      cloudy.find((item) => item.id === pass.id).reason !== "Too cloudy",
  );
  assert.ok(offPeak);
  assert.equal(offPeak.sunlit, true);
  assert.equal(offPeak.cloudPercent, 0);
  assert.ok(offPeak.visibleFrom >= offPeak.startAt);
  assert.ok(offPeak.visibleUntil >= offPeak.visibleFrom);
  assert.ok(offPeak.visibleUntil <= offPeak.endAt);
  assert.deepEqual(
    passDetailRows(offPeak)
      .slice(1, 3)
      .map((row) => row.label),
    ["Peak", "Visible"],
  );

  const hidden = clear.find((pass) => !pass.opticallyVisible);
  assert.equal(hidden.visibleFrom, null);
  assert.equal(hidden.visibleUntil, null);
  assert.ok(passDetailRows(hidden).every((row) => row.label !== "Visible"));
});

test("minimum elevation restricts the real orbital predictions", () => {
  const high = predictPasses(satellite, location, forecast(0), {
    now,
    minElevation: 45,
  });
  assert.ok(high.length > 0);
  assert.ok(high.every((pass) => pass.peakElevation >= 45));
  assert.deepEqual(
    predictPasses(satellite, location, forecast(0), { now, minElevation: 90 }),
    [],
  );
});
