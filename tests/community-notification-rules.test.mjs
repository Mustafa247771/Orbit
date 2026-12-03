import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

// Evaluates the notification rules from the actual firestore.rules text by turning the
// rules operators into JavaScript. This does not replace compiling and exercising the
// rules in the emulator, but it catches logic slips in the id, owner and key checks.
const rules = fs
  .readFileSync(new URL("../firestore.rules", import.meta.url), "utf8")
  .replaceAll("\r\n", "\n");

function toJs(source) {
  return source
    .replace(/\b([\w.]+) is map\b/g, "isMap($1)")
    .replace(/\b([\w.]+) is string\b/g, '(typeof $1 === "string")')
    .replace(/([\w.]+)\.keys\(\)\.(hasOnly|hasAll)\(/g, "keysOf($1).$2(")
    .replaceAll(".size()", ".length")
    .replace(/(\w+)\[(\d+):([^\]]+)\]/g, "$1.slice($2, $3)")
    .replace(/(\w[\w.]*)\.matches\(('[^']*')\)/g, "matchesAll($1, $2)")
    .replace(/([\w.]+) in (\[[^\]]*\])/g, "$2.includes($1)")
    .replace(/([\w.]+) in ([A-Za-z][\w.]*)/g, "$2.includes($1)")
    .replace(
      /get\(\/databases\/\$\(database\)\/documents\/posts\/\$\(postId\)\)/g,
      () => "get(`posts/${postId}`)",
    )
    .replace(
      /get\(\/databases\/\$\(database\)\/documents\/posts\/\$\(postId\)\/comments\/\$\(commentId\)\)/g,
      () => "get(`posts/${postId}/comments/${commentId}`)",
    )
    .replace(/\blet\b/g, "const");
}

function functionSource(name) {
  const found = rules.match(
    new RegExp(`function ${name}\\(([^)]*)\\) \\{([\\s\\S]*?)\\n    \\}`),
  );
  assert.ok(found, `${name} is missing from the rules`);
  return `function ${name}(${found[1]}) {${toJs(found[2])}\n}`;
}

const block = rules.match(
  /match \/notifications\/\{notificationId\} \{([\s\S]*?)\n      \}\n    \}/,
)?.[1];
assert.ok(block, "the notifications match block is missing");
const statement = (pattern) => {
  const found = block.match(pattern);
  assert.ok(found, `${pattern} is missing from the notifications block`);
  return toJs(found[1]);
};
const readRule = statement(/allow read, delete: if ([\s\S]*?);/);
const updateRule = statement(/allow update: if ([\s\S]*?);/);
const createRule = statement(/allow create: if ([\s\S]*?);/);
const helpers = [
  "nullOrString",
  "validNotificationActor",
  "postBelongsTo",
  "starredOwnedPost",
  "ownCommentOn",
  "validNotificationTarget",
]
  .map(functionSource)
  .join("\n");

const TIME = { request: "time" };
const evaluate = (expression, scope) => {
  const names = [
    "request",
    "resource",
    "uid",
    "notificationId",
    "get",
    "signedIn",
    "isMap",
    "keysOf",
    "matchesAll",
  ];
  const keysOf = (value) => ({
    hasOnly: (allowed) => Object.keys(value).every((key) => allowed.includes(key)),
    hasAll: (required) => required.every((key) => key in value),
  });
  const run = new Function(...names, `${helpers}\nreturn (${expression});`);
  try {
    return Boolean(
      run(
        scope.request,
        scope.resource,
        scope.uid,
        scope.notificationId,
        scope.get,
        () => scope.request.auth != null,
        (value) => typeof value === "object" && value !== null && !Array.isArray(value),
        keysOf,
        (text, pattern) => new RegExp(`^(?:${pattern})$`).test(text),
      ),
    );
  } catch {
    // A rules expression that errors (a missing post, a wrong type) denies the request.
    return false;
  }
};

const withDiff = (data) =>
  Object.defineProperty({ ...data }, "diff", {
    value: (old) => ({
      affectedKeys: () => ({
        hasOnly: (allowed) =>
          [...new Set([...Object.keys(old), ...Object.keys(data)])]
            .filter((key) => old[key] !== data[key])
            .every((key) => allowed.includes(key)),
      }),
    }),
  });

