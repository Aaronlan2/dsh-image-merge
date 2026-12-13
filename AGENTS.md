# AGENTS.md — 维护须知

本文件是给维护者与 agent 看的内部说明，**不随包发布**（`package.json` 的 `files` 里没有它）。
面向用户的说明只写在 `README*.md` 里。

## 这是什么

`dsh-image-merge` 是一个 DeepSeek Harness 插件包：在输入框工具栏加一个拼图按钮，把多张图片按网格、
横向或纵向排列，加标题与逐图标注，最后下载、复制或插入输入框草稿。

## 仓库结构

| 路径 | 作用 |
|---|---|
| `index.js` | Host 入口。 |
| `client.js` | 编辑器实现（单文件，含样式与文案）。 |
| `cordis.patch.yml` | `dsh.bundle.patch` 指向的补丁，使 `dsh plugin add` 一步完成安装与选中。 |
| `locale/*.json` | 界面文案：简体中文、繁體中文、English。 |
| `docs/images/` | README 用的截图。 |
| `scripts/` | 版本号、打包、发布件校验，以及 `test-crop-and-drop.mjs`（裁剪、标注绘制与文件拖放路由的本地检查）。 |
| `.github/workflows/release.yml` | 标签触发的发布流程。 |
| `release/awesome-dsh-plugin.yml` | 市场条目，从本仓库复制到市场仓库。 |
| `.dsh/skills/dsh-plugin-release/` | 本机发布技能（已被 `.gitignore` 排除，不入库）。 |
| `.ui-review/` | 本机 UI 复核用的临时稿与截图（已被 `.gitignore` 排除）。 |

## 公开面与内部面

**公开面**：`README.md`、`README.en.md`、`README.zh-Hant.md`、`package.json` 的 `description` 与
`keywords`、`release/awesome-dsh-plugin.yml` 的 `description`、`locale/*.json` 的界面文案、README 截图、
GitHub Release 说明、任何用户能看到的 UI 文案。

**内部面**：本文件、`.github/`、`scripts/`、`.dsh/`、`.ui-review/`，以及提交信息。

公开面只讲用户能观察到的东西：按钮在哪、能做什么、有什么限制、怎么安装。开发与发布过程属于内部面。

## 禁止出现在公开面的术语

以下是我们开发时的内部说法，写进 README 或界面文案就是错误的：

| 不要写 | 该写在哪 |
|---|---|
| 发布工作流、release workflow | 本文件、`.github/workflows/release.yml` |
| 推送标签、发布触发器、`v<version>` 标签是触发器 | 本文件 |
| 市场上架、社区市场、精选列表、市场条目、PR 提交、topic 发现 | 本文件 |
| `npm run preflight` / `pack` / `verify:release` / `version:bump` 的流程说明 | 本文件 |
| `awesome-dsh-plugin`、`data/plugins/…`、`dsh-plugin` topic | 本文件 |

判断标准：一句话如果描述的是「我们怎么把版本发出去」，它就不属于公开面；如果描述的是
「用户装到了什么、能拿它做什么」，它才属于公开面。

## 发布流程（内部）

`package.json` 里的版本就是发布版本，`v<version>` 标签是发布触发器。推送标签会运行
`.github/workflows/release.yml`：先确认标签与 `package.json` 一致，然后打包、校验，再把产物附到
GitHub Release 上。

```sh
npm run version:bump -- patch   # 或者 minor、major，或一个具体版本号
git add package.json && git commit -m "Release 1.0.1"
git tag v1.0.1 && git push origin main --follow-tags
```

发布件带三个文件：

| 文件 | 用途 |
|---|---|
| `dsh-image-merge.tgz` | 文件名不带版本号的归档，`releases/latest/download/` 靠它解析。 |
| `dsh-image-merge-<version>.tgz` | 同样的字节，用带版本的文件名留档。 |
| `SHA256SUMS` | `dsh-image-merge.tgz` 的摘要。 |

打标签前先在本地跑同样的检查：

```sh
npm run preflight      # 标签与版本一致、补丁可安装、打包文件清单
npm run pack           # 写出 dist/dsh-image-merge.tgz 和 dist/SHA256SUMS
npm run verify:release -- dist/dsh-image-merge.tgz <version>
```

## 市场上架（内部）

社区市场从这个仓库读两样东西：`dsh-plugin` topic，以及 `package.json` 里的 `dsh.bundle.patch` 声明。
精选列表是一个单文件的 PR，提交到
[`awesome-dsh-plugin/awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)；
要提交的条目留在 [`release/awesome-dsh-plugin.yml`](release/awesome-dsh-plugin.yml)，复制过去成为
`data/plugins/Aaronlan2__dsh-image-merge.yml`。插件行为变了就重新核对它，因为市场会用代码校验描述。

## 改公开文档前

1. 按上面的表逐项核对新增段落，内部说法一律不留。
2. 改完跑一遍：

```sh
git grep -nE '发布工作流|推送标签|发布触发器|市场上架|社区市场|精选列表|發佈工作流|推送標籤|發佈觸發器|市場上架|社群市場|精選清單|release workflow|release trigger|Marketplace listing|data/plugins/' -- README.md README.en.md README.zh-Hant.md package.json locale release
```

退出码为 1 就说明干净。两项是刻意允许、不算违规的：README 顶部的 `Awesome DSH Plugin` 徽章
（`awesome-dsh-plugin.com`，属于公开的展示徽章，不是上架说明），以及 `release/awesome-dsh-plugin.yml`
本身（它是提交给市场的条目文件，其内容只描述插件行为）。所以检查模式匹配的是「描述流程的措辞」，
不是仓库名。
