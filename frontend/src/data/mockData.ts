export interface Employee {
  id: string;
  name: string;
  dept: string;
  empNo: string;
  hue: string;
}

export interface StageTemplate {
  id: string;
  name: string;
  category: string;
  aspect: '16:9' | '32:9';
  tagline: string;
  bgClass: string;
  accentHex: string;
  accentBg: string;
  badgeText: string;
  prizeTitle: string;
  prizeSub: string;
}

export const MOCK_EMPLOYEES: Employee[] = [
  { id: 'u01', name: '林知夏', dept: '产品设计部', empNo: 'XR-0102', hue: 'from-amber-400 to-orange-500' },
  { id: 'u02', name: '陈思远', dept: '核心研发中心', empNo: 'XR-0118', hue: 'from-indigo-400 to-violet-500' },
  { id: 'u03', name: '周婉清', dept: '品牌市场部', empNo: 'XR-0135', hue: 'from-rose-400 to-pink-500' },
  { id: 'u04', name: '陆明哲', dept: '算法架构组', empNo: 'XR-0149', hue: 'from-sky-400 to-blue-600' },
  { id: 'u05', name: '沈佳宁', dept: '大客户成功部', empNo: 'XR-0162', hue: 'from-emerald-400 to-teal-500' },
  { id: 'u06', name: '顾承宇', dept: '云原生基础部', empNo: 'XR-0174', hue: 'from-amber-300 to-yellow-500' },
  { id: 'u07', name: '许诺言', dept: '战略运营部', empNo: 'XR-0188', hue: 'from-fuchsia-400 to-purple-500' },
  { id: 'u08', name: '唐景行', dept: '解决方案部', empNo: 'XR-0205', hue: 'from-cyan-400 to-sky-500' },
  { id: 'u09', name: '苏晚晴', dept: '财务与法务部', empNo: 'XR-0219', hue: 'from-orange-400 to-red-500' },
  { id: 'u10', name: '江牧之', dept: '前端工程组', empNo: 'XR-0231', hue: 'from-violet-400 to-indigo-600' },
  { id: 'u11', name: '何星辰', dept: 'AI 实验室', empNo: 'XR-0244', hue: 'from-amber-400 to-rose-500' },
  { id: 'u12', name: '宋清和', dept: '组织发展部', empNo: 'XR-0258', hue: 'from-teal-400 to-emerald-600' },
  { id: 'u13', name: '秦朗月', dept: '数据智能部', empNo: 'XR-0270', hue: 'from-blue-400 to-indigo-500' },
  { id: 'u14', name: '白子墨', dept: '硬件生态部', empNo: 'XR-0286', hue: 'from-slate-300 to-slate-500' },
  { id: 'u15', name: '叶舒窈', dept: '视觉体验部', empNo: 'XR-0299', hue: 'from-pink-400 to-rose-500' },
  { id: 'u16', name: '程远航', dept: '安全合规组', empNo: 'XR-0312', hue: 'from-cyan-300 to-blue-500' },
  { id: 'u17', name: '温如初', dept: '企业行政部', empNo: 'XR-0327', hue: 'from-amber-300 to-orange-400' },
  { id: 'u18', name: '韩致远', dept: '海外增长部', empNo: 'XR-0341', hue: 'from-indigo-300 to-purple-500' },
  { id: 'u19', name: '谢云深', dept: '供应链中心', empNo: 'XR-0356', hue: 'from-emerald-300 to-cyan-500' },
  { id: 'u20', name: '孟繁星', dept: '商业化中台', empNo: 'XR-0369', hue: 'from-yellow-400 to-amber-600' },
  { id: 'u21', name: '梁安然', dept: '品质保障部', empNo: 'XR-0382', hue: 'from-rose-300 to-orange-400' },
  { id: 'u22', name: '杜若溪', dept: '内容创意组', empNo: 'XR-0395', hue: 'from-purple-400 to-fuchsia-500' },
  { id: 'u23', name: '傅斯年', dept: '渠道合作部', empNo: 'XR-0408', hue: 'from-sky-300 to-indigo-500' },
  { id: 'u24', name: '夏知微', dept: '用户研究部', empNo: 'XR-0421', hue: 'from-amber-400 to-yellow-500' },
];

export const DANMAKU_POOL = [
  { text: '恭贺新岁，共赴新程', color: '#FDE68A' },
  { text: '祝贺年度优秀团队与获奖同事', color: '#F3E8FF' },
  { text: '华东及华南分会场实时联动中', color: '#FDBA74' },
  { text: '500+ 并发弹幕稳定呈现', color: '#F9A8D4' },
  { text: '预祝本次年度盛典圆满成功', color: '#FDE68A' },
  { text: '期待下一轮数字竞猜揭晓', color: '#E9D5FF' },
];

