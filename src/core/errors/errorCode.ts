/**
 * The string `code` of an error-like value ("" when there is none). With
 * `stripNamespace` ("firestore"), "firestore/unavailable" reads as "unavailable".
 */
export function errorCode(error: unknown, stripNamespace?: string): string {
  if (typeof error !== "object" || error === null || !("code" in error)) return "";
  const code = error.code;
  if (typeof code !== "string") return "";

  const prefix = stripNamespace ? `${stripNamespace}/` : null;
  return prefix && code.startsWith(prefix) ? code.slice(prefix.length) : code;
}
