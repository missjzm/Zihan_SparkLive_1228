import { GeneratedEventPlan, PlannedStage, DEFAULT_EVENT_PLAN } from '../data/aiPlanner';

export type StageCategory = '签到暖场' | '核心抽奖' | '竞技游戏' | '互动答题';
export type StageRunMode = 'sequential' | 'continuous';
export type ProjectStatus = 'preparing' | 'live' | 'ended';

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  {
    label: string;
    pillClass: string;
    dotClass: string;
    headerPillClass: string;
  }
> = {
  preparing: {
    label: '准备中',
    pillClass: 'border-amber-200 bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
    headerPillClass: 'border-amber-300/40 bg-amber-400/20 text-amber-100',
  },
  live: {
    label: '正在进行',
    pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dotClass: 'bg-emerald-500 animate-pulse',
    headerPillClass: 'border-emerald-300/45 bg-emerald-400/20 text-emerald-100',
  },
  ended: {
    label: '已结束',
    pillClass: 'border-slate-200 bg-slate-100 text-slate-600',
    dotClass: 'bg-slate-400',
    headerPillClass: 'border-white/25 bg-white/12 text-slate-200',
  },
};
export type AspectMode = '16:9' | 'dual' | '32:9';
export type ScreenAspect = '16:9' | '32:9' | '9:16';
export type StudioThemeId = 'spark-violet' | 'ember-gold' | 'orchid-rose' | 'midnight-royal';
export type DanmakuMode = 'fullscreen' | 'bottom' | 'off';
export type DanmakuSpeed = 'slow' | 'normal' | 'fast';
export type DanmakuPosition = 'top' | 'middle' | 'bottom' | 'fullscreen';
export type FrameStructureId = 'classic-header' | 'immersive-minimal' | 'ceremony-border' | 'bottom-dock';
export type CardSurfaceStyle = 'glass' | 'bordered' | 'minimal';
export type BgShadowMode = 'none' | 'vignette' | 'top' | 'bottom' | 'left' | 'right' | 'center' | 'full';

export const BG_SHADOW_PRESETS: Array<{ id: BgShadowMode; label: string }> = [
  { id: 'none', label: '无阴影' },
  { id: 'vignette', label: '四周暗角' },
  { id: 'top', label: '顶部压暗' },
  { id: 'bottom', label: '底部压暗' },
  { id: 'left', label: '左侧压暗' },
  { id: 'right', label: '右侧压暗' },
  { id: 'center', label: '中央压暗' },
  { id: 'full', label: '全局匀暗' },
];

export type WidgetType =
  | 'logo'
  | 'title'
  | 'stage'
  | 'winners'
  | 'danmaku'
  | 'qrcode'
  | 'countdown'
  | 'notice'
  | 'text'
  | 'image';

export interface ScreenWidget {
  id: string;
  type: WidgetType;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  visible: boolean;
  locked: boolean;
  opacity: number;
  text?: string;
  subtext?: string;
  imageUrl?: string;
  removed?: boolean;
  accentColor?: string;
  showGlassBg?: boolean;
  fontSize?: 'sm' | 'md' | 'lg';
}

export interface ScreenConfig {
  aspect: AspectMode;
  themeId: StudioThemeId;
  danmakuMode: DanmakuMode;
  danmakuEnabled?: boolean;
  danmakuSpeed?: DanmakuSpeed;
  danmakuPosition?: DanmakuPosition;
  showGrid: boolean;
  glowIntensity: number;
  frameStyle?: FrameStructureId;
  cardStyle?: CardSurfaceStyle;
  customBgColor?: string;
  customBgImage?: string;
  bgBrightness?: number; // 30..150 (default 100)
  bgShadowMode?: BgShadowMode;
  bgShadowOpacity?: number; // 0..90 (default 45)
  widgets: ScreenWidget[];
}

/** Global visual theme & unified frame structure shared across all screens */
export interface GlobalStyleSpec {
  themeId: StudioThemeId;
  frameStyle: FrameStructureId;
  cardStyle: CardSurfaceStyle;
  brandName: string;
  showBrandLogo: boolean;
  headerSubtitle: string;
  glowIntensity: number;
  danmakuMode: DanmakuMode;
  danmakuEnabled?: boolean;
  danmakuSpeed?: DanmakuSpeed;
  danmakuPosition?: DanmakuPosition;
  customBgColor?: string;
  customBgImage?: string;
  bgBrightness?: number;
  bgShadowMode?: BgShadowMode;
  bgShadowOpacity?: number;
}

/** Individual physical/logical screen managed in 分屏管理 */
export interface ScreenDisplayUnit {
  id: string;
  name: string;
  role: 'main' | 'sub';
  aspect: ScreenAspect;
  description: string;
  config: ScreenConfig;
}

export interface PrizeTierConfig {
  id: string;
  levelName: string;
  prizeName: string;
  winnerCount: number;
  imageUrl: string;
  enabled: boolean;
}

export interface RegistrationField {
  key: string;
  label: string;
  placeholder: string;
  enabled: boolean;
  required: boolean;
  showOnScreen: boolean;
  masked?: boolean;
  isCustom?: boolean;
}

export interface ParticipantRecord {
  id: string;
  avatarText: string;
  values: Record<string, string>;
}

export interface RosterFieldDef {
  key: string;
  label: string;
  isBuiltIn: boolean;
  showInActivity: boolean;
  showOnWin: boolean;
  masked?: boolean;
}

export interface ScanJoinQuestion {
  id: string;
  label: string;
  placeholder: string;
  required: boolean;
}

export interface WeChatJoinedParticipant {
  id: string;
  nickname: string;
  avatarText: string;
  avatarColor: string;
  openId: string;
  joinedDate: string; // YYYY-MM-DD (Rule 7: date only)
  answers: Record<string, string>;
}

export type ScanAuthMode = 'none' | 'password' | 'field';

export interface ScanJoinConfig {
  enabled: boolean;
  requireQuestions: boolean;
  questions: ScanJoinQuestion[];
  requireNickname?: boolean;
  authMode?: ScanAuthMode;
  authPassword?: string;
  authFieldKey?: string;
}

export type RosterJoinMode = 'excel' | 'wechat' | 'both' | 'code';

export interface RosterConfig {
  fields: RosterFieldDef[];
  members: ParticipantRecord[];
  joinMode?: RosterJoinMode;
  eventJoinCode?: string;
  wechatMembers?: WeChatJoinedParticipant[];
  scanJoinConfig?: ScanJoinConfig;
  allowWeChatScanJoin?: boolean;
  lastImportFileName?: string;
  lastImportAt?: number;
}

export interface RollingLotteryConfig {
  prizes: PrizeTierConfig[];
  enableQrScan: boolean;
  enableCustomForm: boolean;
  formTitle: string;
  formFields: RegistrationField[];
  showAvatarOnScreen: boolean;
  displayLayout: 'grid' | 'spotlight';
  participants: ParticipantRecord[];
}

export type RepeatWinPolicy = 'inherit' | 'exclude' | 'allow';
export type EligibilityMode = 'all' | 'checkedIn' | 'groups';
export type DanmakuAuditMode = 'autoFilter' | 'manual' | 'direct';
export type SpeedLevel = 'slow' | 'medium' | 'fast';

/** Event-level Global Prize Pool item (single source of truth across all stages) */
export interface GlobalPrizeItem {
  id: string;
  levelName: string;
  prizeName: string;
  imageUrl: string;
  totalStock: number;
  consumedStock: number;
  enabled: boolean;
}

/** Per-stage binding to a Global Prize Pool item */
export interface StagePrizeBinding {
  prizeId: string;
  quota: number;
  weight?: number; // Probability weight for lucky wheel / blind box
}

/** Per-stage round configuration for 滚动暂停抽奖 (roll-lottery) */
export interface RollLotteryRoundConfig {
  id: string;
  label: string;
  winnerCount: number;
  prizeName: string;
  prizeImageUrl: string;
}

/** Per-stage custom prize item configured directly inside 奖品设置 */
export interface StagePrizeItem {
  id: string;
  name: string;
  imageUrl: string;
  winnerCount: number;
}

/** All modules are currently unlocked */
export function isModuleUnlocked(_moduleId: string): boolean {
  return true;
}

/** Unified V1 settings schema for ALL activities (main screen & sub-screen) */
export interface StageUnifiedSettings {
  // Tab 1: 基础信息
  eligibilityMode: EligibilityMode;
  selectedGroups: string[];
  excludeBlacklist: boolean;
  allowQrBackfill: boolean;
  repeatWinPolicy: RepeatWinPolicy;
  // Legacy / prize pool binding
  prizeBindings: StagePrizeBinding[];
  stagePrizes?: StagePrizeItem[];
  // Tab 2: 玩法设置（滚动暂停抽奖专属轮次配置）
  rollRounds?: RollLotteryRoundConfig[];
  rounds?: number;
  // Tab 2: 玩法设置（数字竞猜抽奖）
  guessTargetNumber?: string;
  guessAllowDecimal?: boolean;
  guessMaxDigitsPerPlayer?: number;
  guessWinnerCount?: number;
  // V1 Lottery-specific
  drawBatchSize: number;
  scrollSpeed: SpeedLevel;
  countdownSec: number;
  displayLayout: 'grid' | 'spotlight';
  // V1 Continuous sub-screen specific
  refreshSpeed: SpeedLevel;
  maxDisplayItems: number;
  danmakuAuditMode: DanmakuAuditMode;
  announcements: string[];
  // Tab 3: 显示与控制
  overrideDisplayFields: boolean;
  showAvatar?: boolean;
  displayFieldKeys: string[];
  winDisplayFieldKeys: string[];
  maskSensitiveFields: boolean;
  danmakuMode: 'inherit' | DanmakuMode;
  enableSound: boolean;
  allowVoidRedraw: boolean;
  autoArchive: boolean;
}

