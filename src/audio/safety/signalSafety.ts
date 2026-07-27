export const MASTER_PEAK_LIMIT = 0.98;
export const EXCESSIVE_SIGNAL_THRESHOLD = 4;

export function signalIsNonFinite(sample: number): boolean {
  return !Number.isFinite(sample);
}

export function signalIsExcessive(sample: number): boolean {
  return Math.abs(sample) > EXCESSIVE_SIGNAL_THRESHOLD;
}

export function hardLimitSample(sample: number): number {
  return Math.max(-MASTER_PEAK_LIMIT, Math.min(MASTER_PEAK_LIMIT, sample));
}
