# V34.3 网页 GitHub 授权
Render 免费服务已关联原仓库。打开 /auth/setup，使用现有 GitHub 账号在 GitHub 官方页面确认创建预配置的私有 App，安装时仅选择 enwanwedding，然后确认登录。没有手填令牌或客户端密钥步骤。
服务使用 ENWAN_SETUP_KEY 加密 Secure HttpOnly SameSite=Lax Cookie，App 配置和用户会话分开存储，不持久化任何明文凭据，不保存 manifest 返回的私钥。仅允许 raynacocobobobo-arch 登录，OAuth 使用 PKCE/state，安装范围必须为指定单仓库，所有写入限制 guide.json 和新增 assets 图片。免费实例休眠后 cookie 仍有效；仅当前浏览器保持授权，换设备、清理 cookie 或授权撤销时需重新配置/登录。若以后需要跨浏览器共享应用配置，可改用 Render 环境变量 GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET（仅服务端存放）。初始真实授权必须由账号所有者在 GitHub 官方页面确认，尚未进行真实授权验收。

V34.5 校验已安装应用对目标仓库的实际写入权限，兼容现有 All repositories 安装及分页列表；服务端 API 仍固定写入 enwanwedding，不允许指定其他仓库。建议在 GitHub 安装设置缩小授权范围，但不再要求重新安装或仅包含一个仓库才能登录。
