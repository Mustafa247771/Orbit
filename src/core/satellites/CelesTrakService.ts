import { requestJson } from "@/core/network/requestJson";

const BASE_URL = "https://celestrak.org";

export function getGroup(key: string): Promise<unknown> {
  return requestJson(
    `${BASE_URL}/NORAD/elements/gp.php?GROUP=${encodeURIComponent(key)}&FORMAT=JSON`,
  );
}

export function getObject(id: number): Promise<unknown> {
  return requestJson(
    `${BASE_URL}/NORAD/elements/gp.php?CATNR=${id}&FORMAT=JSON`,
  );
}

export function getObjectTypes(): Promise<unknown> {
  return requestJson(`${BASE_URL}/satcat/records.php?GROUP=visual&FORMAT=JSON`);
}