export const STAGE_TEMPLATES: StageTemplate[] = [
  {
    id: 'obsidian-gold',
    name: '星耀黑金 · 年度盛典',
    category: '企业年会',
    aspect: '16:9',
    tagline: '深邃曜石黑与流动琥珀金，专为中大型企业年会主屏打造',
    bgClass: 'from-[#090D1A] via-[#131829] to-[#1D150A]',
    accentHex: '#F59E0B',
    accentBg: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    badgeText: '年度爆款',
    prizeTitle: '特等奖 · MacBook Pro 16" M4',
    prizeSub: '本轮抽取 3 名 · 禁止重复中奖已开启',
  },
  {
    id: 'aurora-keynote',
    name: '深空极光 · 科技发布会',
    category: '科技发布会',
    aspect: '16:9',
    tagline: '冷冽极光蓝紫微光，贴合互联网、AI 与硬科技峰会调性',
    bgClass: 'from-[#050918] via-[#0E1736] to-[#191038]',
    accentHex: '#818CF8',
    accentBg: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
    badgeText: '科技首选',
    prizeTitle: '先锋互动奖 · Apple Vision Pro',
    prizeSub: '数字竞猜热力图模式 · 实时揭晓',
  },
  {
    id: 'crimson-neo',
    name: '绯红新潮 · 品牌狂欢夜',
    category: '企业年会',
    aspect: '16:9',
    tagline: '高级暗酒红 + 鎏金几何光束，喜庆大气彻底告别土味大字报',
    bgClass: 'from-[#18070B] via-[#2B0C14] to-[#140A0E]',
    accentHex: '#FB7185',
    accentBg: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    badgeText: '高阶新国潮',
    prizeTitle: '一等奖 · 华为 Mate XT 非凡大师',
    prizeSub: '分批次滚动抽取 · 库存自动核销',
  },
  {
    id: 'glacier-exec',
    name: '冰川极简 · 客户答谢会',
    category: '客户答谢会',
    aspect: '16:9',
    tagline: '低饱和钛灰与冰蓝镜面质感，适合高端峰会、VIP 客户晚宴',
    bgClass: 'from-[#081018] via-[#0F1E2E] to-[#0A141E]',
    accentHex: '#38BDF8',
    accentBg: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
    badgeText: 'VIP 晚宴',
    prizeTitle: '尊享礼遇 · 戴森全套居家礼盒',
    prizeSub: '纯白标无广告 · 专属品牌 VI 定制',
  },
  {
    id: 'ultrawide-led',
    name: '星河巨幕 · 32:9 超宽 LED',
    category: '超宽 LED 屏',
    aspect: '32:9',
    tagline: '原生 3840×1080 超宽屏布局，左右分栏展示弹幕与实时中奖榜',
    bgClass: 'from-[#070B16] via-[#131B30] to-[#1A1328]',
    accentHex: '#FBBF24',
    accentBg: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
    badgeText: '宴会厅专用',
    prizeTitle: '压轴巨奖 · 10,000 元旅行基金',
    prizeSub: '32:9 原生点对点适配 · 不拉伸不变形',
  },
  {
    id: 'emerald-summit',
    name: '翡翠流光 · 订货峰会版',
    category: '客户答谢会',
    aspect: '16:9',
    tagline: '沉稳祖母绿与香槟金碰撞，专为渠道大会、经销商订货会设计',
    bgClass: 'from-[#051411] via-[#0B241E] to-[#091512]',
    accentHex: '#34D399',
    accentBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    badgeText: '营销拉新',
    prizeTitle: '签约锦鲤奖 · iPhone 17 Pro',
    prizeSub: '签到自动入池 · 虚拟券码秒发',
  },
];

export const PRICING_PLANS = [
  {
    id: 'single',
    name: '专业单场版',
    subtitle: '适合 100–500 人企业年会 / 答谢会',
    price: '699',
    unit: '元 / 场起',
    highlight: false,
    badge: '高性价比',
    features: [
      '支持最高 500 人同时在线流畅互动',
      '三栏式大屏可视化编辑器全功能开放',
      '滚动暂停抽奖 + 数字竞猜热力图 + 全套基础玩法',
      '500+ 高并发弹幕（敏感词自动拦截 + 审核撤回）',
      '纯白标无平台广告水印，自由上传企业 VI',
      '三级数据存档与 Excel 完整明细导出',
    ],
    cta: '免费试搭专属大屏',
  },
  {
    id: 'escort',
    name: '500+ 人护航陪跑版',
    subtitle: '适合中大型企业关键活动，行政零风险免背锅',
    price: '2,499',
    unit: '元 / 场起',
    highlight: true,
    badge: '企业首选 · 稳如磐石',
    features: [
      '包含「专业单场版」全部权益，支持 1,000–2,000 并发',
      '专属独立高配服务器通道与会前真实压测报告',
      '1v1 资深顾问协助搭建 4K / 32:9 超宽 LED 视觉版式',
      '会前全流程模拟彩排陪跑 + 现场实时技术值守监控',
      '虚拟券码自动发放 + 实物地址收集与物流单号导入',
      '单人不在场作废补抽 + 全操作不可篡改审计日志',
    ],
    cta: '预约 1v1 免费模拟彩排',
  },
  {
    id: 'agency',
    name: '公关 / 会务白标年卡',
    subtitle: '适合活动策划公司、舞美 LED 租赁商全年高频接单',
    price: '5,980',
    unit: '元 / 年',
    highlight: false,
    badge: '全年无限场次',
    features: [
      '全年不限场次创建活动，单场均摊成本低至百元',
      '100% 深度白标（自定义浏览器标题、零星燃露出）',
      '团队专属模板资产库，一键复制历史高端项目交付甲方',
      '独立多子账号权限，支持甲方扫码预览方案审批',
      '赠送 10+ 套商业级高定大屏皮肤持续上新',
      '专属渠道技术群 7×16 小时快速响应',
    ],
    cta: '申请渠道合作与试用',
  },
];
