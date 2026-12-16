# 手机阅读版维护

入口：<https://hsc941106.github.io/HowToLiveBetter/reader/>。手机浏览器直接打开，不需要安装或登录。

目录按「大章节—小条目」展开，支持全文多关键词搜索、当前章节搜索、证据与性价比筛选、字号和主题切换。阅读位置只保存在当前浏览器，不跨设备同步。

## 本地生成

安装 Node.js 22 或更高版本和 Git。源码、模板、配置都在本仓库，不需要安装 npm 依赖。

```sh
git clone --depth 1 https://github.com/eternity4719/HowToLiveBetter.git .reader-upstream
node tools/reader/build.mjs --repo .reader-upstream
node tools/reader/check.mjs reader/index.html
```

生成的 `reader/index.html` 自包含，双击即可查看。也可以运行 `node tools/reader/build.mjs`，以当前仓库的 `book/` 生成。`--repo` 或环境变量 `HLTB_REPO` 指定正文根目录；`--out` 指定输出；`--source` 和 `--branch` 指定原文仓库链接和分支。相对路径以当前工作目录解析，输出默认在项目内。

## 自动更新与发布

`.github/workflows/rebuild.yml` 的 `UPSTREAM_REPOSITORY`、`UPSTREAM_BRANCH` 集中配置正文来源；定时器 `0 22 * * *` 对应北京时间次日 06:00。GitHub 排队可能延迟。正文取自上游，不覆盖本仓库原有书籍文件；本仓库的阅读界面会一直保留。

工作流每次重新构建、验证、比对；只有生成页变化才提交。版本号来自正文和许可证的内容哈希，不写入运行时刻或上游无关提交，因此没有正文变化不会制造空提交。提交和部署在同一次工作流内完成，不依赖机器人提交再触发另一条工作流。

仓库 Settings → Pages 的 Source 需设置为 **GitHub Actions**。初次发布后，Actions 页面可以手动运行「手机阅读版 · 更新与发布」。需要允许工作流写入内容，并允许部署 `github-pages` 环境。默认使用 GitHub 自带的 `GITHUB_TOKEN`，不需要把个人 Token 写入项目。上游无法下载、解析失败或验证失败时，旧线上版本保留；在 Actions 运行记录中查看错误。公开仓库长期无活动时 GitHub 可能停用定时任务，需到 Actions 重新启用。

新增界面代码按 MIT（仓库 LICENSE-CODE）使用；正文遵循上游当前许可证，页面保留原文作者、来源与许可链接。布局参考 <https://github.com/cdyforever/how-to-live-better>，实现复用了仓库的性价比和长段拆分规则。

换电脑时同步整个仓库，重新安装 Node.js、Git 并登录 GitHub 即可维护；网站定时更新在 GitHub 运行，与本机是否开机无关。
