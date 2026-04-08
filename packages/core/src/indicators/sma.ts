export const simpleMovingAverage = (
  values: number[],
  period: number,
): number | null => {
  if (period <= 0 || values.length < period) {
    return null;
  }

  const window = values.slice(-period);
  const sum = window.reduce((total, value) => total + value, 0);

  return sum / period;
};
