export interface UserStreakStats {
  globalSolved: number;
  solvedToday: number;
  currentStreak: number;
  dailyGoal: number;
}

export function computeStreakStats(
  solvedTimestamps: Array<string | null>,
  dailyGoal = 3
): UserStreakStats {
  const dayCounts = new Map<string, number>();
  let globalSolved = 0;

  for (const ts of solvedTimestamps) {
    globalSolved += 1;
    if (!ts) continue;
    const dayKey = ts.slice(0, 10); // YYYY-MM-DD (UTC)
    dayCounts.set(dayKey, (dayCounts.get(dayKey) ?? 0) + 1);
  }

  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const solvedToday = dayCounts.get(todayKey) ?? 0;

  // Count consecutive days with >= 1 solve starting today or yesterday
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!dayCounts.has(todayKey)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let currentStreak = 0;
  while (dayCounts.has(cursor.toISOString().slice(0, 10))) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return {
    globalSolved,
    solvedToday,
    currentStreak,
    dailyGoal: Math.max(1, dailyGoal),
  };
}
