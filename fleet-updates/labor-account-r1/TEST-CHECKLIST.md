# 劳务账号回归测试清单

- [ ] 劳务为 viewer/fleet=rw；无 fleet-admin/fleet-finance。
- [ ] 劳务预约缺少 actual_person：HTTP 400，数据库无记录。
- [ ] 劳务直接出车缺少 actual_person：HTTP 400，数据库无记录。
- [ ] 劳务带姓名预约/出车：记录 actual_person，person 仍为“劳务”。
- [ ] 普通员工原流程无需 actual_person，数据库实际使用人为登录账号。
- [ ] 普通员工篡改 actual_person 不改变归属。
- [ ] 劳务 state 只包含 person=劳务 且 status=reserved/active，不含结束记录。
- [ ] 劳务不显示历史入口；直接导航 mine 回首页。
- [ ] 劳务无法访问管理、导出、财务、凭证移交及全部用车记录。
- [ ] 劳务交接需非空姓名，更新 actual_person/handover_person；普通员工原交接不变。
- [ ] 周统计 trips/hours 按实际使用人姓名，不归总到“劳务”。
- [ ] 管理端卡片和 CSV 显示实际使用人、交接人。
- [ ] finance_only / finance_managed 权限与现网完全一致。
- [ ] 数据库迁移可重复运行，旧记录不丢失。