export interface StudioStage {
  uid: string;
  moduleId: string;
  name: string;
  play: string;
  category: StageCategory;
  runMode: StageRunMode; // 'sequential' = 主屏按序单屏 | 'continuous' = 副屏全程多屏
  assignedScreenIds: string[]; // sequential: max 1 screen; continuous: 1..N screens
  prizeLevel: string;
  quota: number;
  durationMin: number;
  remark: string;
  enabled: boolean;
  customScreen: ScreenConfig | null;
  rollingConfig?: RollingLotteryConfig;
  settings?: StageUnifiedSettings;
}

export interface GuessSubmissionRecord {
  id: string;
  participant: ParticipantRecord;
  value: number;
  gap: number;
}

export type GuessPhase = 'idle' | 'collecting' | 'closed' | 'revealed';

export interface GuessStageRuntimeState {
  phase: GuessPhase;
  remainingSec: number;
  submissions: GuessSubmissionRecord[];
  revealedWinners?: GuessSubmissionRecord[];
}

/** Persistent live control & winner records saved with the project so F5 refresh / tab switch never loses results */
export interface ProjectLiveRuntimeState {
  activeSeqIdx: number;
  completedUids: string[];
  selectedRoundByStage: Record<string, string>;
  rollingWinnersByStage: Record<string, Record<string, ParticipantRecord[]>>;
  guessStateByStage: Record<string, GuessStageRuntimeState>;
  broadcastHistory: string[];
}

export interface StudioProjectState {
  id: string;
  title: string;
  status: ProjectStatus;
  tags: string[];
  createdAt: number;
  meetingDate?: string; // YYYY-MM-DD (Rule 7: date only)
  expectedHeadcount: number;
  targetDurationMin: number;
  venue: string;
  projectNote: string;
  scaleLabel: string;
  noRepeat: boolean;
  globalStyle: GlobalStyleSpec;
  screens: ScreenDisplayUnit[];
  globalScreen: ScreenConfig;
  stages: StudioStage[];
  roster: RosterConfig;
  prizePool: GlobalPrizeItem[];
  liveState?: ProjectLiveRuntimeState;
  updatedAt: number;
}

export interface ActivityModule {
  id: string;
  name: string;
  play: string;
  category: StageCategory;
  runMode: StageRunMode;
  summary: string;
  defaultPrize: string;
  defaultQuota: number;
  defaultDuration: number;
  defaultRemark: string;
}

export interface StudioThemeSpec {
  id: StudioThemeId;
  name: string;
  desc: string;
  swatch: string;
  canvasBg: string;
  accentHex: string;
}

export const STUDIO_THEMES: StudioThemeSpec[] = [
  {
    id: 'spark-violet',
    name: '星燃暮紫',
    desc: '经典暮紫与暖金光效，适配企业盛典',
    swatch: 'from-[#2A1752] via-[#51256F] to-[#FB923C]',
    canvasBg: 'from-[#1B1136] via-[#2F1950] to-[#4A203E]',
    accentHex: '#FDBA74',
  },
  {
    id: 'ember-gold',
    name: '炽焰鎏金',
    desc: '深绯红与鎏金质感，喜庆高燃氛围',
    swatch: 'from-[#361428] via-[#6B2335] to-[#FBBF24]',
    canvasBg: 'from-[#231029] via-[#3E1832] to-[#572623]',
    accentHex: '#FCD34D',
  },
  {
    id: 'orchid-rose',
    name: '暮霞紫韵',
    desc: '柔和紫霞与玫瑰金，优雅晚宴答谢',
    swatch: 'from-[#231445] via-[#592478] to-[#F472B6]',
    canvasBg: 'from-[#1E1340] via-[#371B5B] to-[#54225E]',
    accentHex: '#F9A8D4',
  },
  {
    id: 'midnight-royal',
    name: '星耀深靛',
    desc: '深靛蓝与香槟金，科技峰会发布会',
    swatch: 'from-[#12183B] via-[#272D6B] to-[#F59E0B]',
    canvasBg: 'from-[#101433] via-[#1C2254] to-[#2F1F52]',
    accentHex: '#FDE68A',
  },
];

export const FRAME_STRUCTURES: Array<{
  id: FrameStructureId;
  name: string;
  desc: string;
}> = [
  { id: 'classic-header', name: '顶部礼仪横幅', desc: '顶部统一 Logo 与主标题栏，下方主舞台居中' },
  { id: 'immersive-minimal', name: '极简无框沉浸', desc: '弱化边框修饰，最大化呈现互动核心区域' },
  { id: 'ceremony-border', name: '典雅双线画框', desc: '四周细腻星光描边，突出大型晚宴仪式感' },
  { id: 'bottom-dock', name: '底部状态条框架', desc: '底部固定弹幕与提示条，上方全幅视觉展示' },
];

export const PRIZE_LEVEL_OPTIONS = [
  '特等奖',
  '一等奖',
  '二等奖',
  '三等奖',
  '幸运阳光奖',
  '入场伴手礼',
  '现金红包池',
  '竞速优胜奖',
  '最佳节目奖',
];

export const ACTIVITY_LIBRARY: ActivityModule[] = [
  // === 持续活动（副屏全程开放，支持多屏同步）===
  {
    id: 'danmaku-warm',
    name: '全屏实时弹幕',
    play: '实时弹幕',
    category: '签到暖场',
    runMode: 'continuous',
    summary: '全程开放祝福弹幕上墙，支持多屏同步滚动',
    defaultPrize: '全程互动',
    defaultQuota: 0,
    defaultDuration: 0,
    defaultRemark: '副屏全程开放，自动开启敏感词拦截',
  },
  {
    id: 'honor-board',
    name: '实时荣耀中奖榜',
    play: '荣耀榜单',
    category: '核心抽奖',
    runMode: 'continuous',
    summary: '全程同步滚动展示所有已开奖的获奖名单',
    defaultPrize: '实时公示',
    defaultQuota: 0,
    defaultDuration: 0,
    defaultRemark: '多屏实时同步最新中奖者与奖品等级',
  },
  {
    id: 'qr-guide',
    name: '全程扫码参与墙',
    play: '扫码指引',
    category: '签到暖场',
    runMode: 'continuous',
    summary: '常驻活动二维码与已签到人数，方便迟到者随时加入',
    defaultPrize: '入场指引',
    defaultQuota: 0,
    defaultDuration: 0,
    defaultRemark: '副屏常驻，便于来宾随时扫码入池',
  },
  {
    id: 'notice-ticker',
    name: '系统公告播报栏',
    play: '公告播报',
    category: '互动答题',
    runMode: 'continuous',
    summary: '全程置顶或底部播报议程提醒、中奖通知与赞助信息',
    defaultPrize: '议程播报',
    defaultQuota: 0,
    defaultDuration: 0,
    defaultRemark: '可随时在多屏推送紧急现场通知',
  },

  // === 顺序活动（主屏按节目单顺序开展，仅限单屏）===
  {
    id: 'checkin-3d',
    name: '3D 扫码签到墙',
    play: '3D 签到',
    category: '签到暖场',
    runMode: 'sequential',
    summary: '微信扫码入场，大屏头像汇聚成企业 Logo',
    defaultPrize: '入场伴手礼',
    defaultQuota: 10,
    defaultDuration: 15,
    defaultRemark: '开场环节，主屏展示 3D 头像汇聚墙',
  },
  {
    id: 'danmaku-draw',
    name: '弹幕锦鲤抽奖',
    play: '弹幕抽奖',
    category: '签到暖场',
    runMode: 'sequential',
    summary: '从实时祝福弹幕定格抽锦鲤',
    defaultPrize: '幸运阳光奖',
    defaultQuota: 3,
    defaultDuration: 8,
    defaultRemark: '发送祝福弹幕即可进入本轮锦鲤抽签',
  },
  {
    id: 'roll-lottery',
    name: '滚动暂停抽奖',
    play: '滚动抽奖',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '5 档奖品配置 + 扫码表单 + 滚动暂停锁奖',
    defaultPrize: '5 档奖项',
    defaultQuota: 21,
    defaultDuration: 10,
    defaultRemark: '压轴主力抽奖，支持 5 档贴图与暂停锁奖',
  },
  {
    id: 'number-guess',
    name: '数字竞猜抽奖',
    play: '数字竞猜',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '限时猜数，最接近目标者中奖',
    defaultPrize: '一等奖',
    defaultQuota: 5,
    defaultDuration: 10,
    defaultRemark: '目标值开奖前加密，封盘后揭晓热力图',
  },
  {
    id: 'nebula-3d',
    name: '3D 巨幕星云抽奖',
    play: '3D 巨幕抽奖',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '全员头像星云旋转聚光揭晓',
    defaultPrize: '特等奖',
    defaultQuota: 2,
    defaultDuration: 10,
    defaultRemark: '适合大屏压轴大奖，仪式感强',
  },
  {
    id: 'lucky-wheel',
    name: '幸运大转盘',
    play: '转盘抽奖',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '扇区与中奖权重自由配置',
    defaultPrize: '二等奖',
    defaultQuota: 8,
    defaultDuration: 8,
    defaultRemark: '可配置多档实物与礼券扇区概率',
  },
  {
    id: 'grid-flip',
    name: '九宫格翻牌',
    play: '九宫格抽奖',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '聚光逐格跃动，翻牌即揭晓',
    defaultPrize: '三等奖',
    defaultQuota: 10,
    defaultDuration: 8,
    defaultRemark: '轻快直观，适合中场多轮连续抽取',
  },
  {
    id: 'blind-box',
    name: '惊喜开盲盒',
    play: '盲盒抽奖',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '限量盲盒池含隐藏款惊喜',
    defaultPrize: '三等奖',
    defaultQuota: 12,
    defaultDuration: 8,
    defaultRemark: '适合年轻团队，可设置隐藏款大奖',
  },
  {
    id: 'golden-egg',
    name: '金锤砸金蛋',
    play: '砸金蛋',
    category: '核心抽奖',
    runMode: 'sequential',
    summary: '喜庆破蛋动效揭晓好礼',
    defaultPrize: '二等奖',
    defaultQuota: 6,
    defaultDuration: 8,
    defaultRemark: '客户答谢与庆典晚宴常用喜庆玩法',
  },
  {
    id: 'shake-horse',
    name: '疯狂摇一摇赛马',
    play: '摇一摇竞速',
    category: '竞技游戏',
    runMode: 'sequential',
    summary: '全员摇手机竞速，实时前十榜',
    defaultPrize: '竞速优胜奖',
    defaultQuota: 5,
    defaultDuration: 8,
    defaultRemark: '前 5 名直接获得竞速优胜奖',
  },
  {
    id: 'red-packet-rain',
    name: '全屏红包雨',
    play: '红包雨',
    category: '竞技游戏',
    runMode: 'sequential',
    summary: '限时红包与礼券雨全员抢',
    defaultPrize: '现金红包池',
    defaultQuota: 30,
    defaultDuration: 5,
    defaultRemark: '中场提神高潮，红包实时直发微信',
  },
  {
    id: 'speed-car',
    name: '极速赛车冲刺',
    play: '摇一摇赛车',
    category: '竞技游戏',
    runMode: 'sequential',
    summary: '科技赛道漂移竞速冲刺',
    defaultPrize: '竞速优胜奖',
    defaultQuota: 5,
    defaultDuration: 8,
    defaultRemark: '适合发布会与科技感主题年会',
  },
  {
    id: 'tug-of-war',
    name: '红蓝阵营拔河',
    play: '分组对抗',
    category: '竞技游戏',
    runMode: 'sequential',
    summary: '双阵营全员合力摇屏拔河',
    defaultPrize: '竞速优胜奖',
    defaultQuota: 10,
    defaultDuration: 8,
    defaultRemark: '按部门或扫码自动分红蓝两队对抗',
  },
  {
    id: 'quiz-rush',
    name: '企业知识抢答赛',
    play: '知识抢答',
    category: '互动答题',
    runMode: 'sequential',
    summary: '限时抢答计分，融入企业文化',
    defaultPrize: '二等奖',
    defaultQuota: 5,
    defaultDuration: 12,
    defaultRemark: '提前上传企业年度里程碑题库',
  },
  {
    id: 'program-vote',
    name: '节目投票评比',
    play: '实时投票',
    category: '互动答题',
    runMode: 'sequential',
    summary: '晚会节目实时票选大屏公示',
    defaultPrize: '最佳节目奖',
    defaultQuota: 3,
    defaultDuration: 10,
    defaultRemark: '每人限投 2 票，大屏柱状图实时刷新',
  },
];

