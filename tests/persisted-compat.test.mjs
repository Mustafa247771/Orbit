import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

mockModule("@/core/storage/cloudDoc", "export const readAccountDoc = 0, writeAccountDoc = 0;");
mockModule("@/core/storage/jsonFile", "export const readJson = 0, writeJson = 0;");
const { parseFavorites } = await import("../src/features/apod/model/apodFavorites.ts");
const { parseTrackingPreferences } = await import("../src/core/satellites/TrackingRepository.ts");
const { parseAccountProfile } = await import("../src/features/profile/model/profileValidation.ts");
const { parseCloudCopy, decideWinner } = await import("../src/core/storage/cloudDocModel.ts");

// Documents exactly as the pre-cleanup repositories wrote them:
// userData/{uid}/docs/{name} = { data, updatedAt, clientUpdatedAt }.
const body = (data) => ({ data, updatedAt: { seconds: 1 }, clientUpdatedAt: 5 });
const fromCloud = (data) => {
  const cloud = parseCloudCopy(body(data));
  assert.equal(decideWinner(cloud, null).use, "cloud");
  return cloud.data;
};

test("an old apodFavorites document keeps its favourites", () => {
  const old = [
    { date: "2024-05-01", title: "Moon", kind: "image", thumbnailUrl: null, imageUrl: "https://x/a.jpg", savedAt: 20 },
    { date: "2024-04-01", title: "Sun", kind: "video", thumbnailUrl: "https://x/t.jpg", imageUrl: null, savedAt: 10 },
  ];
  assert.deepEqual(parseFavorites(fromCloud(old)), old);
});

test("an old tracking document keeps its mode and tracked ids", () => {
  assert.deepEqual(
    parseTrackingPreferences(fromCloud({ mode: "tracked", trackedIds: [25544, 20580] })),
    { mode: "tracked", trackedIds: [25544, 20580] },
  );
  assert.deepEqual(parseTrackingPreferences(fromCloud({ mode: null, trackedIds: [] })), {
    mode: null,
    trackedIds: [],
  });
});

test("an old profile document keeps its settings, places and photo", () => {
  const old = {
    settings: {
      observationMode: "telescope",
      leadMinutes: 30,
      minElevation: 20,
      maxCloud: 50,
      notifications: { passAlerts: false, launchReminders: true, dailyPicture: false },
      sightingVisibility: "community",
    },
    locations: [
      { id: "a", name: "Home", latitude: 30, longitude: 31, isDefault: true },
      { id: "b", name: "Cabin", latitude: 10, longitude: 20, isDefault: false },
    ],
    photoUri: "https://res.cloudinary.com/x/avatar.jpg",
  };
  const parsed = parseAccountProfile(fromCloud(old));
  // Profiles saved before the Badges and community switches existed get them turned on.
  assert.deepEqual(parsed.settings.notifications, {
    ...old.settings.notifications,
    badges: true,
    communityLikes: true,
    communityComments: true,
    communityFollows: true,
  });
  assert.deepEqual(
    { ...parsed, settings: { ...parsed.settings, notifications: old.settings.notifications } },
    old,
  );
});
