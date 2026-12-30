export type SwipeRelease = {
  translationX: number;
  translationY: number;
  velocityX: number;
  canceled: boolean;
};

export function swipeDestination(
  page: number, lastPage: number, width: number, axis: -1 | 1, release: SwipeRelease,
) {
  'worklet';
  const { translationX, translationY, velocityX, canceled } = release;
  const distance = Math.abs(translationX);
  if (canceled || distance < Math.abs(translationY) * 1.15) return page;
  const flick = distance >= 14 && velocityX * Math.sign(translationX) >= 500;
  if (!flick && distance < Math.min(56, width * 0.18)) return page;
  const step = axis * translationX > 0 ? 1 : -1;
  return Math.max(0, Math.min(lastPage, page + step));
}

export function isCarouselTouch(y: number, scrollY: number, top: number, bottom: number) {
  'worklet';
  const origin = y + scrollY;
  return origin >= top && origin < bottom;
}