export const STUDIO_PRESETS: Array<{
  id: string;
  label: string;
  desc: string;
  moduleIds: string[];
}> = [
  {
    id: 'annual-gala',
    label: '企业年会标配',
    desc: '顺序 + 持续双屏',
    moduleIds: ['checkin-3d', 'shake-horse', 'number-guess', 'roll-lottery', 'danmaku-warm', 'honor-board'],
  },
  {
    id: 'team-building',
    label: '团建聚会破冰',
    desc: '轻快高燃互动',
    moduleIds: ['tug-of-war', 'blind-box', 'red-packet-rain', 'danmaku-warm', 'qr-guide'],
  },
  {
    id: 'brand-summit',
    label: '峰会答谢盛典',
    desc: '端庄商务流程',
    moduleIds: ['checkin-3d', 'quiz-rush', 'program-vote', 'nebula-3d', 'honor-board', 'notice-ticker'],
  },
];

export function createDefaultGlobalStyle(themeId: StudioThemeId = 'spark-violet'): GlobalStyleSpec {
  return {
    themeId,
    frameStyle: 'classic-header',
    cardStyle: 'glass',
    brandName: '星燃现场 SparkLive',
    showBrandLogo: true,
    headerSubtitle: '全场景实时互动 · 多屏联动呈现',
    glowIntensity: 65,
    danmakuMode: 'bottom',
  };
}

export function createDefaultScreenConfig(
  eventTitle: string,
  aspect: AspectMode = '16:9',
  themeId: StudioThemeId = 'spark-violet'
): ScreenConfig {
  const isDual = aspect === 'dual';
  const isWide = aspect === '32:9';

  const widgets: ScreenWidget[] = [
    {
      id: 'w-logo',
      type: 'logo',
      label: '企业品牌 Logo',
      x: 3,
      y: 4,
      w: isWide ? 16 : 24,
      h: 10,
      zIndex: 4,
      visible: true,
      locked: false,
      opacity: 100,
      text: '星燃现场 SparkLive',
      showGlassBg: false,
      fontSize: 'sm',
    },
    {
      id: 'w-title',
      type: 'title',
      label: '活动主标题',
      x: isDual ? 26 : 24,
      y: 4,
      w: isDual ? 46 : 52,
      h: 13,
      zIndex: 5,
      visible: true,
      locked: false,
      opacity: 100,
      text: eventTitle,
      subtext: '全场景实时互动 · 全局防重已启用',
      showGlassBg: false,
      fontSize: 'lg',
    },
    {
      id: 'w-countdown',
      type: 'countdown',
      label: '环节倒计时',
      x: isWide ? 84 : 79,
      y: 4,
      w: isWide ? 13 : 18,
      h: 11,
      zIndex: 5,
      visible: true,
      locked: false,
      opacity: 95,
      text: '03:00',
      subtext: '本轮倒计时',
      showGlassBg: true,
      fontSize: 'md',
    },
    {
      id: 'w-stage',
      type: 'stage',
      label: '玩法主舞台',
      x: isWide ? 22 : isDual ? 3 : 5,
      y: 20,
      w: isWide ? 56 : isDual ? 64 : 66,
      h: 60,
      zIndex: 2,
      visible: true,
      locked: false,
      opacity: 100,
      text: '核心互动主画布',
      subtext: '自动跟随当前顺序活动渲染',
      showGlassBg: true,
      fontSize: 'md',
    },
    {
      id: 'w-winners',
      type: 'winners',
      label: '实时荣耀榜',
      x: isWide ? 80 : isDual ? 69 : 73,
      y: 20,
      w: isWide ? 17 : isDual ? 28 : 24,
      h: 40,
      zIndex: 3,
      visible: true,
      locked: false,
      opacity: 95,
      text: '实时荣耀榜',
      showGlassBg: true,
      fontSize: 'sm',
    },
    {
      id: 'w-qrcode',
      type: 'qrcode',
      label: '扫码参与码',
      x: isWide ? 3 : isDual ? 69 : 73,
      y: isWide ? 20 : 62,
      w: isWide ? 17 : isDual ? 28 : 24,
      h: isWide ? 36 : 18,
      zIndex: 4,
      visible: true,
      locked: false,
      opacity: 98,
      text: '微信扫码加入互动',
      subtext: '实时同步大屏',
      showGlassBg: true,
      fontSize: 'sm',
    },
    {
      id: 'w-danmaku',
      type: 'danmaku',
      label: '实时弹幕',
      x: 3,
      y: 84,
      w: 94,
      h: 12,
      zIndex: 6,
      visible: true,
      locked: false,
      opacity: 95,
      text: '实时弹幕轨道',
      showGlassBg: true,
      fontSize: 'sm',
    },
    {
      id: 'w-notice',
      type: 'notice',
      label: '系统公告条',
      x: 18,
      y: 16,
      w: 64,
      h: 8,
      zIndex: 7,
      visible: false,
      locked: false,
      opacity: 95,
      text: '系统公告：压轴大奖即将开启，请全员保持小程序在线',
      showGlassBg: true,
      fontSize: 'sm',
    },
  ];

  return {
    aspect,
    themeId,
    danmakuMode: 'bottom',
    showGrid: true,
    glowIntensity: 65,
    widgets,
  };
}

export function createSubScreenConfig(
  eventTitle: string,
  focus: 'danmaku' | 'winners',
  themeId: StudioThemeId = 'spark-violet'
): ScreenConfig {
  const base = createDefaultScreenConfig(eventTitle, '16:9', themeId);
  const widgets: ScreenWidget[] = [
    { ...base.widgets[0], x: 3, y: 4, w: 26, h: 10 },
    { ...base.widgets[1], x: 30, y: 4, w: 46, h: 12, subtext: focus === 'danmaku' ? '副屏 · 实时弹幕互动屏' : '副屏 · 全程中奖荣耀公示' },
    {
      id: 'w-stage',
      type: 'stage',
      label: '玩法主舞台',
      x: 4,
      y: 20,
      w: 60,
      h: 60,
      zIndex: 2,
      visible: false,
      locked: false,
      opacity: 100,
      showGlassBg: true,
      fontSize: 'md',
    },
    {
      id: 'w-winners',
      type: 'winners',
      label: '实时荣耀榜',
      x: focus === 'winners' ? 4 : 68,
      y: 20,
      w: focus === 'winners' ? 62 : 28,
      h: 60,
      zIndex: 3,
      visible: true,
      locked: false,
      opacity: 98,
      text: '全场中奖荣耀榜',
      showGlassBg: true,
      fontSize: 'md',
    },
    {
      id: 'w-danmaku',
      type: 'danmaku',
      label: '实时弹幕',
      x: focus === 'danmaku' ? 4 : 4,
      y: focus === 'danmaku' ? 20 : 83,
      w: focus === 'danmaku' ? 62 : 92,
      h: focus === 'danmaku' ? 60 : 12,
      zIndex: 4,
      visible: true,
      locked: false,
      opacity: 98,
      text: '全屏持续弹幕互动区',
      showGlassBg: true,
      fontSize: 'md',
    },
    {
      id: 'w-qrcode',
      type: 'qrcode',
      label: '扫码参与码',
      x: 68,
      y: focus === 'winners' ? 20 : 83,
      w: 28,
      h: focus === 'winners' ? 26 : 13,
      zIndex: 5,
      visible: true,
      locked: false,
      opacity: 98,
      text: '微信扫码发弹幕 / 抽奖',
      subtext: '全程开放加入',
      showGlassBg: true,
      fontSize: 'sm',
    },
    { ...base.widgets[7], visible: focus === 'winners', x: 68, y: 50, w: 28, h: 30 },
  ];

  return {
    aspect: '16:9',
    themeId,
    danmakuMode: focus === 'danmaku' ? 'fullscreen' : 'bottom',
    showGrid: false,
    glowIntensity: 65,
    widgets,
  };
}

