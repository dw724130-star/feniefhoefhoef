// Rough UI estimates for each search tier, not measured ratings or engine inputs.
const standard = { Beginner: 500, Casual: 900, Intermediate: 1300, Advanced: 1650, Master: 1900 };
const variant = { ...standard, Advanced: 1450, Master: 1550 };

export function usesVariantProfile(mode, elo) {
  return (mode === 'standard' && elo === 3600) || mode === 'switchfish';
}

export function estimatedElo(level, game) {
  const ratings = usesVariantProfile(game?.aiMode, game?.baseElo) ? variant : standard;
  return ratings[level];
}
