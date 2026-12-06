import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { DART_TIP_Y, arrowReach, dartGeometry, dartOutline, dartTriangles, orientArrow, starGeometry } = await import(
  "../src/features/sky-finder/components/arrowGeometry.ts"
);

const sub = (a, b) => a.map((value, index) => value - b[index]);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);

test("the dart is eight faces that all face away from its middle", () => {
  const triangles = dartTriangles();
  assert.equal(triangles.length, 8);
  const points = triangles.flat();
  const middle = [0, 1, 2].map((axis) => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
  for (const [a, b, c] of triangles) {
    const normal = cross(sub(b, a), sub(c, a));
    const centroid = [0, 1, 2].map((axis) => (a[axis] + b[axis] + c[axis]) / 3);
    assert.ok(dot(normal, sub(centroid, middle)) > 0, "a face looks inward");
  }
});

test("the dart leads with its tip along +Y and is centred on the pivot", () => {
  const points = dartTriangles().flat();
  const ys = points.map((p) => p[1]);
  assert.equal(Math.max(...ys), DART_TIP_Y);
  assert.ok(Math.abs(Math.max(...ys) + Math.min(...ys)) < 0.1, "tip and wings are about as far from the pivot");
  // Symmetric left to right, so it never leans to one side.
  assert.equal(Math.max(...points.map((p) => p[0])), -Math.min(...points.map((p) => p[0])));
  // Nothing but the tip sits on the axis ahead of the wings.
  assert.equal(points.filter((p) => p[1] === DART_TIP_Y).length, 4);
});

test("every face of the geometry has one flat normal", () => {
  const normals = dartGeometry().getAttribute("normal");
  assert.equal(normals.count, 24);
  for (let face = 0; face < 8; face += 1) {
    const [a, b, c] = [0, 1, 2].map((corner) => [0, 1, 2].map((axis) => normals.array[(face * 3 + corner) * 3 + axis]));
    for (let axis = 0; axis < 3; axis += 1) {
      assert.ok(Math.abs(a[axis] - b[axis]) < 1e-6 && Math.abs(a[axis] - c[axis]) < 1e-6);
    }
  }
});

test("the outline draws the sharp edges as line pairs", () => {
  const count = dartOutline().getAttribute("position").count;
  assert.ok(count > 0 && count % 2 === 0);
});

test("the star has four long arms along the axes", () => {
  const position = starGeometry().getAttribute("position");
  const tips = [];
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    if (Math.hypot(x, y) > 0.13) tips.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
  }
  const unique = new Set(tips.map((tip) => tip.join(",")));
  assert.deepEqual([...unique].sort(), ["-0.14,0", "0,-0.14", "0,0.14", "0.14,0"].sort());
});

test("whichever way it points, the arrow clears the reticle, the bottom text and the sides", () => {
  // Overlay units at depth 3 with a 60 degree view: 1.73 to the top and bottom,
  // 0.46 of that to the sides. The arrow's pivot sits 0.6 below the centre.
  const pivot = 0.6;
  const reach = arrowReach();
  assert.ok(pivot - reach >= 0.087, `reaches the 40 pt reticle (${reach})`);
  assert.ok(pivot + reach <= 1.73 - 0.56, `reaches the 130 pt text band (${reach})`);
  assert.ok(reach <= 1.73 * 0.46, `leaves the sides (${reach})`);
});

test("the dart turns its tip onto the direction and its ridge toward the viewer", async () => {
  const { Quaternion, Vector3 } = await import("three");
  const out = new Quaternion();
  const directions = [];
  for (const x of [-1, -0.4, 0, 0.4, 1]) {
    for (const y of [-1, -0.4, 0, 0.4, 1]) {
      for (const z of [-1, -0.4, 0, 0.4, 1]) if (x || y || z) directions.push({ x, y, z });
    }
  }
  for (const direction of directions) {
    const along = new Vector3(direction.x, direction.y, direction.z).normalize();
    orientArrow(direction, out);
    const tip = new Vector3(0, 1, 0).applyQuaternion(out);
    const ridge = new Vector3(0, 0, 1).applyQuaternion(out);
    assert.ok(tip.distanceTo(along) < 1e-6, "the tip misses the direction");
    assert.ok(Math.abs(ridge.dot(along)) < 1e-6, "the ridge is not square to the tip");
    assert.ok(ridge.z > 0 || (ridge.x > 0 && ridge.y > 0) || ridge.dot(new Vector3(0.45, 0.45, 0.77)) > -1e-6, "the ridge looks away");
  }
});

test("pointing across the screen shows the wings in full, into it on a diagonal", async () => {
  const { Quaternion, Vector3 } = await import("three");
  const out = new Quaternion();
  const ridgeFor = (direction) => new Vector3(0, 0, 1).applyQuaternion(orientArrow(direction, out));
  for (const direction of [{ x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }]) {
    assert.ok(ridgeFor(direction).z > 0.7, "the ridge should face the viewer");
  }
  for (const z of [-1, 1]) {
    const ridge = ridgeFor({ x: 0, y: 0, z });
    assert.ok(Math.abs(ridge.x) > 0.5 && Math.abs(ridge.y) > 0.5, "the wings should sit on a diagonal");
  }
});

test("the shapes are built once and shared", () => {
  assert.equal(dartGeometry(), dartGeometry());
  assert.equal(starGeometry(), starGeometry());
});
