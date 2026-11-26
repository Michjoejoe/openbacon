import type { Formatter } from "../i18n/format-bound";
import type { Messages } from "../i18n/messages";

/** Minutes as "45 min" or, from two hours, "12.5 h", in the reader's language. */
export function duration(minutes: number, t: Messages["programmes"]["detail"], format: Formatter) {
  return minutes >= 120 ? t.hoursShort(format.number(Math.round(minutes / 6) / 10)) : t.minutesShort(format.number(Math.round(minutes)));
}
