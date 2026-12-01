import {
  readAccountDoc,
  writeAccountDoc,
  type ReadResult,
  type WriteResult,
} from "@/core/storage/cloudDoc";
import { parseAchievements, type AchievementsDoc } from "./achievementsParsing";

const DOC_NAME = "achievements";

/** Do not save when `initialized` is false: the account may hold real data. */
export function readAchievements(uid: string): Promise<ReadResult<AchievementsDoc>> {
  return readAccountDoc(uid, DOC_NAME, parseAchievements);
}

/** Throws only when the change is saved nowhere, not even on the phone. */
export function writeAchievements(uid: string, value: AchievementsDoc): Promise<WriteResult> {
  return writeAccountDoc(uid, DOC_NAME, value);
}
