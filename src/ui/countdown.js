/** Whole days until the next 25 December; 0 on the day itself. */
export function sleepsUntilChristmas(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let christmas = new Date(now.getFullYear(), 11, 25);
  if (today > christmas) christmas = new Date(now.getFullYear() + 1, 11, 25);
  return Math.round((christmas - today) / 86_400_000);
}

export const sleepsLabel = (sleeps) => (sleeps ? `${sleeps} ${sleeps === 1 ? 'sleep' : 'sleeps'} to go` : 'Merry Christmas');
