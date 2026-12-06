// The rules refuse longer names on posts, comments, presence and alerts.
export const COMMUNITY_NAME_MAX = 40;

export function communityName(name: string): string {
  let short = "";
  // Whole characters only: the limit must not cut an emoji in half.
  for (const char of name.trim()) {
    if (short.length + char.length > COMMUNITY_NAME_MAX) break;
    short += char;
  }
  return short.trim() || "Observer";
}
