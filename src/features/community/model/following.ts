export function parseFollowing(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw.filter(
        (id): id is string =>
          typeof id === "string" && id.length > 0 && !id.includes("/"),
      ),
    ),
  ];
}
