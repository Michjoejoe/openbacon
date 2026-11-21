// Company size as a range. Nobody knows their exact headcount on day one, and the
// ranges follow the pricing boundaries (Start up to 150, Growth up to 500). The labels
// shown for each range are in the dictionary (i18n/messages/onboarding.ts, sizes).

export const SIZE_RANGES = [
  { id: "1-49", max: 49 },
  { id: "50-150", max: 150 },
  { id: "151-250", max: 250 },
  { id: "251-500", max: 500 },
  { id: "501-1000", max: 1000 },
  { id: "1000+", max: Number.POSITIVE_INFINITY },
] as const;

export type SizeRangeId = (typeof SIZE_RANGES)[number]["id"];

export const rangeFor = (employees: number) => SIZE_RANGES.find((r) => employees <= r.max) ?? SIZE_RANGES[SIZE_RANGES.length - 1];

export const rangeById = (id: SizeRangeId) => SIZE_RANGES.find((r) => r.id === id) ?? SIZE_RANGES[1];

export const planForRange = (id: SizeRangeId) => {
  const { max } = rangeById(id);
  return max <= 150 ? "Start" : max <= 500 ? "Growth" : "Enterprise";
};