export function isCustomPageStage(st: Pick<StudioStage, 'moduleId'>): boolean {
  return st.moduleId === 'custom-page';
}

/** Unified headcount computation respecting roster.joinMode across AllActivities, Roster, and Publish views */
export function getProjectTotalHeadcount(proj: Pick<StudioProjectState, 'roster'>): number {
  const wechatCount = proj.roster.wechatMembers?.length ?? 0;
  const excelCount = proj.roster.members.length;
  const joinMode: RosterJoinMode =
    proj.roster.joinMode ?? (proj.roster.scanJoinConfig?.enabled ? 'both' : 'excel');
  if (joinMode === 'excel') return excelCount;
  if (joinMode === 'wechat' || joinMode === 'code') return wechatCount;
  return excelCount + wechatCount;
}

/** Unified check for whether a project has active danmaku (main screen overlay OR enabled sub-screen danmaku) */
export function projectHasDanmaku(proj: StudioProjectState): boolean {
  const mainConfig = proj.screens[0]?.config;
  const mainDanmakuOn =
    mainConfig?.danmakuEnabled !== undefined
      ? mainConfig.danmakuEnabled
      : proj.globalStyle?.danmakuEnabled !== undefined
        ? proj.globalStyle.danmakuEnabled
        : (proj.globalStyle?.danmakuMode ?? 'bottom') !== 'off';
  if (mainDanmakuOn) return true;
  return proj.stages.some(
    (s) =>
      s.enabled &&
      (s.moduleId.includes('danmaku') || /弹幕/.test(s.name) || /弹幕/.test(s.play))
  );
}

/** Build unified lottery participant pool respecting joinMode (Excel + WeChat/Code participants) */
export function getUnifiedLotteryPool(
  roster: RosterConfig,
  fallbackParticipants: ParticipantRecord[] = []
): ParticipantRecord[] {
  const joinMode: RosterJoinMode =
    roster.joinMode ?? (roster.scanJoinConfig?.enabled ? 'both' : 'excel');
  const wechatRecords: ParticipantRecord[] = (roster.wechatMembers ?? []).map((w) => ({
    id: w.id,
    avatarText: w.avatarText || w.nickname[0] || '微',
    values: {
      name: w.nickname,
      department: '扫码加入',
      empNo: w.openId,
      phone: '',
      ...w.answers,
    },
  }));

  let combined: ParticipantRecord[] = [];
  if (joinMode === 'excel') {
    combined = roster.members;
  } else if (joinMode === 'wechat' || joinMode === 'code') {
    combined = wechatRecords;
  } else {
    combined = [...roster.members, ...wechatRecords];
  }

  return combined.length > 0 ? combined : roster.members.length > 0 ? roster.members : fallbackParticipants;
}

export function createDefaultProjectLiveState(): ProjectLiveRuntimeState {
  return {
    activeSeqIdx: 0,
    completedUids: [],
    selectedRoundByStage: {},
    rollingWinnersByStage: {},
    guessStateByStage: {},
    broadcastHistory: ['欢迎莅临本次盛典，请微信扫码完成入场签到。'],
  };
}

/**
 * Compute excluded participant IDs for a target stage (and optional current round),
 * respecting `project.noRepeat` and each stage's `repeatWinPolicy`:
 * - `'allow'`: allows repeat winners without excluding anyone
 * - `'exclude'`: winners of that stage do NOT consume global eligibility in OTHER stages
 * - `'inherit'`: follows `project.noRepeat` across all stages & rounds
 */
export function getExcludedWinnerIdsForStage(
  project: Pick<StudioProjectState, 'noRepeat' | 'stages' | 'liveState'>,
  targetStage: StudioStage,
  currentRoundId?: string
): Set<string> {
  const excluded = new Set<string>();
  const targetPolicy = targetStage.settings?.repeatWinPolicy ?? 'inherit';
  if (targetPolicy === 'allow') return excluded;
  if (!project.noRepeat) return excluded;

  const live = project.liveState;
  if (!live) return excluded;

  for (const st of project.stages) {
    const isSameStage = st.uid === targetStage.uid;
    const stPolicy = st.settings?.repeatWinPolicy ?? 'inherit';
    // Stages marked 'exclude' ("不计入全局") do not block winners from winning in OTHER stages
    if (!isSameStage && stPolicy === 'exclude') continue;

    // 1. Rolling lottery winners
    const stageRoundsMap = live.rollingWinnersByStage?.[st.uid];
    if (stageRoundsMap) {
      for (const [rid, winners] of Object.entries(stageRoundsMap)) {
        if (isSameStage && currentRoundId && rid === currentRoundId) continue;
        for (const w of winners) {
          excluded.add(w.id);
        }
      }
    }

    // 2. Revealed number-guessing winners
    if (!isSameStage) {
      const gState = live.guessStateByStage?.[st.uid];
      if (gState?.phase === 'revealed' && Array.isArray(gState.revealedWinners)) {
        for (const sub of gState.revealedWinners) {
          excluded.add(sub.participant.id);
        }
      }
    }
  }

  return excluded;
}

/** Collect all confirmed live winners across the entire project for Honor Board / Main Screen winners widget */
export function getProjectAllLiveWinners(
  project: Pick<StudioProjectState, 'stages' | 'roster' | 'liveState' | 'prizePool'>
): Array<{ name: string; prize: string; stageUid: string }> {
  const live = project.liveState;
  if (!live) return [];

  const defaultNameKey =
    project.roster.fields.find((f) => f.key === 'name')?.key ??
    project.roster.fields[0]?.key ??
    'name';

  const results: Array<{ name: string; prize: string; stageUid: string }> = [];

  for (const st of project.stages) {
    const winKey = st.settings?.winDisplayFieldKeys?.[0] || defaultNameKey;
    // Rolling lottery rounds
    const roundMap = live.rollingWinnersByStage?.[st.uid];
    if (roundMap) {
      const configuredRounds = st.settings?.rollRounds ?? [];
      for (const [rid, winners] of Object.entries(roundMap)) {
        const roundMeta = configuredRounds.find((r) => r.id === rid);
        const prizeLabel = roundMeta?.prizeName || st.prizeLevel || st.name;
        for (const p of winners) {
          results.push({
            name: p.values[winKey] || p.values[defaultNameKey] || p.avatarText,
            prize: prizeLabel,
            stageUid: st.uid,
          });
        }
      }
    }

    // Number guess revealed winners
    const gState = live.guessStateByStage?.[st.uid];
    if (gState?.phase === 'revealed' && Array.isArray(gState.revealedWinners)) {
      gState.revealedWinners.forEach((sub, idx) => {
        results.push({
          name:
            sub.participant.values[winKey] ||
            sub.participant.values[defaultNameKey] ||
            sub.participant.avatarText,
          prize: `${st.name} · 第${idx + 1}名`,
          stageUid: st.uid,
        });
      });
    }
  }

  return results;
}

/** Resolve ScreenConfig with GlobalStyleSpec fallbacks so Editor, Console, and Projection render identically */
export function resolveScreenCanvasConfig(
  baseConfig: ScreenConfig,
  globalStyle: GlobalStyleSpec,
  isMain: boolean,
  isCustomPage = false
): ScreenConfig {
  return {
    ...baseConfig,
    frameStyle: baseConfig.frameStyle ?? globalStyle.frameStyle,
    cardStyle: baseConfig.cardStyle ?? globalStyle.cardStyle,
    customBgColor: baseConfig.customBgColor ?? globalStyle.customBgColor,
    customBgImage: baseConfig.customBgImage ?? globalStyle.customBgImage,
    bgBrightness: baseConfig.bgBrightness ?? globalStyle.bgBrightness ?? 100,
    bgShadowMode: baseConfig.bgShadowMode ?? globalStyle.bgShadowMode,
    bgShadowOpacity: baseConfig.bgShadowOpacity ?? globalStyle.bgShadowOpacity,
    danmakuEnabled: isCustomPage
      ? (baseConfig.danmakuEnabled ?? false)
      : isMain
        ? (baseConfig.danmakuEnabled ??
          globalStyle.danmakuEnabled ??
          globalStyle.danmakuMode !== 'off')
        : (baseConfig.danmakuEnabled ?? false),
    danmakuSpeed: baseConfig.danmakuSpeed ?? globalStyle.danmakuSpeed ?? 'normal',
    danmakuPosition:
      baseConfig.danmakuPosition ??
      globalStyle.danmakuPosition ??
      (globalStyle.danmakuMode === 'fullscreen' ? 'fullscreen' : 'bottom'),
  };
}

/** Clean, freely editable slide canvas for custom pages added in 活动顺序 (no locked stage widget) */
export function createCustomPageScreenConfig(
  pageTitle: string,
  globalStyle?: Partial<GlobalStyleSpec>,
  aspect: AspectMode = '16:9'
): ScreenConfig {
  const themeId = globalStyle?.themeId ?? 'spark-violet';
  const showGlassBg = (globalStyle?.cardStyle ?? 'glass') !== 'minimal';
  return {
    aspect,
    themeId,
    danmakuMode: 'off',
    danmakuEnabled: false,
    showGrid: false,
    glowIntensity: globalStyle?.glowIntensity ?? 65,
    frameStyle: globalStyle?.frameStyle ?? 'immersive-minimal',
    cardStyle: globalStyle?.cardStyle ?? 'glass',
    customBgColor: globalStyle?.customBgColor,
    customBgImage: globalStyle?.customBgImage,
    widgets: [
      {
        id: `w-logo-${Date.now().toString(36)}`,
        type: 'logo',
        label: '品牌标识',
        x: 4,
        y: 5,
        w: 24,
        h: 9,
        zIndex: 10,
        visible: globalStyle?.showBrandLogo ?? true,
        locked: false,
        opacity: 100,
        text: globalStyle?.brandName ?? '星燃现场 SparkLive',
        showGlassBg: false,
      },
      {
        id: `w-title-${Date.now().toString(36)}`,
        type: 'title',
        label: '页面主标题',
        x: 16,
        y: 26,
        w: 68,
        h: 22,
        zIndex: 12,
        visible: true,
        locked: false,
        opacity: 100,
        text: pageTitle,
        subtext: '双击标题或正文即可自由修改，右键画布可插入图片与更多元素',
        fontSize: 'lg',
        showGlassBg: false,
      },
      {
        id: `w-text-${Date.now().toString(36)}`,
        type: 'text',
        label: '页面正文',
        x: 20,
        y: 54,
        w: 60,
        h: 24,
        zIndex: 11,
        visible: true,
        locked: false,
        opacity: 100,
        text: '在这里输入展示内容、议程说明、领导致辞或欢迎语',
        subtext: '支持拖拽调整位置与大小，也可在右侧「元素工具」添加二维码、图片、倒计时等组件',
        fontSize: 'md',
        showGlassBg,
      },
    ],
  };
}

