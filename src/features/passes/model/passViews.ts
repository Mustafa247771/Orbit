import { formatDay, formatDateTime, formatTime } from "@/core/time/format";
import type { NextPass, Pass, PassQuality } from "./Pass";
import type { PredictedPass } from "./PassPredictionService";

export function passQuality(pass: PredictedPass): PassQuality {
  return pass.cloudPercent === null
    ? "Unknown"
    : pass.opticallyVisible
      ? "Good"
      : "Not visible";
}

export function passView(pass: PredictedPass): Pass {
  return {
    id: pass.id,
    day: formatDay(pass.startAt),
    time: formatTime(pass.startAt),
    direction: pass.direction,
    duration: `${pass.durationMinutes} min`,
    elevation: `${Math.round(pass.peakElevation)}°`,
    quality: passQuality(pass),
  };
}

export function nextPassView(pass: PredictedPass): NextPass {
  return {
    quality: passQuality(pass),
    time: formatTime(pass.startAt),
    when: formatDay(pass.startAt),
    visible: `${pass.durationMinutes} min`,
    maxElevation: `${Math.round(pass.peakElevation)}°`,
    clouds:
      pass.cloudPercent === null
        ? "Unknown"
        : `${Math.round(pass.cloudPercent)}%`,
  };
}

export function passDetailRows(pass: PredictedPass) {
  return [
    { label: "Starts", value: formatDateTime(pass.startAt) },
    {
      label: "Peak",
      value: `${formatTime(pass.peakAt)} · ${Math.round(pass.peakElevation)}°`,
    },
    ...(pass.visibleFrom !== null && pass.visibleUntil !== null
      ? [
          {
            label: "Visible",
            value:
              pass.visibleFrom === pass.visibleUntil
                ? `around ${formatTime(pass.visibleFrom)}`
                : `${formatTime(pass.visibleFrom)} to ${formatTime(pass.visibleUntil)}`,
          },
        ]
      : []),
    { label: "Ends", value: formatTime(pass.endAt) },
    {
      label: "Direction",
      value: `${pass.direction} · ${pass.durationMinutes} min`,
    },
    {
      label: "Cloud cover",
      value:
        pass.cloudPercent === null
          ? "Unknown"
          : `${Math.round(pass.cloudPercent)}%`,
    },
  ];
}
