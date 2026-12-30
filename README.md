# 星燃现场 SparkLive

React 19、Vite 6、Tailwind v4 提供活动编排器、参与页和投屏页。FastAPI 管理工作区、名单、加入校验、抽奖和编排。SQLite 是项目主库，浏览器只用 `PLAN_HANDOFF_KEY` 将方案传给新标签页。旧浏览器中的活动不会自动导入数据库。

## 本地运行

使用 Python 3.9 和 Node.js 20+，建议 Node 22 LTS。Node 16 不满足当前 Vite 和 Tailwind 工具链要求。已有 `backend/.venv` 时可跳过 Python 环境创建和安装。

```bash
python3.9 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
(cd frontend && npm ci)
./start.sh
```

| 命令 | 用途 |
| --- | --- |
| `./start.sh` 或 `./start.sh all` | 同时启动两端，Ctrl+C 结束 |
| `./start.sh backend` | 启动 Uvicorn，默认 http://127.0.0.1:8000 |
| `./start.sh frontend` | 启动 Vite，默认 http://127.0.0.1:5173 |
| `backend/.venv/bin/python -m pytest backend/tests -v` | 使用临时 SQLite 数据库测试 API |
| `(cd frontend && npm run build)` | 类型检查并构建到 `frontend/dist` |

