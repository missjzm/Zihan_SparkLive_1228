import {
  GlobalPrizeItem,
  ParticipantRecord,
  RollLotteryRoundConfig,
  RosterConfig,
  RosterFieldDef,
  StudioStage,
  isHorseRaceStage,
  isRedPacketStage,
  isNumberGuessStage,
  isRollingLotteryStage,
  makePrizeThumbSvg,
} from '../types/studio';
import { formatRosterFieldValue } from '../utils/rosterExcel';

export type BuiltinGameKind = 'roll-lottery' | 'number-guess' | 'shake-horse' | 'red-packet-rain' | 'generic';

export function detectStageGameKind(stage: StudioStage | null): BuiltinGameKind {
  if (!stage) return 'generic';
  if (isRedPacketStage(stage)) return 'red-packet-rain';
  if (isHorseRaceStage(stage)) return 'shake-horse';
  if (isRollingLotteryStage(stage)) return 'roll-lottery';
  if (isNumberGuessStage(stage)) return 'number-guess';
  return 'generic';
}

export function resolveStageRounds(
  stage: StudioStage,
  prizePool?: GlobalPrizeItem[]
): RollLotteryRoundConfig[] {
  const sr = stage.settings?.rollRounds;
  if (sr && sr.length > 0) return sr;
  if (prizePool && prizePool.length > 0) {
    return prizePool.slice(0, 3).map((gp, idx) => ({
      id: `round-${gp.id}`,
      label: `第 ${idx + 1} 轮`,
      winnerCount: idx === 0 ? 3 : idx === 1 ? 2 : 1,
      prizeName: gp.prizeName,
      prizeImageUrl: gp.imageUrl,
    }));
  }
  return [
    {
      id: 'round-1',
      label: '第 1 轮',
      winnerCount: 3,
      prizeName: '惊喜好礼',
      prizeImageUrl: makePrizeThumbSvg('惊喜好礼', '#2563EB', '#38BDF8', '🎁'),
    },
    {
      id: 'round-2',
      label: '第 2 轮',
      winnerCount: 1,
      prizeName: '特等奖大奖',
      prizeImageUrl: makePrizeThumbSvg('特等奖', '#DC2626', '#F97316', '🏆'),
    },
  ];
}

export function resolveStageDisplayFields(
  roster: RosterConfig,
  stage: StudioStage | null,
  mode: 'activity' | 'win'
): RosterFieldDef[] {
  const defaultNameKey =
    roster.fields.find((f) => f.key === 'name')?.key ?? roster.fields[0]?.key ?? 'name';
  const st = stage?.settings;
  const keys = mode === 'win' ? st?.winDisplayFieldKeys : st?.displayFieldKeys;

  if (keys && keys.length > 0) {
    const configured = roster.fields.filter((f) => keys.includes(f.key));
    if (configured.length > 0) return configured;
  }

  const globalFallback = roster.fields.filter((f) =>
    mode === 'win' ? f.showOnWin : f.showInActivity
  );
  return globalFallback.length > 0
    ? globalFallback
    : roster.fields.filter((f) => f.key === defaultNameKey);
}

export function formatStageMemberField(
  member: ParticipantRecord,
  field: RosterFieldDef | undefined,
  stage: StudioStage | null
): string {
  if (!field) return member.avatarText;
  const shouldMask = Boolean(stage?.settings?.maskSensitiveFields !== false && field.masked);
  return formatRosterFieldValue(member.values[field.key], shouldMask);
}

export function getStageCardGridClass(count: number): string {
  if (count <= 1) return 'grid-cols-1 max-w-[220px] mx-auto w-full';
  if (count === 2) return 'grid-cols-2 max-w-[440px] mx-auto w-full';
  if (count <= 3) return 'grid-cols-3 w-full';
  if (count === 4) return 'grid-cols-2 max-w-[460px] mx-auto w-full';
  if (count <= 6) return 'grid-cols-3 w-full';
  if (count <= 8) return 'grid-cols-4 w-full';
  return 'grid-cols-5 w-full';
}
