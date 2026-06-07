# Study Timer App

一个自用的免费定长学习单元计时与数据分析工具。

因为市面上的番茄钟 App 大多收费，所以自己动手做了一个。不像传统番茄钟只是倒计时——它围绕**定长学习单元**设计了完整的状态机：开始、暂停、继续、完成、中断，并基于这些事件生成学习执行质量分析。

> 从"我学了多久" → 升级到 → "我是否完成目标、在哪些模块容易中断、暂停是否频繁、学习节奏是否稳定"

---

## 截图

| 计时页（暗色） | 统计页（暗色） |
|:---:|:---:|
| 设置学习单元 + 环形计时器 + 粒子星空背景 | 趋势图表 + 模块分布 + 暂停/中断分析 |

---

## 核心功能

### 计时模块

| 功能 | 说明 |
|---|---|
| 定长学习单元 | 设置模块 + 目标时长（1-1440 分钟），开始一个学习单元 |
| 暂停 / 继续 | 暂停不计入有效专注时长，回来后从当前进度继续 |
| 完成 | 有效专注时长达到目标后完成本轮学习 |
| 中断 | 主动终止，系统保存中断前已计时时长和完成率，计入数据分析 |
| 环形进度条 | SVG 环形计时器，状态色区分：运行 / 暂停 / 完成 / 中断 |
| 快捷时长 | 一键设定 25 / 45 / 60 / 90 / 120 分钟 |
| 新增模块 | 运行时直接创建新学习模块，无需预先配置 |

### 数据分析模块

| 功能 | 说明 |
|---|---|
| 摘要卡片 | 今日/本周/本月专注、完成单元数、连续学习天数、单元完成率 |
| 趋势图表 | 近 7 天每日趋势 + 本月每日趋势（目标 vs 实际专注） |
| 模块分布 | Doughnut 环形图 + 右侧模块排行列表 |
| 暂停分析 | 暂停总次数、平均暂停时长 |
| 中断分析 | 中断总次数、平均中断前时长、平均中断完成率 |
| 最近记录 | 最近 10 次学习记录表格（桌面）/ 卡片列表（移动端） |
| 时间筛选 | 今日 / 本周 / 本月 / 全部，一键切换图表范围 |
| 三态处理 | 加载态（骨架屏）/ 空数据态 / 错误态 + 重新加载 |

### 特效与主题

| 功能 | 说明 |
|---|---|
| 粒子星空背景 | 暗色主题下 canvas 自绘粒子漂浮 + 近距连线，桌面 60 个 / 手机 18 个 |
| 渐变光斑 | 3 个 radial-gradient 光斑缓慢漂移 |
| 玻璃拟态 | 所有卡片 `backdrop-filter: blur()` 半透明毛玻璃 |
| 霓虹辉光 | 按钮 hover 发光、计时环呼吸光效、完成横幅入场动画 |
| 完成庆祝 | 学习单元完成后触发 2 秒 canvas confetti 彩色纸屑 |
| 亮色 / 暗色 | 全局主题切换，图表和特效全面跟随 |
| 低动效模式 | 支持 `prefers-reduced-motion` + 手动 `full / light / off` 三档 |

---

## 技术栈

| 层 | 技术 |
|---|---|
| 后端框架 | FastAPI (Python) |
| ORM | SQLAlchemy 2.0 |
| 数据库 | SQLite (文件型，零配置) |
| 验证 | Pydantic v2 |
| 前端 | 原生 HTML + CSS + JavaScript (无框架) |
| 图表 | Chart.js 4.4 |
| 特效 | 纯 canvas 自绘（粒子 + confetti），零外部依赖 |
| 运行 | Uvicorn |

### 文件结构

```
study_timer_app/
├── backend/
│   ├── app/
│   │   ├── main.py              # 应用入口，路由注册，静态文件服务
│   │   ├── core/                # 配置
│   │   ├── database/            # 数据库连接 + 初始化
│   │   │   ├── connection.py    # SQLAlchemy engine + session
│   │   │   └── init_db.py      # 建表
│   │   ├── models/              # ORM 模型
│   │   │   ├── module.py        # 学习模块
│   │   │   ├── study_session.py # 学习会话（核心状态机）
│   │   │   └── study_event.py   # 事件流水（start/pause/resume/complete/interrupt）
│   │   ├── routers/             # API 路由
│   │   │   ├── timer_router.py  # 计时器操作
│   │   │   ├── module_router.py # 模块 CRUD
│   │   │   ├── session_router.py# 会话记录
│   │   │   └── statistics_router.py # 统计数据
│   │   ├── schemas/             # Pydantic 请求/响应模型
│   │   └── services/            # 业务逻辑层
│   └── requirements.txt
├── frontend/
│   ├── index.html               # 计时主页
│   ├── css/
│   │   ├── base.css             # 全局样式 + 亮暗主题变量
│   │   └── effects.css          # 特效层（粒子 / 玻璃 / 霓虹 / 低动效）
│   ├── js/
│   │   ├── api.js               # API 请求封装
│   │   ├── theme.js             # 主题切换
│   │   ├── timer.js             # 计时器交互
│   │   ├── statistics.js        # 数据分析面板
│   │   └── effects.js           # 粒子系统 + confetti + 动效管理
│   └── pages/
│       └── statistics.html      # 数据分析页
└── README.md
```

