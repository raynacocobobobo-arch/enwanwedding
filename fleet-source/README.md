# 恩万车辆管理系统 — 源码

## 当前版本

**1.2.11-enwan1**（健康检查 `/health` 返回 `{"ok":true,"version":"1.2.11-enwan1"}`）

- 官方基线：V1.2.11（还车流程简化）
- `-enwan1` = 本地补丁，**不在官方基线里，改版时务必保留**（见下）

## 目录结构

| 路径 | 说明 |
|---|---|
| `app.py` | 主服务（HTTP + 全部 API + 权限 `identity()`/`fleet_access()`/`account_rights()`），约 600 行 |
| `business.py` | 业务校验（`blocked()` 出车拦截、`finance()` 金额隔离、费用/违法 case） |
| `worker.py` | 定时 worker（预约通知、维护到期、issue 循环、每周里程核对 `weekly-check`、用车总结 `weekly-report`） |
| `mileage.py` | 里程登记/核对/超额(>10%)警告 |
| `places.py` | 高德地点搜索、常用/最近地点 |
| `maintenance.py` | 保养/保险/年检/验车到期计算与收件人 |
| `insurance.py` | 保单投影、`insurance_by_kind` 分险种状态 |
| `local_storage.py` | 本地档案存储校验（`verify` 子命令） |
| `document_images.py` | 证件图片 WebP 压缩 |
| `recognition.py` / `ai_report.py` | 识别 / 日报（默认关，需 FLEET_AI_*） |
| `weekly_report.py` | 每周一用车总结 |
| `index.html` + `app.js` + `style.css` | 单页前端（SPA，无框架，原生 JS） |
| `photos/` | 9 辆车实车图（前端出车/还车弹窗用） |
| `seed/*.json` | 首装种子数据（车辆台账/历史/证件元数据，仅结构参考） |
| `tests/` | 原有自测脚本 |

## 本地补丁 enwan1（改版后必须保留，共 3 处）

1. **用车时间规则放宽**（`app.py` 两行）：
   - `/api/book`（约 413 行）：`if e<=s or s<n-dt.timedelta(hours=2) or e-s>dt.timedelta(hours=24)` —— 去掉官方 `e<=n`（结束可落在过去），时长从 30 天改 24h，开始最多往回 2h。
   - `/api/action` extend 续用（约 459 行）：`e-parse(b['start'])>dt.timedelta(hours=24)` —— 从 30 天改 24h。
2. **还车里程不得低于出车里程**（`mileage.py` 的 `finish()`，约 92 行）：
   `if start and start['km'] is not None and end<start['km']:raise ValueError('还车里程不能低于出车里程，请核对仪表盘累计里程')`
   官方原逻辑只把 `end<start['km']` 当 issue+unverified 提醒（照放行），本地改为硬拦。
3. **「里程核对」第 6 个管理模块卡片**（`static/app.js` 的 `managementView()` module-grid 数组第一位）：
   `['mileage','history','里程核对','每周实车核对']`，点击进 `weeklyMileageCard()`；`render()` 有 `page==='mileage'` 分支；导航 active 列表含 `'mileage'`。

## 权限模型（V1.2.2 起）

- 身份 = 工作台 session cookie + 统一权限（users.json），不另建账号。
- `admin` = `fleet-admin` 键 rw、`finance` = `fleet-finance` 键 rw、`real_admin` = `role=='admin'`（管理层见金额）。
- `fleet_access(u)`（enabled / role / fleet 键三关）+ `account_rights()`；`business.finance(u)=bool(real_admin or finance)`。
- 前端用顶层 `S.finance`，不再 `S.user.finance||S.user.real_admin`。
- 写接口要 `X-Fleet-Request: 1` 头 + Origin 同源 + 业务校验三道。

## 运行方式

- 服务：`enwan-fleet.service`，127.0.0.1:9011，User=ubuntu，环境变量在 `/etc/enwan-fleet.env`（`FLEET_DATA`/`FLEET_PORT`/`FLEET_BASE`/`FLEET_NOTIFY`/`FLEET_AMAP_KEY` 等）。
- 数据目录：`FLEET_DATA`（sqlite 单文件 `fleet.sqlite` + `docs/` 档案 + `finance_archive/`）。
- 入口：nginx 反代 `/fleet/` → 9011（域名 `https://bjenwan.com/fleet/`，登录态复用工作台 cookie）。

## 本包不包含

- **真实证件档案**（`seed/docs/` 下 31 份身份证/行驶证 PDF+图片，属业务数据）
- 生产数据库（`fleet.sqlite`）与费用/证据归档
- 企微凭证（corpid/corpsecret）、高德 key（都在 `/etc/enwan-fleet.env`，不在代码里）
- 历史 `.bak_*` 备份、`__pycache__`、`*-previous-release` 等中间产物

改版输出建议仍以「自校验 update.py / deploy.sh + 发布制 + 自动回滚」的形式交付（同现有流程），基线比对用 `BASELINES`/`RESULT` 文件哈希。
