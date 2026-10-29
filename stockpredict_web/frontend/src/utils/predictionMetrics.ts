import type { HistoricalTestResult } from '../types';

/** Price proximity, including the live classifier's direction-based projection. */
export const priceAccuracy = (
  result: Pick<HistoricalTestResult, 'price_accuracy' | 'regression_accuracy' | 'avg_error_rate'>,
): number | null => {
  const value = result.price_accuracy ?? result.regression_accuracy ?? (
    result.avg_error_rate != null ? 100 - result.avg_error_rate : null
  );
  return value != null && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null;
};
