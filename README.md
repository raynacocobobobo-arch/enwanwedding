# ENWAN Wedding · V2 视觉手册

- 前台：双摄影组封面、七阶段目录、场景列表、大图镜头说明及全屏查看。
- 后台：固定目录树、场景图片工作区、拖放批量上传、镜头自动生成、优先级、排序、重命名、场景跨阶段移动、摄影组封面。
- 初始 14 阶段、81 场景、5 示例镜头；旧图库未迁移。
- 草稿存在本机 IndexedDB，可导入导出备份。正式发布需要仅限本仓库的 Contents: Read and write GitHub Token；令牌不保存。图片及目录公开。发布时检查版本并原子提交。
- GitHub Pages：本仓库提供静态部署 workflow，若自动启用失败，在 Settings → Pages → Source 选择 GitHub Actions 后重跑工作流。也可使用 main / root 的分支发布方式（此时无需工作流）。
- 前台 https://raynacocobobobo-arch.github.io/enwanwedding/
- 后台 https://raynacocobobobo-arch.github.io/enwanwedding/admin.html
- 本地通过 HTTP 服务器访问，不支持直接双击 HTML。未完成实际移动设备端到端验收。
