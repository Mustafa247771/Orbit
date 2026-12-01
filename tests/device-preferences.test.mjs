import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { DEFAULT_DEVICE_PREFERENCES, mergePreferences, parseDevicePreferences } =
  await import("../src/core/preferences/devicePreferencesModel.ts");

test("parseDevicePreferences: garbage gives the defaults", () => {
  const garbage = [
    null,
    7,
    "x",
    [],
    {},
    { units: "parsecs", haptics: "yes", reduceMotion: 1, music: 0, soundEffects: "on" },
  ];
  for (const raw of garbage) {
    assert.deepEqual(parseDevicePreferences(raw), DEFAULT_DEVICE_PREFERENCES);
  }
});

test("parseDevicePreferences: sound is on by default, and a file saved before sound existed still loads", () => {
  assert.deepEqual(
    parseDevicePreferences({ units: "imperial", haptics: false, reduceMotion: true }),
    { units: "imperial", haptics: false, reduceMotion: true, music: true, soundEffects: true },
  );
});

test("parseDevicePreferences: valid values are kept", () => {
  const saved = {
    units: "imperial",
    haptics: false,
    reduceMotion: true,
    music: false,
    soundEffects: false,
  };
  assert.deepEqual(parseDevicePreferences(saved), saved);
});

test("mergePreferences: a patch that changes nothing returns the same object", () => {
  const current = { ...DEFAULT_DEVICE_PREFERENCES };
  assert.equal(mergePreferences(current, {}), current);
  assert.equal(mergePreferences(current, { music: true }), current);
  assert.equal(mergePreferences(current, { units: undefined }), current);
});

test("mergePreferences: a changed field gives a new object and leaves the old one alone", () => {
  const current = { ...DEFAULT_DEVICE_PREFERENCES };
  const next = mergePreferences(current, { soundEffects: false });
  assert.notEqual(next, current);
  assert.equal(next.soundEffects, false);
  assert.equal(current.soundEffects, true);
  assert.equal(next.music, true);
});