export function createDefaultScreens(
  eventTitle: string,
  themeId: StudioThemeId = 'spark-violet',
  mainAspect: ScreenAspect = '16:9'
): ScreenDisplayUnit[] {
  return [
    {
      id: 'screen-main',
      name: '主屏（舞台中央）',
      role: 'main',
      aspect: mainAspect,
      description: '承接全部顺序活动，按节目单顺序逐步展示',
      config: createDefaultScreenConfig(
        eventTitle,
        mainAspect === '32:9' ? '32:9' : '16:9',
        themeId
      ),
    },
    {
      id: 'screen-sub-a',
      name: '副屏 A（左侧弹幕屏）',
      role: 'sub',
      aspect: '16:9',
      description: '全程保持开放，承载弹幕互动与扫码指引',
      config: createSubScreenConfig(eventTitle, 'danmaku', themeId),
    },
    {
      id: 'screen-sub-b',
      name: '副屏 B（右侧荣耀屏）',
      role: 'sub',
      aspect: '16:9',
      description: '全程保持开放，实时公示各轮中奖荣耀榜',
      config: createSubScreenConfig(eventTitle, 'winners', themeId),
    },
  ];
}

export function cloneScreenConfig(cfg: ScreenConfig): ScreenConfig {
  return {
    ...cfg,
    widgets: cfg.widgets.map((w) => ({ ...w })),
  };
}

function makeDefaultPrizeSvg(title: string, bgFrom: string, bgTo: string, emoji: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180" viewBox="0 0 240 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgFrom}"/><stop offset="100%" stop-color="${bgTo}"/></linearGradient></defs><rect width="240" height="180" rx="20" fill="url(#g)"/><circle cx="196" cy="34" r="46" fill="white" fill-opacity="0.12"/><circle cx="38" cy="152" r="36" fill="white" fill-opacity="0.1"/><text x="120" y="88" font-size="48" text-anchor="middle" dominant-baseline="middle">${emoji}</text><text x="120" y="142" font-family="sans-serif" font-size="14" font-weight="600" fill="white" fill-opacity="0.92" text-anchor="middle">${title}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createDefaultRollingLotteryConfig(): RollingLotteryConfig {
  return {
    prizes: [
      {
        id: 'tier-1',
        levelName: '特等奖',
        prizeName: 'MacBook Pro 16"',
        winnerCount: 1,
        imageUrl: makeDefaultPrizeSvg('MacBook Pro', '#DC2626', '#F59E0B', '💻'),
        enabled: true,
      },
      {
        id: 'tier-2',
        levelName: '一等奖',
        prizeName: 'iPhone 17 Pro',
        winnerCount: 2,
        imageUrl: makeDefaultPrizeSvg('iPhone 17 Pro', '#EA580C', '#FB7185', '📱'),
        enabled: true,
      },
      {
        id: 'tier-3',
        levelName: '二等奖',
        prizeName: 'Apple Watch Ultra',
        winnerCount: 3,
        imageUrl: makeDefaultPrizeSvg('Watch Ultra', '#7C3AED', '#EC4899', '⌚'),
        enabled: true,
      },
      {
        id: 'tier-4',
        levelName: '三等奖',
        prizeName: 'AirPods Pro 3',
        winnerCount: 5,
        imageUrl: makeDefaultPrizeSvg('AirPods Pro', '#2563EB', '#38BDF8', '🎧'),
        enabled: true,
      },
      {
        id: 'tier-5',
        levelName: '幸运奖',
        prizeName: '星燃年度定制礼盒',
        winnerCount: 10,
        imageUrl: makeDefaultPrizeSvg('定制礼盒', '#0D9488', '#34D399', '🎁'),
        enabled: true,
      },
    ],
    enableQrScan: true,
    enableCustomForm: true,
    formTitle: '扫码填写信息参与现场抽奖',
    formFields: [
      { key: 'name', label: '姓名', placeholder: '请输入真实姓名', enabled: true, required: true, showOnScreen: true },
      { key: 'department', label: '部门', placeholder: '例如：研发中心', enabled: true, required: true, showOnScreen: true },
      { key: 'empNo', label: '编号', placeholder: '例如：XR-0108', enabled: true, required: false, showOnScreen: true },
      { key: 'phone', label: '手机号', placeholder: '用于中奖通知核销', enabled: true, required: false, showOnScreen: false, masked: true },
      { key: 'seat', label: '桌号 / 座位', placeholder: '例如：A08 桌', enabled: false, required: false, showOnScreen: false },
      { key: 'wish', label: '新年祝福', placeholder: '写一句现场祝福语', enabled: false, required: false, showOnScreen: false },
    ],
    showAvatarOnScreen: true,
    displayLayout: 'grid',
    participants: [],
  };
}

export function makePrizeThumbSvg(title: string, colorA: string, colorB: string, emoji: string): string {
  return makeDefaultPrizeSvg(title, colorA, colorB, emoji);
}

export function createDefaultGlobalPrizePool(): GlobalPrizeItem[] {
  return [
    {
      id: 'gp-1',
      levelName: '特等奖',
      prizeName: 'MacBook Pro 16" M4',
      imageUrl: makeDefaultPrizeSvg('MacBook Pro', '#DC2626', '#F97316', '💻'),
      totalStock: 1,
      consumedStock: 0,
      enabled: true,
    },
    {
      id: 'gp-2',
      levelName: '一等奖',
      prizeName: 'iPhone 17 Pro',
      imageUrl: makeDefaultPrizeSvg('iPhone 17 Pro', '#EA580C', '#FB7185', '📱'),
      totalStock: 3,
      consumedStock: 0,
      enabled: true,
    },
    {
      id: 'gp-3',
      levelName: '二等奖',
      prizeName: 'Apple Watch Ultra',
      imageUrl: makeDefaultPrizeSvg('Watch Ultra', '#7C3AED', '#EC4899', '⌚'),
      totalStock: 6,
      consumedStock: 0,
      enabled: true,
    },
    {
      id: 'gp-4',
      levelName: '三等奖',
      prizeName: 'AirPods Pro 3',
      imageUrl: makeDefaultPrizeSvg('AirPods Pro', '#2563EB', '#38BDF8', '🎧'),
      totalStock: 10,
      consumedStock: 0,
      enabled: true,
    },
    {
      id: 'gp-5',
      levelName: '幸运阳光奖',
      prizeName: '星燃年度定制礼盒',
      imageUrl: makeDefaultPrizeSvg('定制礼盒', '#0D9488', '#34D399', '🎁'),
      totalStock: 20,
      consumedStock: 0,
      enabled: true,
    },
  ];
}

export function isPrizeEligibleStage(st: Pick<StudioStage, 'runMode' | 'moduleId'>): boolean {
  if (st.moduleId === 'custom-page') return false;
  if (st.runMode === 'continuous') {
    // Pure display continuous sub-screen modules do not issue prizes
    return false;
  }
  return true;
}

export function isLotteryStage(st: Pick<StudioStage, 'category' | 'runMode' | 'moduleId'>): boolean {
  if (st.runMode === 'continuous') return false;
  return st.category === '核心抽奖' || st.moduleId === 'danmaku-draw';
}

export function isWeightedLotteryStage(st: Pick<StudioStage, 'moduleId'>): boolean {
  return st.moduleId === 'lucky-wheel' || st.moduleId === 'blind-box';
}

export function getAllocatedPrizeCount(
  stages: StudioStage[],
  prizeId: string,
  excludeStageUid?: string
): number {
  return stages.reduce((sum, st) => {
    if (st.uid === excludeStageUid) return sum;
    const binding = st.settings?.prizeBindings.find((b) => b.prizeId === prizeId);
    return sum + (binding ? binding.quota : 0);
  }, 0);
}

