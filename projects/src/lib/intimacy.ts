// 亲密度等级配置
export const INTIMACY_LEVELS: IntimacyLevel[] = [
  { level: 1, name: '初识', minRounds: 0 },
  { level: 2, name: '熟悉', minRounds: 3 },
  { level: 3, name: '好友', minRounds: 8 },
  { level: 4, name: '暧昧', minRounds: 15 },
  { level: 5, name: '心动', minRounds: 25 },
  { level: 6, name: '恋人', minRounds: 40 },
];

export type IntimacyLevel = { level: number; name: string; minRounds: number };

/**
 * 根据对话轮次计算亲密度等级
 */
export function getIntimacyLevel(rounds: number): IntimacyLevel {
  let result: IntimacyLevel = INTIMACY_LEVELS[0];
  for (const lvl of INTIMACY_LEVELS) {
    if (rounds >= lvl.minRounds) {
      result = lvl;
    }
  }
  return result;
}

/**
 * 检查是否达到新的里程碑
 * 返回新达到的里程碑等级（如果是新里程碑），否则返回 null
 */
export function checkMilestone(
  currentRounds: number,
  previousRounds: number
): IntimacyLevel | null {
  const currentLevel = getIntimacyLevel(currentRounds);
  const previousLevel = getIntimacyLevel(previousRounds);

  if (currentLevel.level > previousLevel.level) {
    return currentLevel;
  }
  return null;
}

/**
 * 获取下一个里程碑信息
 */
export function getNextMilestone(rounds: number): IntimacyLevel | null {
  const current = getIntimacyLevel(rounds);
  const nextIndex = INTIMACY_LEVELS.findIndex(l => l.level === current.level) + 1;
  if (nextIndex < INTIMACY_LEVELS.length) {
    return INTIMACY_LEVELS[nextIndex];
  }
  return null; // 已达最高等级
}
