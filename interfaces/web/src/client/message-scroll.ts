export interface ScrollMetrics {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}

const FOLLOW_THRESHOLD_PX = 72;

export function isNearLatest(metrics: ScrollMetrics): boolean {
  const remaining = metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight;
  return remaining <= FOLLOW_THRESHOLD_PX;
}
