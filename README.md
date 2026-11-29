# ENWAN Wedding · 现场拍摄手册 V1

独立重建版，不依赖旧站的图片、数据库或构建流程。手机优先，原生 HTML/CSS/JS，数据与界面分离，不依赖 CDN。

## 部署
1. 将本目录内全部文件上传到 `raynacocobobo-arch/enwanwedding` 的 `main` 分支根目录（不要上传 ZIP 本身或套一层目录）。空仓库使用 GitHub 网页的 uploading an existing file 链接，提交文件。
2. Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save。
3. Actions 确认部署成功后，打开 https://raynacocobobo-arch.github.io/enwanwedding/ ；后台为 admin.html。

本地测试：在目录内运行 `python -m http.server 8000`，打开 http://localhost:8000/ 。不支持直接双击 HTML（浏览器会限制本地 JSON 读取）。

## 编辑后台
- 展开男方 / 女方，编辑阶段、场景和镜头；新增、删除、上移下移、同组跨阶段移动场景。
- 每条镜头设必拍 / 选拍、景别机位、说明及一张 JPG/PNG/WebP 图（单张最多 10MB）。多图可新增镜头。
- 保存草稿使用 IndexedDB，仅当前浏览器可见。导出 JSON 包含未发布图片的 base64 数据；请定期备份。预览仅显示同浏览器草稿。
- 正式发布：仅在受信任的本机或本站页面输入仅限该仓库 Contents: Read and write 的 fine-grained GitHub Token。令牌不写入文件或浏览器存储。发布前对比目录内容，Git Data API 单次提交 JSON 和图片，非强制推进 main。
- 首次使用必须先部署本项目。若目录已在别处更新，请导出草稿，重新加载正式目录并人工核对，不要强行覆盖。
- 正式图片将公开，确认素材授权。移除图片只解除引用，不从 Git 历史删除文件。

## 文件
`guide.json`: 2组、14阶段、81场景；献花与亲吻有5条示例镜头。其余为待填写结构，不迁移旧图库与265条旧任务。
`index.html` / `app.js`: 前台路线、场景、镜头详情，必拍选拍筛选，图片全屏查看。
`admin.html` / `admin.js`: 编辑、上传、草稿、预览、发布。
`guide.js`: 数据校验、草稿存储。`style.css`: 响应式视觉。

第一版不含离线缓存、跨设备草稿同步、拖拽排序、旧版内容迁移。正式发布和 GitHub Pages 实际部署仍需验证。
