import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { mockModule } from "./helpers/mock-modules.mjs";

const disk = { size: 1000, readFails: false };
globalThis.__orbitPhotoTest = disk;
mockModule(
  "expo-file-system",
  `const disk = globalThis.__orbitPhotoTest;
export class File {
  constructor(uri) { this.uri = uri; }
  get size() { return disk.size; }
  async base64() {
    if (disk.readFails) throw new Error("cannot read");
    return disk.data ?? "AAAA";
  }
}`,
);
process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME = "demo";
process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET = "unsigned";

const { MAX_PHOTO_BYTES, PhotoUploadError, uploadPhoto } = await import(
  "../src/core/media/PhotoUploader.ts"
);

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  disk.size = 1000;
  disk.readFails = false;
});

const failsWith = (kind, message) => (error) =>
  error instanceof PhotoUploadError &&
  error.kind === kind &&
  (message === undefined || message.test(error.message));
const upload = () => uploadPhoto("file:///photo.png", { folder: "orbit/test" });

test("a good upload sends a data URI and returns the https URL", async () => {
  let body;
  globalThis.fetch = async (url, init) => {
    body = JSON.parse(init.body);
    return new Response(JSON.stringify({ secure_url: "https://res.cloudinary.com/x.png" }));
  };
  assert.equal(await upload(), "https://res.cloudinary.com/x.png");
  assert.equal(body.file, "data:image/png;base64,AAAA");
  assert.equal(body.folder, "orbit/test");
  assert.equal(body.upload_preset, "unsigned");
});

test("a HEIC saved as .jpg is sent as HEIC and shown as JPEG", async () => {
  disk.data = Buffer.from("\0\0\0\x18ftypheic....").toString("base64");
  let body;
  globalThis.fetch = async (url, init) => {
    body = JSON.parse(init.body);
    return new Response(JSON.stringify({ secure_url: "https://res.cloudinary.com/x.heic" }));
  };
  const url = await uploadPhoto("file:///copy.jpg", { folder: "f" });
  disk.data = undefined;
  assert.equal(url, "https://res.cloudinary.com/x.jpg");
  assert.equal(body.file, `data:image/heic;base64,${Buffer.from("\0\0\0\x18ftypheic....").toString("base64")}`);
});

test("photos over the limit fail before anything is sent", async () => {
  globalThis.fetch = async () => assert.fail("nothing should be sent");
  await assert.rejects(
    uploadPhoto("file:///big.jpg", { folder: "f", fileSize: MAX_PHOTO_BYTES + 1 }),
    failsWith("tooLarge", /under 10 MB/),
  );
  disk.size = MAX_PHOTO_BYTES + 1;
  await assert.rejects(upload(), failsWith("tooLarge"));
});

test("an empty or unreadable file is unreadable", async () => {
  disk.size = 0;
  await assert.rejects(upload(), failsWith("unreadable", /Could not read/));
  disk.size = 1000;
  disk.readFails = true;
  await assert.rejects(upload(), failsWith("unreadable"));
});

test("Cloudinary statuses map to fixed friendly wording", async () => {
  const cases = [
    [413, "tooLarge", /too large/],
    [400, "rejected", /rejected/],
    [401, "rejected", /not set up correctly/],
    [429, "rejected", /Too many/],
    [503, "rejected", /having trouble/],
  ];
  for (const [status, kind, message] of cases) {
    globalThis.fetch = async () => new Response('{"error":{"message":"raw"}}', { status });
    await assert.rejects(upload(), failsWith(kind, message));
  }
});

test("network failures and replies without an https URL are friendly errors", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("Network request failed");
  };
  await assert.rejects(upload(), failsWith("network", /connection/));
  globalThis.fetch = async () => new Response(JSON.stringify({ secure_url: "http://insecure" }));
  await assert.rejects(upload(), failsWith("rejected", /Photo upload failed/));
});
