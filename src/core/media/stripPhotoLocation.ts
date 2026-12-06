// Removes the place a JPEG or HEIC was taken from before it leaves the phone: the EXIF
// GPS block is emptied and XMP packets naming GPS are blanked. Lengths do not change, so
// orientation and the picture itself are untouched.

const GPS_POINTER = 0x8825;
// Bytes per value for EXIF types 1 to 12.
const TYPE_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
// Metadata sits at the start of the file; 262144 base64 characters are 192 KB.
const HEAD_CHARS = 262_144;

function text(bytes: Uint8Array, start: number, end: number): string {
  let out = "";
  for (let at = start; at < end; at += 8192) {
    out += String.fromCharCode(...bytes.subarray(at, Math.min(end, at + 8192)));
  }
  return out;
}

function emptyGps(bytes: Uint8Array, tiff: number, end: number): boolean {
  const little = bytes[tiff] === 0x49;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fits = (at: number, size: number) => at >= tiff && at + size <= end;
  const u16 = (at: number) => view.getUint16(at, little);
  const u32 = (at: number) => view.getUint32(at, little);

  if (!fits(tiff, 8)) return false;
  const first = tiff + u32(tiff + 4);
  if (!fits(first, 2)) return false;

  let changed = false;
  for (let index = 0; index < u16(first); index++) {
    const entry = first + 2 + index * 12;
    if (!fits(entry, 12)) break;
    if (u16(entry) !== GPS_POINTER) continue;
    const gps = tiff + u32(entry + 8);
    if (!fits(gps, 2)) continue;
    const count = u16(gps);
    for (let tag = 0; tag < count; tag++) {
      const field = gps + 2 + tag * 12;
      if (!fits(field, 12)) break;
      const size = (TYPE_SIZE[u16(field + 2)] ?? 0) * u32(field + 4);
      const value = tiff + u32(field + 8);
      if (size > 4 && fits(value, size)) bytes.fill(0, value, value + size);
      bytes.fill(0, field, field + 12);
    }
    view.setUint16(gps, 0, little);
    changed = changed || count > 0;
  }
  return changed;
}

/** Edits `bytes` (the start of a JPEG) in place; true when something was removed. */
export function scrubJpegLocation(bytes: Uint8Array): boolean {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let changed = false;
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // Start of the picture data (or end of file): no metadata follows.
    if (marker === 0xda || marker === 0xd9) break;
    const next = at + 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
    if (marker === 0xe1) {
      const start = at + 4;
      const end = Math.min(next, bytes.length);
      const head = text(bytes, start, Math.min(end, start + 40));
      if (head.startsWith("Exif\0\0")) {
        changed = emptyGps(bytes, start + 6, end) || changed;
      } else if (head.startsWith("http://ns.adobe.com/") && text(bytes, start, end).includes("GPS")) {
        bytes.fill(0x20, start + head.indexOf("\0") + 1, end);
        changed = true;
      }
    }
    at = next;
  }
  return changed;
}

// HEIC (an iPhone library photo) keeps its EXIF and XMP anywhere in the file, so
// all of it is searched.
function scrubHeifLocation(bytes: Uint8Array): boolean {
  const all = text(bytes, 0, bytes.length);
  let changed = false;
  const exif = /Exif\0\0(?:II\*\0|MM\0\*)/g;
  for (let found = exif.exec(all); found; found = exif.exec(all)) {
    changed = emptyGps(bytes, found.index + 6, bytes.length) || changed;
  }
  const xmp = /<x:xmpmeta[\s\S]*?<\/x:xmpmeta>/g;
  for (let found = xmp.exec(all); found; found = xmp.exec(all)) {
    if (!found[0].includes("GPS")) continue;
    bytes.fill(0x20, found.index, found.index + found[0].length);
    changed = true;
  }
  return changed;
}

/** True for HEIC, HEIF and AVIF files. */
export function isHeifPhoto(base64: string): boolean {
  return atob(base64.slice(0, 16)).slice(4, 8) === "ftyp";
}

/** The same photo as base64, without location metadata. Other formats are returned as is. */
export function stripPhotoLocation(base64: string): string {
  if (isHeifPhoto(base64)) {
    const raw = atob(base64);
    const bytes = new Uint8Array(raw.length);
    for (let at = 0; at < raw.length; at++) bytes[at] = raw.charCodeAt(at);
    return scrubHeifLocation(bytes) ? btoa(text(bytes, 0, bytes.length)) : base64;
  }
  // Every JPEG starts FF D8 FF, which is "/9j/" in base64.
  if (!base64.startsWith("/9j/")) return base64;
  const head = base64.slice(0, HEAD_CHARS);
  const bytes = Uint8Array.from(atob(head), (char) => char.charCodeAt(0));
  return scrubJpegLocation(bytes)
    ? btoa(text(bytes, 0, bytes.length)) + base64.slice(HEAD_CHARS)
    : base64;
}
