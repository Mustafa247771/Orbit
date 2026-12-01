import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";

import { errorCode } from "@/core/errors/errorCode";
import { getFirebaseApp, getFirebaseAuth } from "@/core/firebase/client";

let db: Firestore | undefined;

// One Firestore instance for the whole app.
export function getDb(): Firestore {
  if (db) return db;
  const app = getFirebaseApp();
  // Auth first, so Firestore signs its requests with the persisted session.
  getFirebaseAuth();
  try {
    db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch (error) {
    // Fast Refresh can reuse the instance initialized by the previous module.
    if (errorCode(error, "firestore") !== "failed-precondition") throw error;
    db = getFirestore(app);
  }
  return db;
}
