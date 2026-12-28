export interface PlannedStage {
  order: string;
  name: string;
  play: string;
  prize: string;
  duration: string;
  status: '待开始' | '进行中' | '已完成';
}

export interface GeneratedEventPlan {
  id: string;
  title: string;
  scaleLabel: string;
  headcountText: string;
  screenSpec: string;
  vibeNote: string;
  themeId: 'aurora' | 'sky' | 'orchid';
  themeName: string;
  danmakuStrategy: string;
  stages: PlannedStage[];
  fromAi: boolean;
}

export type HeadcountOption = '50 人以内' | '50 – 200 人' | '200 – 500 人' | '500 人以上';
export type VenueOption = '小型包间 / 会议室' | '中型多功能厅' | '大型宴会厅' | '线上线下多会场';
export type VibeOption = '轻松破冰' | '热烈高燃' | '端庄正式' | '浪漫温馨';
export type PlayPrefOption =
  | '签到暖场'
  | '实时弹幕'
  | '滚动抽奖'
  | '数字竞猜'
  | '摇一摇竞技'
  | '红包雨';

export interface StructuredAiInput {
  headcount: HeadcountOption;
  venue: VenueOption;
  vibe: VibeOption;
  plays: PlayPrefOption[];
  extraNote: string;
}

export const HEADCOUNT_OPTIONS: HeadcountOption[] = [
  '50 人以内',
  '50 – 200 人',
  '200 – 500 人',
  '500 人以上',
];

export const VENUE_OPTIONS: VenueOption[] = [
  '小型包间 / 会议室',
  '中型多功能厅',
  '大型宴会厅',
  '线上线下多会场',
];

export const VIBE_OPTIONS: VibeOption[] = ['轻松破冰', '热烈高燃', '端庄正式', '浪漫温馨'];

export const PLAY_PREF_OPTIONS: PlayPrefOption[] = [
  '签到暖场',
  '实时弹幕',
  '滚动抽奖',
  '数字竞猜',
  '摇一摇竞技',
  '红包雨',
];

export const DEFAULT_AI_INPUT: StructuredAiInput = {
  headcount: '50 – 200 人',
  venue: '中型多功能厅',
  vibe: '热烈高燃',
  plays: ['签到暖场', '数字竞猜', '滚动抽奖'],
  extraNote: '',
};

export const DEFAULT_EVENT_PLAN: GeneratedEventPlan = generateStructuredAiPlan(DEFAULT_AI_INPUT, false);

