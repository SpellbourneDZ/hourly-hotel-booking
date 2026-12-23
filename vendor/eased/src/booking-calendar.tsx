import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Calendar } from "./date-picker/calendar";

const toLocal = (day: number) => {
  const date = new Date(day);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};
const toUtc = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

type Options = {
  start: number;
  end: number;
  onAnchor: (day: number | null) => void;
  onSelect: (start: number, end: number) => void;
};

export function mount(host: HTMLElement, { start, end, onAnchor, onSelect }: Options) {
  const root = createRoot(host);
  flushSync(() => root.render(
    <Calendar
      mode="range"
      locale="ru-RU"
      weekStartsOn={1}
      defaultValue={{ start: toLocal(start), end: toLocal(end) }}
      onValueChange={(range) => range && onSelect(toUtc(range.start), toUtc(range.end))}
      onAnchorChange={(day) => onAnchor(day === null ? null : toUtc(day))}
      restartOnEarlier
      autoFocus
    />,
  ));
  return () => root.unmount();
}
