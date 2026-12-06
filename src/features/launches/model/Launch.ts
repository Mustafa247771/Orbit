/**
 * How much of `net` can be trusted: "exact" to the minute, "hour", only the
 * "day", or "rough" (week, month, quarter, year), where `net` is a placeholder.
 */
export type LaunchPrecision = "exact" | "hour" | "day" | "rough";

export type Launch = {
  precision: LaunchPrecision;
  /** The API's short name for the precision, e.g. "M", "Q1", "WK". */
  precisionCode: string;
  id: string;
  name: string;
  provider: string;
  rocket: string;
  mission: string;
  missionType: string;
  description: string;
  net: string;
  windowStart: string;
  windowEnd: string;
  status: string;
  statusAbbreviation: string;
  location: string;
  pad: string;
  imageUrl: string | null;
  imageCredit: string | null;
  webcastLive: boolean;
};
