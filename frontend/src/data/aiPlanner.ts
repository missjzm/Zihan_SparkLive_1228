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

export const DEFAULT_EVENT_PLAN: GeneratedEventPlan = {
  "id": "default",
  "title": "2027 年度星燃盛典",
  "scaleLabel": "50 – 200 人 · 中型多功能厅",
  "headcountText": "50 – 200 人",
  "screenSpec": "16:9 标准 LED 主屏",
  "vibeNote": "热烈高燃基调 · 16:9 标准 LED 主屏",
  "themeId": "sky",
  "themeName": "炽焰鎏金",
  "danmakuStrategy": "仅开奖公示高亮播报",
  "stages": [
    {
      "order": "环节 01",
      "name": "扫码签到与头像墙汇聚",
      "play": "3D 签到抽奖",
      "prize": "入场礼遇 · 9 份",
      "duration": "10 分钟",
      "status": "待开始"
    },
    {
      "order": "环节 02",
      "name": "全员数字竞猜与热力揭晓",
      "play": "数字竞猜",
      "prize": "二等奖 · 3 份",
      "duration": "10 分钟",
      "status": "待开始"
    },
    {
      "order": "环节 03",
      "name": "压轴幸运大奖抽取",
      "play": "滚动暂停抽奖",
      "prize": "特等奖 · 3 份",
      "duration": "10 分钟",
      "status": "待开始"
    }
  ],
  "fromAi": false
};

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
