import {Campaign, CampaignTester, FeedbackEntry} from '../types/models';

export function todayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysDateKey(baseDateKey: string, days: number): string {
  const [y, m, d] = baseDateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayDateKey(dt);
}

export function getDateRangeKeys(startDate: string, durationDays: number): string[] {
  const keys: string[] = [];
  for (let i = 0; i < durationDays; i += 1) {
    keys.push(addDaysDateKey(startDate, i));
  }
  return keys;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export function formatTimeHM(hour: number, minute: number): string {
  const h = Math.max(0, Math.min(23, hour));
  const m = Math.max(0, Math.min(59, minute));
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function generateInviteCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function computeStreak(
  dailyLogs: CampaignTester['dailyLogs'] | undefined,
  upToDateKey = todayDateKey(),
): {currentStreak: number; totalCompletedDays: number} {
  if (!dailyLogs) return {currentStreak: 0, totalCompletedDays: 0};

  const completedDates = Object.entries(dailyLogs)
    .filter(([, log]) => log.state === 'COMPLETED')
    .map(([k]) => k)
    .sort();

  const totalCompletedDays = completedDates.length;
  let streak = 0;
  let cursor = upToDateKey;

  // Allow today to still be in progress without breaking yesterday's streak
  if (dailyLogs[cursor]?.state !== 'COMPLETED') {
    cursor = addDaysDateKey(cursor, -1);
  }

  while (dailyLogs[cursor]?.state === 'COMPLETED') {
    streak += 1;
    cursor = addDaysDateKey(cursor, -1);
  }

  return {currentStreak: streak, totalCompletedDays};
}

export function buildQuestionnaireReport(
  campaign: Campaign,
  testers: CampaignTester[],
  feedback: FeedbackEntry[],
): string {
  const activeTesters = testers.filter(t => t.membershipStatus === 'ACTIVE');
  const leftTesters = testers.filter(t => t.membershipStatus === 'LEFT');
  const totalCheckIns = testers.reduce((sum, t) => sum + t.totalCompletedDays, 0);
  const bugCount = feedback.filter(f => f.category === 'BUG').length;
  const ideaCount = feedback.filter(f => f.category === 'IDEA').length;

  const lines = [
    `Beta Testing Summary — ${campaign.appName} (${campaign.packageName})`,
    `Window: ${campaign.startDate} to ${campaign.endDate} (${campaign.durationDays} days)`,
    `Daily Goal: ${campaign.dailyMinutes} min/day`,
    `Active Testers: ${activeTesters.length} | Left: ${leftTesters.length}`,
    `Completed Daily Check-Ins: ${totalCheckIns}`,
    `Feedback Logged: ${feedback.length} total (${bugCount} bugs, ${ideaCount} suggestions)`,
    '',
    'Recent Tester Feedback:',
    ...feedback.slice(0, 15).map(
      f => `- [${f.dateKey}] (${f.category}) ${f.displayName}: ${f.message}`,
    ),
  ];

  return lines.join('\n');
}
