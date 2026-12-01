# 网页后台 GitHub 保存（V34 接入分支）
正式 Pages 暂不改动。本分支提供独立 HTTPS 管理后台，前台仍由 GitHub Pages 自动部署。用户无需手动输入令牌。
一次性配置：在 https://github.com/settings/apps/new 创建仅自己可安装的 GitHub App，启用 expiring user authorization tokens，Contents: Read and write，Metadata: Read，安装时仅选择 enwanwedding。Callback URL 为管理后台 HTTPS 域名/auth/callback。配置服务端环境变量 GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET、ENWAN_ORIGIN（HTTPS 源，无尾斜杠）、ENWAN_LOGIN（授权账号登录名）、ENWAN_SESSION_DIR（独立持久化目录）、ENWAN_SESSION_KEY（随机32字节 base64，可用 openssl rand -base64 32 生成）。秘密只放服务端，不提交源码。Node.js 22 运行 node github-studio-server.cjs，并通过 HTTPS 反代 localhost:8080。单实例运行。登录会话最长180天，活跃访问自动续期 GitHub 授权；撤销、失效或浏览器清理后需重新登录。
当前分支尚未配置真实 GitHub App 或服务器，也未进行真实授权测试。上线前必须验证：登录、持续会话、仅指定账号及仓库权限、草稿保留、图片上传、并发冲突、提交触发 Pages。后台读取最新仓库数据，保存只修改 guide.json 与新增图片，删除图片引用但不删除历史文件。
