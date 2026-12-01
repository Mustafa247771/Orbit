import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { mapLaunch, parseApiLaunches, parseCachedLaunches, upcomingLaunches } =
  await import("../src/features/launches/model/launchMapping.ts");

const HOUR = 3_600_000;
const now = Date.parse("2026-11-23T12:00:00Z");
const iso = (offset) => new Date(now + offset).toISOString();

const minimal = { id: "a", name: "Falcon 9 Block 5 | Starlink 12-3", net: iso(HOUR) };

test("mapLaunch fills every missing field with a readable default", () => {
  const launch = mapLaunch(minimal);
  assert.equal(launch.rocket, "Falcon 9 Block 5");
  assert.equal(launch.mission, "Starlink 12-3");
  assert.equal(launch.status, "To Be Confirmed");
  assert.equal(launch.statusAbbreviation, "TBC");
  assert.equal(launch.provider, "Launch provider to be confirmed");
  assert.equal(launch.imageUrl, null);
  assert.equal(launch.webcastLive, false);
});

test("mapLaunch prefers the API's own rocket, mission and pad", () => {
  const launch = mapLaunch({
    ...minimal,
    rocket: { configuration: { full_name: "Falcon 9", name: "F9" } },
    mission: { name: "Crew-9", type: "Human", description: "Crew flight." },
    pad: { name: "SLC-40", location: { name: "Cape Canaveral" } },
  });
  assert.equal(launch.rocket, "Falcon 9");
  assert.equal(launch.mission, "Crew-9");
  assert.equal(launch.missionType, "Human");
  assert.equal(launch.pad, "SLC-40");
  assert.equal(launch.location, "Cape Canaveral");
});

test("parseApiLaunches drops entries without an id, name or time", () => {
  const launches = parseApiLaunches({
    results: [minimal, { id: "b" }, null, { ...minimal, id: 7 }],
  });
  assert.deepEqual(launches.map((launch) => launch.id), ["a"]);
  assert.deepEqual(parseApiLaunches({}), []);
  assert.deepEqual(parseApiLaunches(null), []);
});

test("parseCachedLaunches accepts only a list of launches", () => {
  const launches = parseApiLaunches({ results: [minimal] });
  assert.deepEqual(parseCachedLaunches(launches), launches);
  assert.equal(parseCachedLaunches({ launches }), null);
  assert.equal(parseCachedLaunches([{ id: "a" }]), null);
});

test("upcomingLaunches keeps the last hour, drops older ones and sorts by time", () => {
  const launches = [
    { ...mapLaunch(minimal), id: "late", net: iso(5 * HOUR) },
    { ...mapLaunch(minimal), id: "old", net: iso(-2 * HOUR) },
    { ...mapLaunch(minimal), id: "just-gone", net: iso(-HOUR / 2) },
  ];
  assert.deepEqual(
    upcomingLaunches(launches, now).map((launch) => launch.id),
    ["just-gone", "late"],
  );
});
