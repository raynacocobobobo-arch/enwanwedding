# 劳务公共账号增量补丁 r1

基线：fleet-v1.2.12-weekly-receipts，commit ee9302ef07df6654030aedffab380a5a1e674c82。本分支是上游功能主体，不包含服务器 finance_only / finance_managed 六处本地差异；须由本地 AI 合并到现网 r2-enwan1，不得直接覆盖生产目录。

## 实现
- 账号名“劳务”识别为 labor；权限输出强制 admin=false、finance=false，账号本身仍须在 users.json 配置为 role=viewer、permissions.fleet=rw。
- bookings 新增 actual_person、handover_person 两列，幂等迁移。
- 劳务预约和直接出车要求 actual_person；后端按 session 身份拒绝空值；普通员工请求中的 actual_person 不会被采信，仍以登录人作为实际使用人。
- 劳务 state 仅返回该公共账号创建的 reserved/active 记录；不返回已结束历史。前端隐藏历史入口并拦截 mine 页面。
- 劳务交接只填写交接人姓名，服务端更新 actual_person 和 handover_person；不创建复杂里程分段。普通员工原交接逻辑不变。
- 周统计按 actual_person 归属劳务订单；工时按当前 actual_person 归属，不拆分交接前后时段。
- 管理端 CSV 增加实际使用人和交接人字段。

## 合并与验收
1. 本分支仅提供主体代码。请在服务器现网 1.2.12-weekly-receipts-r2-enwan1 上三方合并，保留六个本地差异文件、finance_only/finance_managed、凭证移交可见性补丁。
2. 用户账号配置为普通 viewer + fleet rw；不得分配 fleet-admin、fleet-finance。
3. 车辆可用范围继续遵循现有 authorized/blocked 规则，不自动扩大授权。
4. 数据库先备份；只新增两列，不清理历史数据。
5. 测试劳务空姓名被后端拒绝（预约、直接出车分别测试）；普通员工原流程不变；劳务无法进入管理页、导出、财务、历史记录；绕过前端调用 state 仍无历史数据；周统计按姓名；交接人更新后管理端可见。
6. 测试通过前不得部署。

## 已知限制
- 公共账号无法区分同时登录的不同劳务人员；同一公共账号可见其所有未结束预约/出车记录，但看不到已结束历史。
- 交接后整笔用车按最后登记的实际使用人统计，不按交接时间切分里程/工时。
