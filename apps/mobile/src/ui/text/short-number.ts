/** 12 345 becomes 12.3k: the pills of the HUD never grow over the medallion. */
export const shortNumber = (value: number, format: (value: number) => string = String): string =>
  value < 10_000
    ? format(value)
    : value < 1_000_000
      ? `${format(Math.floor(value / 100) / 10)}k`
      : `${format(Math.floor(value / 100_000) / 10)}M`;
