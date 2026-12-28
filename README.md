# 星燃现场 SparkLive（`Zihan_SparkLive_1228`）

面向企业年会、峰会盛典、客户答谢与团建场景的活动互动编排与现场多屏控场前端平台。

## 技术栈
- **框架与语言**：React 19 + TypeScript 5.8 + Vite 6
- **样式与图标**：Tailwind CSS v4 + `lucide-react`
- **Excel 名单处理**：`xlsx`（SheetJS）
- **本地存储与多屏同步**：`localStorage` + `BroadcastChannel`（纯前端单页架构，可直接对接后端 API 扩展）

## 环境要求与本地启动
- **Node.js**：建议 `v20+`（本机验证版本 `v24`）

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器（默认 http://127.0.0.1:5173）
npm run dev

# 3. 生产构建与类型检查
npm run build
```

> **Windows PowerShell 提示**：若系统策略限制 `.ps1` 脚本执行，请改用 `npm.cmd install` 与 `npm.cmd run dev`。

## 核心页面入口
启动 `npm run dev` 后可直接访问：
- **产品官网首页**：`http://127.0.0.1:5173/`
- **活动编排器（Studio）**：`http://127.0.0.1:5173/?mode=studio`
  - 包含：所有活动管理、人员管理（Excel 模板下载/上传 + 微信扫码/活动码设置）、活动编排（顺序/持续活动 + 通用抽奖轮次与玩法设置）、大屏设置（主屏 + 最多 3 副屏 + 自定义界面 + 视觉预设/亮度/阴影/弹幕）、发布活动与活动控制台。
- **独立纯净多屏投屏端**：在「活动控制台」点击「打开主屏投屏」或右侧「弹出投屏」，将自动打开 `/?display=<projectId>&screen=<screenId>`，支持拖至扩展 HDMI / LED 大屏全屏播放，并按基准逻辑分辨率等比缩放。
- **参与者扫码加入页**：`/?join=<projectId>`（同浏览器下实时同步名单）。

## 目录结构概览
```text
src/
├── App.tsx                             # 顶层入口与查询参数路由（官网 / 编排器 / 投屏端 / 扫码页）
├── types/studio.ts                     # 领域数据模型、默认模板、全局防重池与持久化逻辑
├── games/                              # 玩法插件化目录（新增互动游戏请在此扩展）
│   ├── registry.ts                     # 玩法注册与通用显示/轮次解析
│   ├── rollLotteryPlugin.tsx           # 滚动暂停抽奖（大屏舞台 + 控场条）
│   └── numberGuessPlugin.tsx           # 数字竞猜抽奖（对称 13 柱差距图 + 倒计时 + 控场条）
├── utils/
│   ├── fairRandom.ts                   # Web Crypto CSPRNG + Fisher–Yates 无偏公平洗牌
│   ├── screenSync.ts                   # BroadcastChannel 跨窗口多屏同步
│   └── rosterExcel.ts                  # Excel 模板生成、动态列解析与脱敏格式化
└── components/studio/                  # 活动编排器核心工作区与画布渲染组件
```