const actor = { uid: "sam", name: "Sam", initials: "S" };
const alert = (extra = {}) => ({
  type: "star",
  actor,
  postId: "p1",
  objectName: "Moon",
  createdAt: TIME,
  read: false,
  ...extra,
});

// What the database holds: sam starred the owner's post p1 and wrote its comment c9.
const post = (authorUid, starredBy = ["sam"]) => ({ authorUid, starredBy });
const comment9 = (authorUid = "sam", postId = "p1") => ({ authorUid, postId });
let reads = [];

function canCreate(
  data,
  {
    auth = "sam",
    owner = "owner",
    id = "star_p1_sam",
    posts = { p1: post("owner") },
    comments = { "p1/c9": comment9() },
  } = {},
) {
  reads = [];
  return evaluate(createRule, {
    request: { auth: auth && { uid: auth }, time: TIME, resource: { data: { ...data } } },
    uid: owner,
    notificationId: id,
    get: (path) => {
      reads.push(path);
      const found = path.startsWith("posts/")
        ? path.includes("/comments/")
          ? comments[path.replace("posts/", "").replace("/comments/", "/")]
          : posts[path.replace("posts/", "")]
        : undefined;
      if (found === undefined) throw new Error("missing document");
      return { data: found };
    },
  });
}

const star = alert();
const commentAlert = alert({ type: "comment" });
const follow = alert({ type: "follow", postId: null, objectName: null });

test("an observer may leave a star, comment or follow alert for the owner of the post", () => {
  assert.equal(canCreate(star), true);
  assert.equal(canCreate(commentAlert, { id: "comment_c9" }), true);
  assert.equal(canCreate(follow, { id: "follow_sam" }), true);
  assert.equal(canCreate({ ...star, objectName: null }), true);
});

test("an alert needs a signed-in actor who is not the inbox owner", () => {
  assert.equal(canCreate(star, { auth: null }), false);
  // Otherwise valid: the owner stars their own post, and the alert is rejected only for that.
  assert.equal(
    canCreate({ ...star, actor: { ...actor, uid: "owner" } }, { auth: "owner", id: "star_p1_owner" }),
    false,
  );
});

test("the actor is the signed-in observer, with exactly uid, name and initials", () => {
  assert.equal(canCreate({ ...star, actor: { ...actor, uid: "kim" } }), false);
  assert.equal(canCreate({ ...star, actor: { ...actor, rank: "Captain" } }), false);
  assert.equal(canCreate({ ...star, actor: { uid: "sam", name: "Sam" } }), false);
  assert.equal(canCreate({ ...star, actor: { ...actor, name: "" } }), false);
  assert.equal(canCreate({ ...star, actor: { ...actor, name: "x".repeat(41) } }), false);
  assert.equal(canCreate({ ...star, actor: { ...actor, initials: "ABCD" } }), false);
  assert.equal(canCreate({ ...star, actor: "sam" }), false);
});

test("an alert has exactly the expected fields with the expected values", () => {
  assert.equal(canCreate({ ...star, extra: 1 }), false);
  const { read, ...withoutRead } = star;
  assert.equal(read, false);
  assert.equal(canCreate(withoutRead), false);
  assert.equal(canCreate({ ...star, type: "like" }), false);
  assert.equal(canCreate({ ...star, read: true }), false);
  assert.equal(canCreate({ ...star, createdAt: 12345 }), false);
  assert.equal(canCreate({ ...star, objectName: "x".repeat(41) }), false);
  assert.equal(canCreate({ ...star, objectName: 7 }), false);
  assert.equal(canCreate({ ...star, postId: "x".repeat(129) }, { posts: {} }), false);
});

test("a star is named after the post and the actor, and the post must be the recipient's", () => {
  assert.equal(canCreate(star, { id: "star_p1_kim" }), false);
  assert.equal(canCreate(star, { id: "star_p2_sam" }), false);
  assert.equal(canCreate(star, { id: "comment_p1_sam" }), false);
  assert.equal(canCreate(star, { posts: { p1: post("someone-else") } }), false);
  assert.equal(canCreate(star, { posts: {} }), false);
  assert.equal(canCreate({ ...star, postId: null }), false);
});