export function createDefaultStageSettings(
  stage: Pick<StudioStage, 'moduleId' | 'runMode' | 'prizeLevel' | 'quota'>,
  prizePool: GlobalPrizeItem[],
  rosterFields: RosterFieldDef[]
): StageUnifiedSettings {
  const defaultBindings: StagePrizeBinding[] = [];
  if (stage.runMode === 'sequential' && prizePool.length > 0) {
    if (stage.moduleId === 'roll-lottery') {
      prizePool
        .filter((p) => p.enabled)
        .slice(0, 5)
        .forEach((p) => {
          const avail = Math.max(1, p.totalStock - p.consumedStock);
          defaultBindings.push({ prizeId: p.id, quota: Math.min(avail, p.totalStock), weight: 20 });
        });
    } else {
      const matched =
        prizePool.find((p) => p.levelName === stage.prizeLevel && p.enabled) ??
        prizePool.find((p) => p.enabled);
      if (matched) {
        const avail = Math.max(1, matched.totalStock - matched.consumedStock);
        defaultBindings.push({
          prizeId: matched.id,
          quota: Math.min(Math.max(1, stage.quota || 1), avail),
          weight: 100,
        });
      }
    }
  }

  const stagePrizes: StagePrizeItem[] = defaultBindings.map((b) => {
    const matched = prizePool.find((p) => p.id === b.prizeId);
    return {
      id: `sp-${b.prizeId}`,
      name: matched?.prizeName || matched?.levelName || '惊喜奖品',
      imageUrl: matched?.imageUrl || makePrizeThumbSvg('惊喜奖品', '#DC2626', '#F97316', '🎁'),
      winnerCount: Math.max(1, b.quota || 1),
    };
  });

  const nameOnlyKey =
    rosterFields.find((f) => f.key === 'name')?.key ?? rosterFields[0]?.key ?? 'name';

  const defaultRollRounds: RollLotteryRoundConfig[] | undefined =
    stage.moduleId === 'roll-lottery'
      ? [
          {
            id: 'round-1',
            label: '第 1 轮',
            winnerCount: 3,
            prizeName: prizePool[2]?.prizeName || '三等奖礼盒',
            prizeImageUrl:
              prizePool[2]?.imageUrl || makePrizeThumbSvg('三等奖', '#2563EB', '#38BDF8', '🎧'),
          },
          {
            id: 'round-2',
            label: '第 2 轮',
            winnerCount: 2,
            prizeName: prizePool[1]?.prizeName || 'iPad Air',
            prizeImageUrl:
              prizePool[1]?.imageUrl || makePrizeThumbSvg('二等奖', '#7C3AED', '#EC4899', '📱'),
          },
          {
            id: 'round-3',
            label: '第 3 轮',
            winnerCount: 1,
            prizeName: prizePool[0]?.prizeName || '特等奖大奖',
            prizeImageUrl:
              prizePool[0]?.imageUrl || makePrizeThumbSvg('特等奖', '#DC2626', '#F97316', '🏆'),
          },
        ]
      : undefined;

  return {
    eligibilityMode: 'all',
    selectedGroups: [],
    excludeBlacklist: true,
    allowQrBackfill: true,
    repeatWinPolicy: 'inherit',
    prizeBindings: defaultBindings,
    stagePrizes,
    rollRounds: defaultRollRounds,
    rounds: defaultRollRounds ? defaultRollRounds.length : 1,
    drawBatchSize: stage.moduleId === 'nebula-3d' ? 1 : 3,
    scrollSpeed: 'medium',
    countdownSec: 30,
    displayLayout: stage.moduleId === 'nebula-3d' ? 'spotlight' : 'grid',
    refreshSpeed: 'medium',
    maxDisplayItems: stage.moduleId === 'danmaku-warm' ? 40 : 12,
    danmakuAuditMode: 'autoFilter',
    announcements:
      stage.moduleId === 'notice-ticker'
        ? ['欢迎莅临活动现场，扫码即可参与互动抽奖', '请保持现场秩序，中奖嘉宾凭工牌或手机号核销']
        : [],
    overrideDisplayFields: false,
    showAvatar: true,
    displayFieldKeys: [nameOnlyKey],
    winDisplayFieldKeys: [nameOnlyKey],
    maskSensitiveFields: true,
    guessTargetNumber: '618',
    guessAllowDecimal: false,
    guessMaxDigitsPerPlayer: 1,
    guessWinnerCount: 3,
    danmakuMode: 'inherit',
    enableSound: true,
    allowVoidRedraw: true,
    autoArchive: true,
  };
}

export function isRollingLotteryStage(st: Pick<StudioStage, 'moduleId' | 'play'>): boolean {
  return st.moduleId === 'roll-lottery' || /滚动/.test(st.play);
}

export function isNumberGuessStage(st: Pick<StudioStage, 'moduleId' | 'play'>): boolean {
  return st.moduleId === 'number-guess' || /竞猜/.test(st.play);
}

export function createStageFromModule(mod: ActivityModule): StudioStage {
  const isRolling = mod.id === 'roll-lottery';
  const rollingConfig = isRolling ? createDefaultRollingLotteryConfig() : undefined;
  const rollingTotal = rollingConfig
    ? rollingConfig.prizes.filter((p) => p.enabled).reduce((s, p) => s + p.winnerCount, 0)
    : mod.defaultQuota;

  // Sequential defaults to single main screen; Continuous defaults to multi sub-screens
  const defaultScreens =
    mod.runMode === 'sequential'
      ? ['screen-main']
      : mod.id === 'honor-board'
        ? ['screen-sub-b', 'screen-main']
        : ['screen-sub-a', 'screen-sub-b'];

  return {
    uid: `st-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    moduleId: mod.id,
    name: mod.name,
    play: mod.play,
    category: mod.category,
    runMode: mod.runMode,
    assignedScreenIds: defaultScreens,
    prizeLevel: isRolling ? '5 档奖项' : mod.defaultPrize,
    quota: rollingTotal,
    durationMin: mod.defaultDuration,
    remark: mod.defaultRemark,
    enabled: true,
    customScreen: null,
    rollingConfig,
  };
}

function guessModuleForPlannedStage(st: PlannedStage): ActivityModule {
  if (/签到/.test(st.play) || /签到/.test(st.name)) return ACTIVITY_LIBRARY.find((m) => m.id === 'checkin-3d')!;
  if (/弹幕/.test(st.play)) return ACTIVITY_LIBRARY.find((m) => m.id === 'danmaku-warm')!;
  if (/竞猜/.test(st.play)) return ACTIVITY_LIBRARY.find((m) => m.id === 'number-guess')!;
  if (/摇一摇|竞速/.test(st.play)) return ACTIVITY_LIBRARY.find((m) => m.id === 'shake-horse')!;
  if (/红包/.test(st.play)) return ACTIVITY_LIBRARY.find((m) => m.id === 'red-packet-rain')!;
  if (/答题/.test(st.play)) return ACTIVITY_LIBRARY.find((m) => m.id === 'quiz-rush')!;
  if (/投票/.test(st.play)) return ACTIVITY_LIBRARY.find((m) => m.id === 'program-vote')!;
  return ACTIVITY_LIBRARY.find((m) => m.id === 'roll-lottery')!;
}

export function createDefaultScanJoinConfig(): ScanJoinConfig {
  return {
    enabled: true,
    requireQuestions: false,
    questions: [
      { id: 'q-dept', label: '所属部门或公司', placeholder: '请输入所属部门', required: true },
      { id: 'q-wish', label: '活动寄语', placeholder: '送出一句祝福语', required: false },
    ],
  };
}

export function createDefaultWeChatMembers(): WeChatJoinedParticipant[] {
  const today = new Date();
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const dateStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  return [
    {
      id: 'wx-1',
      nickname: '星光漫游者',
      avatarText: '星',
      avatarColor: 'bg-emerald-500',
      openId: 'oX8k****9a2F',
      joinedDate: dateStr,
      answers: { 'q-dept': '华东大区', 'q-wish': '祝活动圆满成功！' },
    },
    {
      id: 'wx-2',
      nickname: '清风徐来',
      avatarText: '清',
      avatarColor: 'bg-sky-500',
      openId: 'oM4p****3c7L',
      joinedDate: dateStr,
      answers: { 'q-dept': '市场品牌部', 'q-wish': '期待大奖花落谁家' },
    },
    {
      id: 'wx-3',
      nickname: 'Summer_Lin',
      avatarText: 'S',
      avatarColor: 'bg-violet-500',
      openId: 'oQ2z****6d9K',
      joinedDate: dateStr,
      answers: { 'q-dept': '产品研发部', 'q-wish': '新年快乐！' },
    },
  ];
}

export function createDefaultRosterConfig(variant: 'gala' | 'team' | 'empty' = 'gala'): RosterConfig {
  const baseFields: RosterFieldDef[] = [
    { key: 'name', label: '姓名', isBuiltIn: true, showInActivity: true, showOnWin: true },
    { key: 'department', label: '部门', isBuiltIn: true, showInActivity: false, showOnWin: false },
    { key: 'empNo', label: '编号', isBuiltIn: true, showInActivity: false, showOnWin: false },
    { key: 'phone', label: '手机号', isBuiltIn: true, showInActivity: false, showOnWin: false, masked: true },
  ];

  if (variant === 'empty') {
    return { fields: baseFields, members: [] };
  }

  if (variant === 'team') {
    return {
      fields: [
        ...baseFields,
        { key: 'custom_小组', label: '分组', isBuiltIn: false, showInActivity: false, showOnWin: false },
      ],
      members: [
        { id: 'tm-1', avatarText: '张', values: { name: '张若辰', department: '前端架构组', empNo: 'RD-201', phone: '138****1021', custom_小组: '红队' } },
        { id: 'tm-2', avatarText: '李', values: { name: '李沐言', department: '后端服务组', empNo: 'RD-205', phone: '139****4432', custom_小组: '蓝队' } },
        { id: 'tm-3', avatarText: '王', values: { name: '王艺璇', department: '交互设计组', empNo: 'RD-209', phone: '136****7721', custom_小组: '红队' } },
        { id: 'tm-4', avatarText: '刘', values: { name: '刘梓航', department: '测试效能组', empNo: 'RD-214', phone: '137****5510', custom_小组: '蓝队' } },
        { id: 'tm-5', avatarText: '杨', values: { name: '杨思琪', department: '前端架构组', empNo: 'RD-218', phone: '135****8823', custom_小组: '红队' } },
        { id: 'tm-6', avatarText: '黄', values: { name: '黄俊杰', department: '后端服务组', empNo: 'RD-222', phone: '138****3398', custom_小组: '蓝队' } },
      ],
    };
  }

  return {
    fields: baseFields,
    members: [
      { id: 'p-1', avatarText: '林', values: { name: '林知夏', department: '产品设计部', empNo: 'XR-0102', phone: '138****8421' } },
      { id: 'p-2', avatarText: '陈', values: { name: '陈思远', department: '研发中心', empNo: 'XR-0118', phone: '139****3190' } },
      { id: 'p-3', avatarText: '周', values: { name: '周婉清', department: '品牌市场部', empNo: 'XR-0135', phone: '136****9054' } },
      { id: 'p-4', avatarText: '陆', values: { name: '陆明哲', department: '研发中心', empNo: 'XR-0149', phone: '137****6728' } },
      { id: 'p-5', avatarText: '沈', values: { name: '沈佳宁', department: '客户成功部', empNo: 'XR-0162', phone: '135****4419' } },
      { id: 'p-6', avatarText: '顾', values: { name: '顾承宇', department: '研发中心', empNo: 'XR-0174', phone: '138****2276' } },
      { id: 'p-7', avatarText: '许', values: { name: '许诺言', department: '战略运营部', empNo: 'XR-0188', phone: '139****5503' } },
      { id: 'p-8', avatarText: '唐', values: { name: '唐景行', department: '解决方案部', empNo: 'XR-0205', phone: '137****1184' } },
      { id: 'p-9', avatarText: '苏', values: { name: '苏清欢', department: '人力资源部', empNo: 'XR-0216', phone: '136****7732' } },
      { id: 'p-10', avatarText: '赵', values: { name: '赵子墨', department: '研发中心', empNo: 'XR-0229', phone: '138****6610' } },
      { id: 'p-11', avatarText: '吴', values: { name: '吴雨桐', department: '财务法务部', empNo: 'XR-0241', phone: '139****8842' } },
      { id: 'p-12', avatarText: '郑', values: { name: '郑明轩', department: '解决方案部', empNo: 'XR-0255', phone: '135****9917' } },
    ],
  };
}

export function projectFromEventPlan(plan: GeneratedEventPlan): StudioProjectState {
  const themeMap: Record<GeneratedEventPlan['themeId'], StudioThemeId> = {
    aurora: 'spark-violet',
    sky: 'ember-gold',
    orchid: 'orchid-rose',
  };
  const themeId = themeMap[plan.themeId];
  const aspect: AspectMode = plan.screenSpec.includes('32:9') ? '32:9' : '16:9';

  const stages: StudioStage[] = plan.stages.map((st, idx) => {
    const mod = guessModuleForPlannedStage(st);
    const created = createStageFromModule(mod);
    return {
      ...created,
      uid: `st-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name: st.name,
    };
  });

  // Ensure default project always showcases both 顺序活动 and 持续活动
  if (!stages.some((s) => s.runMode === 'continuous')) {
    stages.push(createStageFromModule(ACTIVITY_LIBRARY.find((m) => m.id === 'danmaku-warm')!));
    stages.push(createStageFromModule(ACTIVITY_LIBRARY.find((m) => m.id === 'honor-board')!));
  }

  const cleanTitle =
    (plan.title || '').replace(/\s*·\s*[\d\s–-]+人(?:以内|以上)?$/u, '').trim() ||
    '2027 年度星燃盛典';

  const screens = createDefaultScreens(cleanTitle, themeId, aspect === '32:9' ? '32:9' : '16:9');

  const now = Date.now();
  return {
    id: `proj-${plan.id}`,
    title: cleanTitle,
    status: 'preparing',
    tags: ['年度盛典'],
    createdAt: now,
    meetingDate: '',
    expectedHeadcount: 12,
    targetDurationMin: 90,
    venue: plan.scaleLabel.split('·')[1]?.trim() || '中型多功能厅',
    projectNote: plan.vibeNote,
    scaleLabel: plan.scaleLabel,
    noRepeat: true,
    globalStyle: createDefaultGlobalStyle(themeId),
    screens,
    globalScreen: screens[0].config,
    stages,
    roster: createDefaultRosterConfig('gala'),
    prizePool: createDefaultGlobalPrizePool(),
    updatedAt: now,
  };
}

