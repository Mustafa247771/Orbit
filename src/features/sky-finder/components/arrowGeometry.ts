import {
  BufferGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";

// The arrow is a faceted dart, the shape of a navigation arrowhead: a tip, two
// swept wings and a notch at the back, raised into a ridge on the camera side
// and a keel on the other. Flat faces catch the light like a cut gem.
// It points along +Y and is centred on the pivot, so it turns about its middle.

type Point = readonly [number, number, number];

const CENTRE_Y = 0.1;
const at = ([x, y, z]: Point): Point => [x, y - CENTRE_Y, z];

const TIP = at([0, 0.62, 0]);
const LEFT = at([-0.36, -0.42, 0]);
const RIGHT = at([0.36, -0.42, 0]);
const NOTCH = at([0, -0.2, 0]);
const CREST = at([0, -0.08, 0.2]);
const KEEL = at([0, -0.08, -0.14]);

/** Where the tip ends, along the arrow's axis. */
export const DART_TIP_Y = TIP[1];

// Size on screen. The overlay has to clear the reticle above the pivot and the
// bottom text below it, so everything stays within ARROW_REACH of the pivot
// whichever way it points.
export const ARROW_SCALE = 0.58;
/** The star floats just past the tip: the thing the arrow leads to. */
export const STAR_CENTRE_Y = DART_TIP_Y + 0.2;
/** How much the star swells at the top of its pulse (0.12 is 12 %). */
export const STAR_PULSE = 0.12;
const STAR_OUTER = 0.14;
const STAR_INNER = 0.03;

const farthest = (points: readonly Point[]) =>
  Math.max(...points.map(([x, y, z]) => Math.hypot(x, y, z)));

/** The farthest any part of the arrow, star at full pulse, gets from its pivot. */
export function arrowReach(): number {
  const dart = farthest(dartTriangles().flat());
  const star = STAR_CENTRE_Y + STAR_OUTER * (1 + STAR_PULSE);
  return Math.max(dart, star) * ARROW_SCALE;
}

// Each face is listed so that its front side looks away from the middle:
// ridge faces up (+z), keel faces down (-z).
const FACES: { corners: [Point, Point, Point]; side: 1 | -1 }[] = [
  { corners: [TIP, LEFT, CREST], side: 1 },
  { corners: [TIP, CREST, RIGHT], side: 1 },
  { corners: [LEFT, NOTCH, CREST], side: 1 },
  { corners: [CREST, NOTCH, RIGHT], side: 1 },
  { corners: [TIP, KEEL, LEFT], side: -1 },
  { corners: [TIP, RIGHT, KEEL], side: -1 },
  { corners: [LEFT, KEEL, NOTCH], side: -1 },
  { corners: [KEEL, RIGHT, NOTCH], side: -1 },
];

const toVector = ([x, y, z]: Point) => new Vector3(x, y, z);

/** The triangles of the dart, each wound so it faces outward. */
export function dartTriangles(): [Point, Point, Point][] {
  return FACES.map(({ corners: [a, b, c], side }) => {
    const normal = toVector(b)
      .sub(toVector(a))
      .cross(toVector(c).sub(toVector(a)));
    return normal.z * side >= 0 ? [a, b, c] : [a, c, b];
  });
}

// The ridge looks toward the viewer, a little up and to the right. Pointing
// across the screen the wings then show in full; pointing into the screen they
// sit on a diagonal, so the dart never turns edge-on to a thin sliver.
const VIEWER = new Vector3(0.45, 0.45, 0.77).normalize();
const UPWARD = new Vector3(0, 1, 0);
const along = new Vector3();
const ridge = new Vector3();
const across = new Vector3();
const basis = new Matrix4();

/**
 * Turns the dart's +Y onto `direction` (a vector in the scene's own axes) and
 * its ridge toward the viewer as far as that allows. Writes to and returns `out`.
 */
export function orientArrow(
  direction: { x: number; y: number; z: number },
  out: Quaternion,
): Quaternion {
  along.set(direction.x, direction.y, direction.z).normalize();
  ridge.copy(VIEWER).addScaledVector(along, -VIEWER.dot(along));
  // Pointing straight along the viewer's own line leaves the ridge undecided.
  if (ridge.lengthSq() < 1e-4) {
    ridge.copy(UPWARD).addScaledVector(along, -UPWARD.dot(along));
  }
  ridge.normalize();
  across.crossVectors(along, ridge);
  basis.makeBasis(across, along, ridge);
  return out.setFromRotationMatrix(basis);
}

let dart: BufferGeometry | null = null;
let outline: EdgesGeometry | null = null;
let star: ShapeGeometry | null = null;

/** The dart with a flat normal on every face. Shared: never dispose it. */
export function dartGeometry(): BufferGeometry {
  if (!dart) {
    dart = new BufferGeometry();
    dart.setAttribute(
      "position",
      new Float32BufferAttribute(dartTriangles().flat(2), 3),
    );
    dart.computeVertexNormals();
  }
  return dart;
}

/** The dart's sharp edges, drawn as thin lines on top of the faces. */
export function dartOutline(): EdgesGeometry {
  outline ??= new EdgesGeometry(dartGeometry(), 20);
  return outline;
}

const STAR_POINTS = 4;

/** A flat four-pointed star in the XY plane, one arm along +Y. */
export function starGeometry(): ShapeGeometry {
  if (!star) {
    const shape = new Shape();
    for (let index = 0; index < STAR_POINTS * 2; index += 1) {
      const radius = index % 2 === 0 ? STAR_OUTER : STAR_INNER;
      const angle = Math.PI / 2 + (index * Math.PI) / STAR_POINTS;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    star = new ShapeGeometry(shape);
  }
  return star;
}