export function generateStructuredAiPlan(
  input: StructuredAiInput,
  fromAi = true
): GeneratedEventPlan {
  const { headcount, venue, vibe, plays, extraNote } = input;
  const note = extraNote.trim();

  // Approximate headcount number for prize quota calculation
  const countNum =
    headcount === '50 人以内'
      ? 35
      : headcount === '50 – 200 人'
        ? 150
        : headcount === '200 – 500 人'
          ? 350
          : 600;

  // Match visual theme to chosen atmosphere
  let themeId: 'aurora' | 'sky' | 'orchid' = 'aurora';
  let themeName = '星燃暮紫';
  if (vibe === '热烈高燃') {
    themeId = 'sky';
    themeName = '炽焰鎏金';
  } else if (vibe === '端庄正式' || vibe === '浪漫温馨') {
    themeId = 'orchid';
    themeName = '暮霞紫韵';
  }

  // Match screen aspect/resolution to venue size
  const screenSpec =
    venue === '大型宴会厅'
      ? '32:9 超宽 LED 主屏'
      : venue === '线上线下多会场'
        ? '16:9 主屏 + 云端同步'
        : venue === '小型包间 / 会议室'
          ? '16:9 投影 / 电视屏'
          : '16:9 标准 LED 主屏';

  // Generate clean title
  let title = '星燃盛典 · 定制活动现场';
  if (note && note.length <= 16) {
    title = note;
  } else if (/团建|聚餐|小酌/.test(note) || headcount === '50 人以内') {
    title = vibe === '浪漫温馨' ? '星光私享聚会' : '团队专属互动专场';
  } else if (/婚礼/.test(note) || vibe === '浪漫温馨') {
    title = '星梦之夜 · 浪漫晚宴盛典';
  } else if (/发布|峰会|答谢|客户/.test(note) || vibe === '端庄正式') {
    title = '2027 品牌盛会暨贵宾答谢夜';
  } else {
    title = '2027 年度星燃盛典';
  }

  // Build dynamic ordered stages directly from user-selected play preferences
  const selectedPlays = plays.length > 0 ? plays : (['签到暖场', '滚动抽奖'] as PlayPrefOption[]);
  const stages: PlannedStage[] = [];
  let idx = 1;

  const pushStage = (name: string, play: string, prize: string, duration: string) => {
    stages.push({
      order: `环节 0${idx}`,
      name,
      play,
      prize,
      duration,
      status: '待开始',
    });
    idx += 1;
  };

  if (selectedPlays.includes('签到暖场') || selectedPlays.includes('实时弹幕')) {
    pushStage(
      selectedPlays.includes('实时弹幕') ? '扫码签到与弹幕暖场' : '扫码签到与头像墙汇聚',
      '3D 签到抽奖',
      `入场礼遇 · ${Math.max(3, Math.round(countNum * 0.06))} 份`,
      countNum >= 200 ? '15 分钟' : '10 分钟'
    );
  }

  if (selectedPlays.includes('摇一摇竞技')) {
    pushStage(
      vibe === '端庄正式' ? '全场团队竞速赛' : '全场摇一摇赛马竞速',
      '摇一摇竞技',
      `竞速优胜奖 · ${countNum >= 200 ? 10 : 5} 份`,
      '8 分钟'
    );
  }

  if (selectedPlays.includes('数字竞猜')) {
    pushStage(
      venue === '线上线下多会场' ? '多会场同步数字竞猜' : '全员数字竞猜与热力揭晓',
      '数字竞猜',
      `二等奖 · ${countNum >= 200 ? 8 : 3} 份`,
      '10 分钟'
    );
  }

  if (selectedPlays.includes('红包雨')) {
    pushStage(
      '限时全屏红包雨',
      '全屏红包雨',
      `现金 / 礼券池 · ${Math.max(15, Math.round(countNum * 0.25))} 份`,
      '5 分钟'
    );
  }

  if (selectedPlays.includes('滚动抽奖') || stages.length < 2) {
    pushStage(
      countNum >= 200 ? '压轴特等奖分批抽取' : '压轴幸运大奖抽取',
      '滚动暂停抽奖',
      `特等奖 · ${countNum >= 500 ? 5 : countNum >= 150 ? 3 : 1} 份`,
      '10 分钟'
    );
  }

  const danmakuStrategy = !selectedPlays.includes('实时弹幕')
    ? '仅开奖公示高亮播报'
    : vibe === '端庄正式'
      ? '底部条带 + 敏感词严格审核'
      : countNum >= 500
        ? '500+ 并发削峰 · 暖场全屏 / 开奖底部'
        : '全屏暖场弹幕 · 支持预设色';

  return {
    id: `ai-${Date.now()}`,
    title,
    scaleLabel: `${headcount} · ${venue}`,
    headcountText: headcount,
    screenSpec,
    vibeNote: `${vibe}基调 · ${screenSpec}`,
    themeId,
    themeName,
    danmakuStrategy,
    stages,
    fromAi,
  };
}

/**
 * Parse a free-text scenario prompt (e.g. clicked from Hero scenarios) into StructuredAiInput
 */
export function parsePromptToStructuredInput(prompt: string): StructuredAiInput {
  const numMatch = prompt.match(/(\d{1,4})\s*(?:人|位|名)/);
  const n = numMatch ? Number(numMatch[1]) : 150;

  const headcount: HeadcountOption =
    n <= 50
      ? '50 人以内'
      : n <= 200
        ? '50 – 200 人'
        : n <= 500
          ? '200 – 500 人'
          : '500 人以上';

  const venue: VenueOption = /分会场|多会场|线上/.test(prompt)
    ? '线上线下多会场'
    : /小酌|团建|聚餐|20 人|35 人/.test(prompt)
      ? '小型包间 / 会议室'
      : /盛典|晚宴|宴会|600/.test(prompt)
        ? '大型宴会厅'
        : '中型多功能厅';

  const vibe: VibeOption = /浪漫|婚礼|温馨/.test(prompt)
    ? '浪漫温馨'
    : /端庄|正式|峰会|答谢|发布/.test(prompt)
      ? '端庄正式'
      : /团建|小酌|破冰|轻松/.test(prompt)
        ? '轻松破冰'
        : '热烈高燃';

  const plays: PlayPrefOption[] = [];
  if (/签到/.test(prompt)) plays.push('签到暖场');
  if (/弹幕/.test(prompt)) plays.push('实时弹幕');
  if (/竞猜/.test(prompt)) plays.push('数字竞猜');
  if (/红包/.test(prompt)) plays.push('红包雨');
  if (/摇一摇|竞技/.test(prompt)) plays.push('摇一摇竞技');
  if (/抽奖|抽卡|滚屏/.test(prompt) || plays.length < 2) plays.push('滚动抽奖');

  return {
    headcount,
    venue,
    vibe,
    plays: Array.from(new Set(plays)),
    extraNote: prompt,
  };
}