export interface NewProjectInput {
  title: string;
  tags?: string[];
  meetingDate?: string;
  expectedHeadcount: number;
  targetDurationMin: number;
  venue: string;
  projectNote: string;
  presetId: 'blank' | string;
  initialRoster?: RosterConfig;
}

export function createNewStudioProject(input: NewProjectInput): StudioProjectState {
  const preset = STUDIO_PRESETS.find((p) => p.id === input.presetId);
  const stages = preset
    ? preset.moduleIds
        .map((id) => ACTIVITY_LIBRARY.find((m) => m.id === id))
        .filter((m): m is ActivityModule => Boolean(m))
        .map(createStageFromModule)
    : [];

  const title = input.title.trim() || '未命名互动活动';
  const mainAspect: ScreenAspect = input.venue.includes('宴会') ? '32:9' : '16:9';
  const screens = createDefaultScreens(title, 'spark-violet', mainAspect);
  const roster = input.initialRoster ?? createDefaultRosterConfig('empty');

  const now = Date.now();
  return {
    id: `proj-${now.toString(36)}`,
    title,
    status: 'preparing',
    tags: input.tags && input.tags.length > 0 ? Array.from(new Set(input.tags)) : [],
    createdAt: now,
    meetingDate: input.meetingDate?.trim() || '',
    expectedHeadcount: roster.members.length || Math.max(1, input.expectedHeadcount || 100),
    targetDurationMin: 90,
    venue: input.venue || '中型多功能厅',
    projectNote: input.projectNote.trim(),
    scaleLabel: `${input.expectedHeadcount} 人 · ${input.venue}`,
    noRepeat: true,
    globalStyle: createDefaultGlobalStyle('spark-violet'),
    screens,
    globalScreen: screens[0].config,
    stages,
    roster,
    prizePool: createDefaultGlobalPrizePool(),
    liveState: createDefaultProjectLiveState(),
    updatedAt: now,
  };
}

