# dsh-image-merge

[![Release](https://github.com/Aaronlan2/dsh-image-merge/actions/workflows/release.yml/badge.svg)](https://github.com/Aaronlan2/dsh-image-merge/actions/workflows/release.yml)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

简体中文 | [繁體中文](README.zh-Hant.md) | [English](README.en.md)

一个 DeepSeek Harness 插件包，在输入框工具栏的 `+` 按钮旁加一个**拼图**按钮。上传、粘贴或拖放几张图片，
按网格排列、逐张微调，预览结果后下载、复制，或直接插入输入框草稿。

## 界面预览

浅色主题下的编辑器：左侧图片列表，中间预览，右侧布局选项。

![浅色主题下的编辑器](docs/images/editor-light.png)

自由编辑（拖动、缩放画框）与文字设置：

![自由编辑与文字设置](docs/images/editor-free-edit.png)

深色主题跟随 DSH 的明暗主题：

![深色主题下的编辑器](docs/images/editor-dark.png)

取色器同样跟随主题：

![浅色与深色主题下的取色器](docs/images/color-picker.png)

左下角「默认设置」里的界面语言，可以把拼图单独切到繁體中文或 English：

![默认设置中的界面语言](docs/images/settings-language.png)

## 安装

把 `desktop` 换成你在用的 profile。

```sh
# 从仓库安装
dsh plugin --profile desktop add github:Aaronlan2/dsh-image-merge

# 从打包好的发布件安装，可跳过构建审批
dsh plugin --profile desktop add https://github.com/Aaronlan2/dsh-image-merge/releases/latest/download/dsh-image-merge.tgz

# 本地开发时，从本地仓库安装
dsh plugin --profile desktop add E:\Projects\dsh-image-merge
```

包内声明了 `dsh.bundle.patch`，所以 `dsh plugin add` 一步完成安装与选中。装好后按钮立刻出现在输入框工具栏里。

## 功能

- **添加图片** — 文件选择器、拖放和 `Ctrl+V` 粘贴都能加图。
- **拼图网格** — 等大方格；每张图按 cover 方式裁剪绘制在带圆角的框里，并可单独缩放和平移。列数可以设，
  也可以留空自动排列，自动时会选出让网格接近方形的列数。
- **其他排列** — `纵向` 和 `横向` 保留每张图的原始比例，不裁成方形。
- **标注** — 每张图上方一段标注，整张拼图上方一个总标题，文字不会压在图上。标注优先在空格处换行，
  没有空格时按字符断开，中英混排也能整齐折行。标题与标注各自有独立的字号、颜色、字体和字重。
- **预览** — 滚轮缩放，拖动空白处平移视图，拖动图片在自身框内平移，双击或 **适应窗口** 把构图放到可用画布的中间。
- **自由编辑** — 画布右上角的浮动按钮把自动排列变成自由摆放：拖图片改位置，拖四角的圆圈改大小，
  在图上滚动滚轮缩放。缩放大小时按住 `Shift` 可锁定比例；点 **重置摆放** 或换一种排列方式会丢掉所有画框、
  回到自动排列。导出结果与画框一致。
- **排序与替换** — 把缩略图拖到另一张上即可换位，也可以用上/下按钮。缩略图上的小替换按钮替换这张图，
  同时保留它的标注和列表位置，缩放与裁剪会重置。
- **编辑器布局** — 图片、预览和分组选项各占一栏；布局、文字和导出设置分成页签，每组选项共用一个
  带滑动白色浮块的分段控件。窗口变窄时改为上下堆叠，导出操作始终在底栏。
- **选项列表** — 超过三个选项的选择（字体、字重、格式）打开的是主题化卡片，而不是操作系统的 `select`
  弹层：每行用该字体绘制，选中行带勾选标记，方向键和 Home/End 可以走完整个列表。一次 `Escape`
  总是关掉最内层的界面 —— 先关列表，再关编辑器本身。
- **动效** — 编辑器淡入并上浮，面板和两个弹出层弹入再弹出，复制按钮点下去有回弹。这些都放在
  `prefers-reduced-motion: no-preference` 之下，开启了减少动效的会话，布局完全一样，只是没有动画。
- **滑块** — 拖轨道、输入精确值，或用方向键、Page Up/Down、Home/End。滑块数值带单位。
- **取色器** — 背景色和两处文字颜色打开主题化取色器：饱和度/明度区域、色相滑轨、十六进制输入、
  浏览器支持时的屏幕取色，以及一排预设色。它和编辑器其他部分一样跟随 DSH 的明暗主题。
- **使用指南** — 左下角的问号按钮讲添加、排序、单图微调、自由编辑、文字和导出。
- **导出** — 下载到下载文件夹、以 PNG 复制到剪贴板，或作为附件插入输入框草稿。每次结果都在底栏上方
  以浮层提示反馈：消息用成功或错误的颜色，旁边是输出尺寸和文件大小，一会儿自动消失。复制按钮另外
  在自己身上给出反馈：执行时转圈，然后是成功或失败的着色状态，从边缘弹出两道波纹，两秒后恢复原样。
- **语言** — 编辑器文案有简体中文、繁體中文和 English 三份。左下角 **默认设置** 里的「界面语言」可以把
  拼图单独切到其中一种（与默认值一起保存），默认「跟随 DSH」，只影响拼图本身，不会改动 DSH 的语言。
  DSH 本身不带繁体中文，这个包注册了该语言，所以 **设置 → 通用 → 语言** 里也会出现「繁體中文」；
  在那里选中时编辑器跟着繁体，其他部分因为 DSH 没有繁体词典而回退到简体。

## 输出限制

四个独立限制，都可以留空，同时生效时取最紧的那个：

| 限制 | 默认值 |
|---|---|
| 最大宽度 | 4096 px |
| 最大高度 | 4096 px |
| 最大面积 | 不限 |
| 最大文件 | 8 MiB |

单边 8192 px、单文件 32 MiB 的硬上限始终生效。编码结果仍然过大时，有损格式先逐步降低质量，
再降低栅格比例；PNG 没有质量参数，直接降栅格比例。

## 默认设置

**左下角的齿轮按钮**打开一个面板，编辑持久化的初始值。每个选项标签旁也有一个小小的保存按钮，
点它就用当前值替换该选项的默认值，并短暂显示一个勾。默认值改动同样作用于当前预览。

默认值存在 `localStorage` 的 `dsh-image-merge:defaults:v2` 下。

## 出现位置

注册在 `conversation.input.left`，也就是输入框工具栏，因此它永远不会盖住工作区选择器或其他弹层。
编辑器用 portal 挂到 `document.body`，因为停靠的输入框内部有固定定位的浮层。

它的遮罩从窗口自己的顶部条下方开始，而不是视口顶端：编辑器读取布局提供的 `--dsh-frame-chrome-top`
（Windows 上是标题栏高度，其他平台是 `0px`），这样编辑器打开时，带应用菜单和编辑菜单的标题栏
依然可见、可点，和内置对话框的表现一致。

编辑器刻意**不**设置 `aria-modal="true"`：输入框的文件路由把 `[role="dialog"][aria-modal="true"]`
当作前台模态框，会拒绝把文件投递给它背后的输入框，那样 **插入输入框** 就失效了。

## 配置

Host 侧没有配置项。所有选项都在编辑器里、按会话生效，只有默认值会被持久化。

## 发布

`package.json` 里的版本就是发布版本，`v<version>` 标签是发布触发器。推送标签会运行
[发布工作流](.github/workflows/release.yml)：先确认标签与 `package.json` 一致，然后打包、校验，
再把产物附到 GitHub Release 上。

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

同一套流程也写给 agent 看，作为项目技能
[`dsh-plugin-release`](.dsh/skills/dsh-plugin-release/SKILL.md)：只要本仓库是工作目录，DSH 就会从
`.dsh/skills` 发现它。

### 市场上架

社区市场从这个仓库读两样东西：`dsh-plugin` topic，以及 `package.json` 里的 `dsh.bundle.patch` 声明。
精选列表是一个单文件的 PR，提交到
[`awesome-dsh-plugin/awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)；
要提交的条目留在 [`release/awesome-dsh-plugin.yml`](release/awesome-dsh-plugin.yml)，复制过去成为
`data/plugins/Aaronlan2__dsh-image-merge.yml`。插件行为变了就重新核对它，因为市场会用代码校验描述。