---

## 快速开始

### 环境要求

- Python 3.11+
- 任何现代浏览器

### 安装与启动

```bash
# 1. 克隆项目
git clone https://github.com/AaronJoey/study-timer-app.git
cd study_timer_app

# 2. 创建虚拟环境
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# 3. 安装依赖
pip install -r backend/requirements.txt

# 4. 启动服务
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

打开浏览器访问 `http://127.0.0.1:8000/`

- 计时页：`http://127.0.0.1:8000/`
- 统计页：`http://127.0.0.1:8000/pages/statistics.html`
- API 文档：`http://127.0.0.1:8000/docs`

### 手机访问

电脑和手机在同一 Wi-Fi 下时：

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

手机浏览器访问 `http://<电脑局域网IP>:8000/`

---

## API 概览

### 计时器

| 方法 | 端点 | 说明 |
|---|---|---|
| `POST` | `/api/timer/start` | 开始学习单元 |
| `POST` | `/api/timer/pause` | 暂停计时 |
| `POST` | `/api/timer/resume` | 继续计时 |
| `POST` | `/api/timer/complete` | 完成学习（需达到目标） |
| `POST` | `/api/timer/interrupt` | 中断学习 |
| `GET` | `/api/timer/active` | 获取当前活动会话 |

### 模块

| 方法 | 端点 | 说明 |
|---|---|---|
| `GET` | `/api/modules` | 模块列表 |
| `POST` | `/api/modules` | 创建模块 |
| `PUT` | `/api/modules/{id}` | 更新模块 |
| `DELETE` | `/api/modules/{id}` | 删除模块（软删除） |

### 统计

| 方法 | 端点 | 说明 |
|---|---|---|
| `GET` | `/api/statistics/summary` | 综合摘要 |
| `GET` | `/api/statistics/daily?start_date=...&end_date=...` | 每日趋势 |
| `GET` | `/api/statistics/modules` | 模块分布 |
| `GET` | `/api/statistics/interruptions` | 中断分析 |
| `GET` | `/api/statistics/pauses` | 暂停分析 |

### 会话记录

| 方法 | 端点 | 说明 |
|---|---|---|
| `GET` | `/api/sessions?limit=10` | 最近学习记录 |
| `GET` | `/api/sessions/{id}` | 单条记录详情 |
| `DELETE` | `/api/sessions/{id}` | 删除记录 |

---

## 设计理念

### 不是传统番茄钟

传统番茄钟 = 固定 25 分钟倒计时 → 休息 → 再来。这个项目不同：

- **定长学习单元**：每个学习单元有明确的目标时长
- **暂停不计时**：暂停期间不扣有效专注时长
- **中断有记录**：主动中断会保存已完成进度，纳入后续分析
- **完成需达标**：只有专注时长 ≥ 目标才能标记完成

### 不止展示时长

数据分析模块不是简单展示"学了多久"，而是分析**学习执行质量**：

- 我的目标完成率如何？
- 哪些模块最容易中断？
- 一般学到多久会中断？
- 暂停是否频繁？
- 哪些时间段学习最稳定？

---

## 特效控制

在浏览器控制台：

```js
// 切换动效模式
window.studyEffects.cycleMode()    // full → light → off → full

// 直接设置
window.studyEffects.setMode("full")
window.studyEffects.setMode("light")
window.studyEffects.setMode("off")

// 查看状态
window.studyEffects.debug()

// 触发 confetti（测试用）
window.studyEffects.fireConfetti()
```

模式会持久化到 `localStorage`，刷新后保持。

---

## 作者

Made by **AaronJoey**

初衷是想认真记录自己的学习过程，但市面上像样的番茄钟 App 都要付费或塞满广告。于是自己写了一个，把学习计时、暂停中断分析、长期趋势追踪都做在一起。

---

## License

MIT