export function duplicateStudioProject(source: StudioProjectState): StudioProjectState {
  const now = Date.now();
  const screens = source.screens.map((sc) => ({
    ...sc,
    config: cloneScreenConfig(sc.config),
  }));
  const stages = source.stages.map((st, idx) => ({
    ...st,
    uid: `st-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    assignedScreenIds: [...st.assignedScreenIds],
    customScreen: st.customScreen ? cloneScreenConfig(st.customScreen) : null,
    rollingConfig: st.rollingConfig
      ? {
          ...st.rollingConfig,
          prizes: st.rollingConfig.prizes.map((p) => ({ ...p })),
          formFields: st.rollingConfig.formFields.map((f) => ({ ...f })),
          participants: st.rollingConfig.participants.map((p) => ({ ...p, values: { ...p.values } })),
        }
      : undefined,
    settings: st.settings
      ? {
          ...st.settings,
          selectedGroups: [...st.settings.selectedGroups],
          prizeBindings: st.settings.prizeBindings.map((b) => ({ ...b })),
          stagePrizes: st.settings.stagePrizes
            ? st.settings.stagePrizes.map((p) => ({ ...p }))
            : undefined,
          rollRounds: st.settings.rollRounds
            ? st.settings.rollRounds.map((r) => ({ ...r }))
            : undefined,
          announcements: [...st.settings.announcements],
          displayFieldKeys: [...st.settings.displayFieldKeys],
          winDisplayFieldKeys: [...st.settings.winDisplayFieldKeys],
        }
      : undefined,
  }));
  const roster: RosterConfig = {
    fields: source.roster.fields.map((f) => ({ ...f })),
    members: source.roster.members.map((m) => ({ ...m, values: { ...m.values } })),
    joinMode: source.roster.joinMode,
    eventJoinCode: source.roster.eventJoinCode,
    allowWeChatScanJoin: source.roster.allowWeChatScanJoin,
    wechatMembers: (source.roster.wechatMembers ?? []).map((w) => ({
      ...w,
      answers: { ...w.answers },
    })),
    scanJoinConfig: source.roster.scanJoinConfig
      ? {
          ...source.roster.scanJoinConfig,
          questions: source.roster.scanJoinConfig.questions.map((q) => ({ ...q })),
        }
      : createDefaultScanJoinConfig(),
    lastImportFileName: source.roster.lastImportFileName,
    lastImportAt: source.roster.lastImportAt,
  };

  return {
    ...source,
    id: `proj-copy-${now.toString(36)}`,
    title: `${source.title}（副本）`,
    status: 'preparing',
    tags: [...(source.tags ?? [])],
    createdAt: now,
    meetingDate: source.meetingDate || '',
    updatedAt: now,
    globalStyle: { ...source.globalStyle },
    screens,
    globalScreen: screens[0]?.config ?? cloneScreenConfig(source.globalScreen),
    stages,
    roster,
    prizePool: (source.prizePool ?? createDefaultGlobalPrizePool()).map((p) => ({ ...p })),
    liveState: createDefaultProjectLiveState(),
  };
}

const PLAN_HANDOFF_KEY = 'sparklive_studio_handoff_plan_v1';
const PROJECTS_LIST_KEY = 'sparklive_studio_projects_v2';
const ACTIVE_PROJECT_ID_KEY = 'sparklive_studio_active_id_v2';

function formatOffsetDate(baseMs: number, offsetDays: number): string {
  const d = new Date(baseMs + offsetDays * 1000 * 60 * 60 * 24);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function createDefaultSampleProjects(): StudioProjectState[] {
  const now = Date.now();
  const primary = projectFromEventPlan(DEFAULT_EVENT_PLAN);
  primary.status = 'live';
  primary.tags = ['年会', '重点'];
  primary.createdAt = now - 1000 * 60 * 60 * 24 * 2;
  primary.meetingDate = formatOffsetDate(now, 0);
  primary.updatedAt = now - 1000 * 60 * 18;

  const upcoming = createNewStudioProject({
    title: '2027 客户答谢晚宴专场',
    tags: ['客户答谢', '晚宴'],
    meetingDate: formatOffsetDate(now, 14),
    expectedHeadcount: 12,
    targetDurationMin: 90,
    venue: '大型宴会厅',
    projectNote: '贵宾签到 + 滚动大奖 + 荣耀榜副屏同步',
    presetId: 'brand-summit',
    initialRoster: createDefaultRosterConfig('gala'),
  });
  upcoming.id = 'proj-sample-summit';
  upcoming.status = 'preparing';
  upcoming.globalStyle.themeId = 'ember-gold';
  upcoming.screens = createDefaultScreens(upcoming.title, 'ember-gold', '32:9');
  upcoming.globalScreen = upcoming.screens[0].config;
  upcoming.createdAt = now - 1000 * 60 * 60 * 24;
  upcoming.updatedAt = now - 1000 * 60 * 60 * 4;

  const secondary = createNewStudioProject({
    title: '研发中心春季团建专场',
    tags: ['团建', '研发部'],
    meetingDate: formatOffsetDate(now, -12),
    expectedHeadcount: 6,
    targetDurationMin: 60,
    venue: '小型包间 / 会议室',
    projectNote: '轻松破冰、全员互动（已完成归档）',
    presetId: 'team-building',
    initialRoster: createDefaultRosterConfig('team'),
  });
  secondary.id = 'proj-sample-team';
  secondary.status = 'ended';
  secondary.globalStyle.themeId = 'midnight-royal';
  secondary.globalStyle.danmakuMode = 'off';
  secondary.screens = createDefaultScreens(secondary.title, 'midnight-royal', '16:9');
  secondary.globalScreen = secondary.screens[0].config;
  secondary.createdAt = now - 1000 * 60 * 60 * 24 * 14;
  secondary.updatedAt = now - 1000 * 60 * 60 * 24 * 12;

  return [primary, upcoming, secondary];
}

function hydrateProject(raw: Partial<StudioProjectState>): StudioProjectState {
  const title =
    (raw.title || '2027 年度星燃盛典')
      .replace(/\s*·\s*[\d\s–-]+人(?:以内|以上)?$/u, '')
      .trim() || '2027 年度星燃盛典';

  const globalStyle: GlobalStyleSpec = {
    ...createDefaultGlobalStyle(raw.globalScreen?.themeId ?? 'spark-violet'),
    ...(raw.globalStyle ?? {}),
  };

  const screens: ScreenDisplayUnit[] =
    Array.isArray(raw.screens) && raw.screens.length > 0
      ? raw.screens
      : createDefaultScreens(title, globalStyle.themeId, '16:9');

  const rawStages = Array.isArray(raw.stages) ? raw.stages : [];
  const stages: StudioStage[] = rawStages.map((s) => {
    const matchedMod = ACTIVITY_LIBRARY.find((m) => m.id === s.moduleId);
    const runMode: StageRunMode =
      s.runMode ?? matchedMod?.runMode ?? (s.moduleId === 'danmaku-warm' ? 'continuous' : 'sequential');
    const assignedScreenIds =
      Array.isArray(s.assignedScreenIds) && s.assignedScreenIds.length > 0
        ? runMode === 'sequential'
          ? [s.assignedScreenIds[0]]
          : s.assignedScreenIds
        : runMode === 'sequential'
          ? [screens[0].id]
          : screens.slice(1).map((sc) => sc.id);

    return {
      ...s,
      runMode,
      assignedScreenIds,
      remark: s.remark ?? '',
      rollingConfig:
        s.rollingConfig ??
        (isRollingLotteryStage(s) ? createDefaultRollingLotteryConfig() : undefined),
    };
  });

  // Only seed continuous activities when migrating legacy v1 projects (which lacked raw.screens)
  if (!Array.isArray(raw.screens) && !stages.some((s) => s.runMode === 'continuous')) {
    stages.push(createStageFromModule(ACTIVITY_LIBRARY.find((m) => m.id === 'danmaku-warm')!));
    stages.push(createStageFromModule(ACTIVITY_LIBRARY.find((m) => m.id === 'honor-board')!));
  }

  const baseRoster: RosterConfig =
    raw.roster && Array.isArray(raw.roster.fields) && Array.isArray(raw.roster.members)
      ? raw.roster
      : createDefaultRosterConfig(raw.id === 'proj-sample-team' ? 'team' : 'gala');

  const roster: RosterConfig = {
    ...baseRoster,
    scanJoinConfig: baseRoster.scanJoinConfig
      ? {
          ...createDefaultScanJoinConfig(),
          ...baseRoster.scanJoinConfig,
          questions: Array.isArray(baseRoster.scanJoinConfig.questions)
            ? baseRoster.scanJoinConfig.questions
            : [],
        }
      : createDefaultScanJoinConfig(),
    wechatMembers: Array.isArray(baseRoster.wechatMembers)
      ? baseRoster.wechatMembers
      : createDefaultWeChatMembers(),
  };

  const prizePool: GlobalPrizeItem[] =
    Array.isArray(raw.prizePool) && raw.prizePool.length > 0
      ? raw.prizePool.map((p) => ({
          ...p,
          totalStock: Math.max(0, Number(p.totalStock) || 0),
          consumedStock: Math.max(0, Number(p.consumedStock) || 0),
          enabled: p.enabled !== false,
        }))
      : createDefaultGlobalPrizePool();

  const stagesWithSettings: StudioStage[] = stages.map((st) => ({
    ...st,
    settings: st.settings
      ? {
          ...createDefaultStageSettings(st, prizePool, roster.fields),
          ...st.settings,
          prizeBindings: Array.isArray(st.settings.prizeBindings)
            ? st.settings.prizeBindings.filter((b) => prizePool.some((p) => p.id === b.prizeId))
            : [],
          announcements: Array.isArray(st.settings.announcements) ? st.settings.announcements : [],
        }
      : createDefaultStageSettings(st, prizePool, roster.fields),
  }));

  const status: ProjectStatus =
    raw.status === 'preparing' || raw.status === 'live' || raw.status === 'ended'
      ? raw.status
      : raw.id === 'proj-sample-team'
        ? 'ended'
        : 'preparing';

  const defaultTags =
    raw.id === 'proj-sample-team'
      ? ['团建', '研发部']
      : raw.id === 'proj-sample-summit'
        ? ['客户答谢', '晚宴']
        : ['年会'];

  const liveState: ProjectLiveRuntimeState = raw.liveState
    ? {
        activeSeqIdx:
          typeof raw.liveState.activeSeqIdx === 'number' ? raw.liveState.activeSeqIdx : 0,
        completedUids: Array.isArray(raw.liveState.completedUids)
          ? raw.liveState.completedUids
          : [],
        selectedRoundByStage: raw.liveState.selectedRoundByStage ?? {},
        rollingWinnersByStage: raw.liveState.rollingWinnersByStage ?? {},
        guessStateByStage: raw.liveState.guessStateByStage ?? {},
        broadcastHistory:
          Array.isArray(raw.liveState.broadcastHistory) && raw.liveState.broadcastHistory.length > 0
            ? raw.liveState.broadcastHistory
            : ['欢迎莅临本次盛典，请微信扫码完成入场签到。'],
      }
    : createDefaultProjectLiveState();

  const now = Date.now();
  return {
    id: raw.id || `proj-${now.toString(36)}`,
    title,
    status,
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string' && t.trim()) : defaultTags,
    createdAt: raw.createdAt ?? raw.updatedAt ?? now,
    meetingDate: typeof raw.meetingDate === 'string' ? raw.meetingDate : '',
    expectedHeadcount: raw.expectedHeadcount ?? roster.members.length,
    targetDurationMin: raw.targetDurationMin ?? 90,
    venue: raw.venue ?? '中型多功能厅',
    projectNote: raw.projectNote ?? '',
    scaleLabel: raw.scaleLabel ?? '',
    noRepeat: raw.noRepeat ?? true,
    globalStyle,
    screens,
    globalScreen: raw.globalScreen ?? screens[0].config,
    stages: stagesWithSettings,
    roster,
    prizePool,
    liveState,
    updatedAt: raw.updatedAt ?? now,
  };
}

export function loadStudioWorkspace(): {
  projects: StudioProjectState[];
  activeId: string;
} {
  let projects: StudioProjectState[] = [];
  let activeId = '';

  try {
    const rawList = window.localStorage.getItem(PROJECTS_LIST_KEY);
    if (rawList) {
      const parsed = JSON.parse(rawList) as Partial<StudioProjectState>[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        projects = parsed.map(hydrateProject);
      }
    }
    activeId = window.localStorage.getItem(ACTIVE_PROJECT_ID_KEY) || '';
  } catch {
    // ignore parse error
  }

  if (projects.length === 0) {
    projects = createDefaultSampleProjects();
    activeId = projects[0].id;
  }

  // Handle fresh handoff from website AI planner / hero
  try {
    const handoffRaw = window.localStorage.getItem(PLAN_HANDOFF_KEY);
    if (handoffRaw) {
      window.localStorage.removeItem(PLAN_HANDOFF_KEY);
      const parsedPlan = JSON.parse(handoffRaw) as GeneratedEventPlan;
      if (parsedPlan && Array.isArray(parsedPlan.stages)) {
        const handoffProj = projectFromEventPlan(parsedPlan);
        const existsIdx = projects.findIndex((p) => p.title === handoffProj.title);
        if (existsIdx >= 0) {
          projects[existsIdx] = { ...handoffProj, id: projects[existsIdx].id };
          activeId = projects[existsIdx].id;
        } else {
          projects = [handoffProj, ...projects];
          activeId = handoffProj.id;
        }
      }
    }
  } catch {
    // ignore handoff error
  }

  if (!projects.some((p) => p.id === activeId)) {
    activeId = projects[0].id;
  }

  saveStudioWorkspace(projects, activeId);
  return { projects, activeId };
}

export const STORAGE_QUOTA_EVENT = 'sparklive:storage-quota-error';

export function saveStudioWorkspace(projects: StudioProjectState[], activeId: string): boolean {
  try {
    window.localStorage.setItem(PROJECTS_LIST_KEY, JSON.stringify(projects));
    window.localStorage.setItem(ACTIVE_PROJECT_ID_KEY, activeId);
    return true;
  } catch (err) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(STORAGE_QUOTA_EVENT, {
          detail: { message: err instanceof Error ? err.message : 'Storage quota exceeded' },
        })
      );
    }
    return false;
  }
}

export function openOrchestratorInNewTab(plan?: GeneratedEventPlan): void {
  if (plan) {
    try {
      window.localStorage.setItem(PLAN_HANDOFF_KEY, JSON.stringify(plan));
    } catch {
      // ignore
    }
  }

  const url = new URL(window.location.href);
  url.searchParams.set('mode', 'studio');
  url.hash = '';
  window.open(url.toString(), '_blank');
}
