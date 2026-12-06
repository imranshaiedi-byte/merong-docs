# Merong Docs 维护指南

- [GitHub 仓库](https://github.com/imranshaiedi-byte/merong-docs)使用 `main` 分支。[npm 包](https://www.npmjs.com/package/merong-docs)为 `merong-docs`。
- 插件提供 Markdown、PDF、Word、Excel、PowerPoint 的只读预览。最低支持版本以 `paseo-plugin.json` 为准，开发使用 Node.js 22 或以上。
- `client/` 负责界面与交互，`server/` 负责文件读取和渲染，`shared/` 定义共享逻辑与 RPC 契约。`reader-test-fixtures/` 存放本地验收样例，由 Git 忽略。
- 遇到复杂任务或连续追加、需要排队的任务时，自动创建 Goal，或将新增要求纳入正在进行的 Goal 并持续跟进。
- 修改界面前查看 [DESIGN.md](DESIGN.md)，沿用 Paseo 宿主主题和已有阅览交互。

## 本机验证

- 首次安装依赖运行 `npm ci --include=dev --ignore-scripts`。从源码构建需要 Rust 1.92 或以上、`wasm32-unknown-unknown` 目标和 `wasm-bindgen-cli` 0.2.115。修改后运行 `npm run typecheck`、`npm test` 和 `npm run test:office`。`npm run test:large` 验证近上限文件，`npm run check:package` 验证离线安装及 Office 预览。
- 每次完成功能并通过相关检查后，直接在用户日常使用的本机 Paseo 守护进程上重载开发版，确认它已运行再交付。先用 `paseo plugin ls --json` 按安装路径确认本检出的运行时 ID，再执行 `paseo plugin reload <ID>`。
- 首次在该守护进程加载开发版时，执行 `paseo plugin install <检出目录绝对路径> --id <ID>`。默认 ID 为 `merong-docs`，冲突时使用 `local-merong-docs`。
- 用 `paseo plugin ls <ID> --json` 确认开发版状态为 `running`。隔离环境可用于额外验证。本机开发版通过 `reload` 加载改动，守护进程保持运行。

## 发布

- 经用户确认后推送 `main`。发布前同步 `package.json` 和 `package-lock.json` 的版本，运行 `npm run check:package -- --paseo` 并确认 GitHub CI 通过。
- `main` 的 CI 通过后，`stage-npm.yml` 会自动用 OIDC 发布 `package.json` 中的版本；该版本已在 npm 上时跳过。也可手动执行 `gh workflow run stage-npm.yml --ref main`，或使用 `npm run check:package -- --keep` 生成验证后的 `.tgz` 后手动执行 `npm publish ./merong-docs-<版本>.tgz --access public --ignore-scripts`。
- 自动发布依赖 npm 包的 Trusted Publisher 配置指向本仓库的 `stage-npm.yml`；重命名该文件时需同步更新 npm 配置。
- 插件界面支持简体中文，其他语言回退到英文。