test("a star alert needs the actor to be in the post's starredBy", () => {
  assert.equal(canCreate(star, { posts: { p1: post("owner", []) } }), false);
  assert.equal(canCreate(star, { posts: { p1: post("owner", ["kim"]) } }), false);
  assert.equal(canCreate(star, { posts: { p1: post("owner", ["kim", "sam"]) } }), true);
});

test("a comment alert is named after the comment and needs the recipient's post", () => {
  assert.equal(canCreate(commentAlert, { id: "c9" }), false);
  assert.equal(canCreate(commentAlert, { id: "comment_" }), false);
  assert.equal(canCreate(commentAlert, { id: "comment_c9", posts: { p1: post("kim") } }), false);
  assert.equal(canCreate(commentAlert, { id: "comment_c9", posts: {} }), false);
  assert.equal(canCreate({ ...commentAlert, postId: null }, { id: "comment_c9" }), false);
});

test("a comment alert needs a real comment of the actor's on that post", () => {
  const send = (id, comments, data = commentAlert) => canCreate(data, { id, comments });
  assert.equal(send("comment_c9", { "p1/c9": comment9() }), true);
  // A forged id: no such comment.
  assert.equal(send("comment_zzz", { "p1/c9": comment9() }), false);
  assert.equal(send("comment_c9", {}), false);
  // Somebody else's comment.
  assert.equal(send("comment_c9", { "p1/c9": comment9("kim") }), false);
  // A real comment, but on another post than the alert names.
  assert.equal(send("comment_c9", { "p2/c9": comment9("sam", "p2") }), false);
  assert.equal(send("comment_c9", { "p1/c9": comment9("sam", "p2") }), false);
  // The id after the prefix is the whole comment id, nothing is trimmed further.
  assert.equal(send("comment_c9x", { "p1/c9": comment9() }), false);
  assert.equal(send("commentc9", { "p1/c9": comment9() }), false);
});

test("a create reads at most two documents, well under the limit of ten", () => {
  canCreate(star);
  assert.equal(reads.length, 1);
  canCreate(commentAlert, { id: "comment_c9" });
  assert.equal(reads.length, 2);
  canCreate(follow, { id: "follow_sam" });
  assert.equal(reads.length, 0);
});

test("a follow alert is named after the actor and points at no post", () => {
  assert.equal(canCreate(follow, { id: "follow_kim" }), false);
  assert.equal(canCreate(follow, { id: "star_p1_sam" }), false);
  assert.equal(canCreate({ ...follow, postId: "p1" }, { id: "follow_sam" }), false);
});

function canUpdate(before, after, { auth = "owner", owner = "owner" } = {}) {
  return evaluate(updateRule, {
    request: { auth: auth && { uid: auth }, resource: { data: withDiff(after) } },
    resource: { data: before },
    uid: owner,
  });
}

test("only the owner may update an alert, and only to mark it read", () => {
  assert.equal(canUpdate(star, { ...star, read: true }), true);
  assert.equal(canUpdate(star, { ...star, read: true }, { auth: "sam" }), false);
  assert.equal(canUpdate(star, { ...star, read: true }, { auth: null }), false);
  assert.equal(canUpdate({ ...star, read: true }, { ...star, read: false }), false);
  assert.equal(canUpdate(star, { ...star, read: true, objectName: "Mars" }), false);
  assert.equal(canUpdate(star, { ...star, read: true, actor: { ...actor, name: "Eve" } }), false);
});

test("only the owner may read, list or delete an inbox", () => {
  const can = (auth) =>
    evaluate(readRule, { request: { auth: auth && { uid: auth } }, uid: "owner" });
  assert.equal(can("owner"), true);
  assert.equal(can("sam"), false);
  assert.equal(can(null), false);
});

test("the global deny stays last", () => {
  const deny = rules.lastIndexOf("match /{document=**}");
  assert.ok(deny > rules.indexOf("match /notifications/{notificationId}"));
  assert.ok(deny > rules.indexOf("match /userData/{uid}/docs/{name}"));
});