开发时从 [Studio](http://127.0.0.1:5173/?mode=studio) 进入工作区。Vite 将 `/api` 代理至 `http://127.0.0.1:8000`。接口文档位于 [Swagger UI](http://127.0.0.1:8000/docs)。构建后重新启动后端，即可从 8000 端口访问 SPA，缺少构建产物时只提供 API。

跨设备演示时可在可信局域网运行 `FRONTEND_HOST=0.0.0.0 ./start.sh`，主持人须用电脑的局域网地址打开 Studio。发布页二维码使用当前页面的来源生成 `/?join=<项目ID>`，手机访问 127.0.0.1 会指向手机自身。投屏地址为 `/?display=<项目ID>&screen=<屏幕ID>`。

**部署边界**　管理接口没有账户鉴权。加入页只获取表单摘要，但完整项目和工作区接口包含名单及认证配置。接入不可信网络前，需要在网关或服务端实施管理接口鉴权和访问隔离。CORS 只控制浏览器跨域读取。当前实时 Hub 在进程内运行，应使用单个 Uvicorn worker，反向代理须关闭 SSE 缓冲。

## 疯狂摇一摇赛马

在「活动编排」添加「疯狂摇一摇赛马」，通过「玩法和奖品设计」设置比赛秒数和名额。选中该主屏环节并打开独立投屏，观众扫码签到后可摇手机或连点加速。体感需要浏览器提供运动传感器权限，建议通过 HTTPS 打开。控台预览静音，投屏和手机音效默认关闭。

- 起跑前倒数 3 秒。比赛时长读取 `settings.countdownSec`，获奖人数读取 `quota`。进度条满格后仍可累积分数，直至倒计时结束或主持人提前结算。
- 手机每 280 毫秒合并操作。服务端首包最多计 12 次，后续按经过时间限速，每秒最多 24 次。按得分降序、达到成绩的时间升序排名。全局禁重只影响获奖资格。开启禁重且无人符合条件时，赛马和竞猜均返回空获奖名单。
- `RACE_TICK` 只更新实时榜，常规推送间隔至少 150 毫秒，首包与领跑者变化立即推送。`RACE_STATE` 随控台操作或到时结算发送，伴随 `PROJECT_UPDATED`。竞赛事件只进入 `public` 和 `all`。
- 重新开始或重置会清除该环节上一轮成绩和获奖名单。需要保留多轮记录时，请在编排中添加多个赛马环节。

## 环境变量

后端通过进程环境变量读取配置。前端变量在 Vite 启动或构建时生效。

| 名称 | 默认值 | 说明 |
| --- | --- | --- |
| `DB_PATH` | `backend/sparklive.db` | SQLite 文件，建议使用绝对路径 |
| `HOST`、`PORT` | `127.0.0.1`、`8000` | 后端监听地址与端口 |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | 逗号分隔的前端来源 |
| `STATIC_DIR` | `frontend/dist` | 包含 index.html 的目录 |
| `PLANNER_ENGINE` | `structured` | 内置规则引擎，预留外部模型接入点，其他值返回 503 |
| `FRONTEND_HOST` | `127.0.0.1` | start.sh 的前端监听地址 |
| `VITE_API_BASE_URL` | 空 | 后端来源，不含 `/api`。修改后端端口时可设置此项并配置 CORS |

## 接口

以下路径统一加 `/api` 前缀。错误信息在 `detail` 中。表格上传使用 multipart 字段 `file`。

| 方法 | 路径 | 行为 |
| --- | --- | --- |
| GET | `/health` | 服务健康检查 |
| GET、PUT | `/workspace` | 读取或事务替换 `{projects, activeId}`，未提交的项目会被删除 |
| POST | `/workspace/active` | 发送 `{activeId}` 切换活动 |
| POST | `/projects` | 创建完整 Studio 项目 |
| GET、PUT、DELETE | `/projects/{id}` | 读取、更新、删除活动。GET 加 `?view=join` 返回加入页摘要 |
| POST | `/projects/{id}/join` | 根据已保存的加入方式核验名单、活动码、昵称、密码或字段 |
| POST | `/projects/{id}/stages/{uid}/rounds/{rid}/draw` | 接收 `targetCount` 和可选 `candidateIds` 或 `eligiblePool` |
| GET | `/projects/{id}/race/active?sender_id=…` | 获取当前赛马、前八、个人排名和领先差值 |
| GET | `/projects/{id}/race/{uid}?sender_id=…` | 获取指定赛马环节快照，含服务器时间 |
| POST | `/projects/{id}/race/{uid}/{action}` | 控台使用 `start`、`finish`、`reset`，返回工作区版本头、`raceState` 和快照 |
| POST | `/projects/{id}/race/{uid}/shake` | 签到身份和 1 至 20 次增量，可携带 `goAt`、`expectedScore` 防止串轮与重试重复计分 |
| GET | `/projects/{id}/guess/active?sender_id=…` | 获取观众竞猜状态和本人的已提交数字 |
| GET | `/projects/{id}/guess/{uid}?view=stage` | 查询指定环节的 13 槽分布及最近 20 条动态。`view=public` 仅返回最近 15 条动态，不含分布 |
| POST | `/projects/{id}/guess/{uid}/submit` | 提交数字，正文包含 `senderId`、`senderName`、`avatarText`、`avatarColor`、`value` |
| POST | `/projects/{id}/guess/{uid}/{action}` | 控台使用 `start`、`close`、`reveal`、`reset`，响应包含版本头和 `updatedAt`、`guessState`、`snapshot` |
| GET | `/projects/{id}/draw-logs` | 按时间倒序返回审计记录 |
| GET | `/roster/template` | 下载含示例和填写说明的 Excel 模板 |
| POST | `/roster/parse` | 解析 XLSX 或 CSV，返回 `{roster, stats}`，供弹窗和编辑器预览 |
| POST | `/projects/{id}/roster/import` | 解析并保存人员，保留扫码成员和加入配置 |
| GET | `/projects/{id}/roster/export` | 导出 Excel 名单，有扫码成员时另附可见工作表 |
| POST | `/ai-planner/generate` | 从 `StructuredAiInput` 生成 `GeneratedEventPlan` |
| GET | `/realtime/stream?project_id=…` | SSE 订阅，省略项目 ID 订阅全部活动 |
| POST | `/realtime/rolling-frame` | 发送项目、环节、轮次、滚动状态和帧序号 |
| GET | `/realtime/snapshot?project_id=…` | 获取项目及本进程最近的滚屏帧 |

## 数字竞猜现场流程

1. 在编排器启用数字竞猜并确定目标、收卷时间、每人次数和中奖人数。主屏画布需要显示玩法舞台和扫码组件。开始时服务端冻结本轮目标，后续配置修改在下一轮生效。
2. 在控制台选中该环节并打开主屏投屏。预览静音，独立大屏默认关闭音效。现场操作员可以点击右下角的现场音效按钮开启。
3. 观众扫码签到后进入竞猜。可在已启用的互动面板间切换，弹幕草稿和已选颜色保留。手机音效默认关闭。
4. 主持人点击「开始活动」。倒计时结束时控台自动停止收卷，也可手动停止。点击「开奖公布」后，按差值、提交时间和写入顺序排名，每人只取最佳一次。重置或再次开始会清空该环节的上轮记录。

竞猜公开接口和 SSE 在揭晓前隐藏目标和他人提交值。与现有弹幕接口一样，服务按客户端传入的签到 ID 识别参与者，未签发身份凭证。请仅用于可信环境，管理接口还会返回完整配置。

## 数据和同步约定

- 首次初始化空库时从 `backend/app/services/samples.json` 写入三个示例。主动清空后重启不会重新生成。项目 JSON 保留前端扩展字段。SQLite 使用 WAL，加入、抽奖和批量保存都在写事务中执行。
- Studio 完成首次读取后才允许保存，编辑停止 180 毫秒后提交。GET 和 PUT 返回 `X-Workspace-Revision`，Studio 回传该版本并附带 `X-Source-Id`。遇到 409 会重新拉取，合并本地修改再保存。同一数组的并发修改按整个数组处理。直接调用 PUT 时省略版本头表示无条件替换。
- 竞猜提交单独存入 `guess_submissions`，不修改工作区版本。`GUESS_SUBMISSION` 只推送脱敏动态及统计。`GUESS_STATE` 伴随轮次变更发送，控台根据已提交的版本号更新本地状态。两种事件均只发给 `public` 和 `all` 频道。
- SSE 还使用 JSON 消息 `PROJECT_UPDATED` 和 `ROLLING_FRAME`，每 15 秒空闲发送心跳。重连时重新读取服务端状态。滚屏帧只用于动画，开奖结果以服务端事务为准。
- 抽奖从服务端名单取人，客户端只能缩小 ID 范围。按环节策略排除历史中奖者、已揭晓的竞猜赢家和已结算的赛马赢家，人数受候选池和轮次配置双重限制。沿用 Studio 的同轮重抽语义，重抽替换该轮结果，每次都保留独立审计。候选池耗尽返回 400。使用 `secrets.randbelow` 执行 Fisher–Yates 洗牌，审计与中奖名单同时提交。
