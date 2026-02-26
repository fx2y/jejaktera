export const toInt = (value: number | string): number => {
  if (typeof value === "number") return value;
  return Number.parseInt(value, 10);
};

export const toNullableInt = (value: number | string | null): number | null => {
  if (value === null) return null;
  if (typeof value === "number") return value;
  return Number.parseInt(value, 10);
};
