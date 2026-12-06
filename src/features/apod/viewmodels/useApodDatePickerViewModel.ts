import { useState } from "react";
import { formatMonthYear } from "@/core/time/format";
import {
  addDays,
  FIRST_APOD_DATE,
  monthGrid,
  validateApodDate,
} from "../model/apodDates";
import { ARCHIVE_NOTE, dayView } from "./apodViews";

export function useApodDatePickerViewModel(
  selected: string,
  today: string,
  onPick: (date: string) => void,
  onClose: () => void,
) {
  const initial = validateApodDate(selected, today) ? today : selected;
  const [input, setInput] = useState(initial);
  const [month, setMonth] = useState(`${initial.slice(0, 7)}-01`);
  const [error, setError] = useState<string | null>(null);
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const last =
    monthGrid(year, monthNumber)
      .flat()
      .filter((date) => date !== null)
      .at(-1) ?? month;
  const previous = `${addDays(month, -1).slice(0, 7)}-01`;
  const next = addDays(last, 1);
  const title = formatMonthYear(`${month}T12:00:00`);
  const pick = (date: string) => {
    const message = validateApodDate(date, today);
    setError(message);
    if (message) return;
    onPick(date.trim());
    onClose();
  };

  return {
    input,
    error,
    month,
    title,
    weeks: monthGrid(year, monthNumber).map((week) =>
      week.map((date) => (date ? dayView(date, selected, today) : null)),
    ),
    archiveNote: ARCHIVE_NOTE,
    previousDisabled: month.slice(0, 7) <= FIRST_APOD_DATE.slice(0, 7),
    nextDisabled: month.slice(0, 7) >= today.slice(0, 7),
    previousMonth: () => setMonth(previous),
    nextMonth: () => setMonth(next),
    changeInput: (text: string) => {
      setInput(text);
      setError(null);
    },
    pick,
  };
}
