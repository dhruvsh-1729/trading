export const roundTo = (value: number, precision = 2): number => {
  const multiplier = 10 ** precision;
  return Math.round(value * multiplier) / multiplier;
};

export const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);
