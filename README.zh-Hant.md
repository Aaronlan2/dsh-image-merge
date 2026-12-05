# dsh-image-merge

[![Release](https://github.com/Aaronlan2/dsh-image-merge/actions/workflows/release.yml/badge.svg)](https://github.com/Aaronlan2/dsh-image-merge/actions/workflows/release.yml)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

[简体中文](README.md) | 繁體中文 | [English](README.en.md)

一個 DeepSeek Harness 外掛套件，在輸入框工具列的 `+` 按鈕旁加入一個**拼圖**按鈕。上傳、貼上或拖放幾張
圖片，依網格排列、逐張微調，預覽結果後下載、複製，或直接插入輸入框草稿。

## 介面預覽

淺色主題下的編輯器：左側圖片清單，中間預覽，右側版面選項。

![淺色主題下的編輯器](docs/images/editor-light.png)

自由編輯（拖曳、縮放畫框）與文字設定：

![自由編輯與文字設定](docs/images/editor-free-edit.png)

深色主題跟隨 DSH 的明暗主題：

![深色主題下的編輯器](docs/images/editor-dark.png)

取色器同樣跟隨主題：

![淺色與深色主題下的取色器](docs/images/color-picker.png)

左下角「預設設定」裡的介面語言，可以把拼圖單獨切到簡體中文或 English：

![預設設定中的介面語言](docs/images/settings-language.png)

## 安裝

把 `desktop` 換成你使用的 profile。

```sh
# 從倉庫安裝
dsh plugin --profile desktop add github:Aaronlan2/dsh-image-merge

# 從打包好的發佈檔安裝，可略過建置審批
dsh plugin --profile desktop add https://github.com/Aaronlan2/dsh-image-merge/releases/latest/download/dsh-image-merge.tgz

# 本機開發時，從本機倉庫安裝
dsh plugin --profile desktop add E:\Projects\dsh-image-merge
```

套件內宣告了 `dsh.bundle.patch`，所以 `dsh plugin add` 一步完成安裝與選取。裝好後按鈕立刻出現在
輸入框工具列裡。

## 功能

- **加入圖片** — 檔案選擇器、拖放和 `Ctrl+V` 貼上都能加入圖片。
- **拼圖網格** — 等大方格；每張圖依 cover 方式裁切繪製在圓角框內，並可單獨縮放和平移。欄數可以設定，
  也可以留空自動排列，自動時會選出讓網格接近正方形的欄數。
- **其他排列** — `縱向` 和 `橫向` 保留每張圖的原始比例，不裁成方形。
- **標註** — 每張圖上方一段標註，整張拼圖上方一個總標題，文字不會壓在圖上。標註優先以空格作為換行點，
  沒有空格時再依字元斷開，中英混排也能整齊折行。標題與標註各自有獨立的字級、顏色、字型和字重。
- **預覽** — 滾輪縮放，拖曳空白處平移視圖，拖曳圖片在自身框內平移，按兩下或 **符合視窗**
  把構圖放到可用畫布的中間。
- **自由編輯** — 畫布右上角的浮動按鈕把自動排列變成自由擺放：拖曳圖片改位置，拖曳四角的圓圈改大小，
  在圖上滾動滾輪縮放。調整大小時按住 `Shift` 可鎖定比例；點 **重設擺放** 或換一種排列方式會丟掉
  所有畫框、回到自動排列。匯出結果與畫框一致。
- **排序與替換** — 把縮圖拖到另一張上即可換位，也可以用上/下按鈕。縮圖上的小替換按鈕替換這張圖，
  同時保留它的標註和清單位置，縮放與裁切會重設。
- **編輯器版面** — 圖片、預覽和分組選項各佔一欄；版面、文字和匯出設定分成頁籤，每組選項共用一個
  帶滑動白色浮塊的分段控制項。視窗變窄時改為上下堆疊，匯出操作始終在底欄。
- **選項清單** — 超過三個選項的選擇（字型、字重、格式）打開的是主題化卡片，而不是作業系統的 `select`
  彈出式清單：每一列用該字型繪製，選取列帶勾選標記，方向鍵和 Home/End 可以走完整個清單。
  按一次 `Escape` 總是關掉最內層的介面 —— 先關清單，再關編輯器本身。
- **動效** — 編輯器淡入並上浮，面板和兩個彈出層彈入再彈出，複製按鈕按下去有回彈。這些都放在
  `prefers-reduced-motion: no-preference` 之下，減少動效的工作階段得到同樣的版面，只是沒有動畫。
- **滑桿** — 拖曳軌道、輸入精確數值，或用方向鍵、Page Up/Down、Home/End。滑桿數值帶單位。
- **取色器** — 背景色和兩處文字顏色打開主題化取色器：飽和度/明度區域、色相滑軌、十六進位輸入、
  瀏覽器支援時的螢幕取色，以及一排預設色。它和編輯器其他部分一樣跟隨 DSH 的明暗主題。
- **使用指南** — 左下角的問號按鈕說明加入、排序、單張微調、自由編輯、文字和匯出。
- **匯出** — 下載到下載資料夾、以 PNG 複製到剪貼簿，或作為附件插入輸入框草稿。每次結果都在底欄上方
  以浮層提示回饋：訊息用成功或錯誤的顏色，旁邊是輸出尺寸和檔案大小，一會兒自動消失。複製按鈕另外
  在自己身上給出回饋：執行時轉圈，然後是成功或失敗的著色狀態，從邊緣彈出兩道波紋，兩秒後恢復原樣。
- **語言** — 編輯器文案有簡體中文、繁體中文和 English 三份。左下角 **預設設定** 裡的「介面語言」可以把
  拼圖單獨切到其中一種（與預設值一起儲存），預設「跟隨 DSH」，只影響拼圖本身，不會改動 DSH 的語言。
  DSH 本身不帶繁體中文，這個套件註冊了該語言，所以 **設定 → 一般 → 語言** 裡也會出現「繁體中文」；
  在那裡選取時編輯器跟著繁體，其他部分因為 DSH 沒有繁體詞典而回退到簡體中文。

## 輸出限制

四個獨立限制，都可以留空，同時生效時取最嚴的那個：

| 限制 | 預設值 |
|---|---|
| 最大寬度 | 4096 px |
| 最大高度 | 4096 px |
| 最大面積 | 不限 |
| 最大檔案 | 8 MiB |

單邊 8192 px、單檔 32 MiB 的硬上限始終生效。編碼結果仍然過大時，有損格式先逐步降低品質，
再降低點陣比例；PNG 沒有品質參數，直接降點陣比例。

## 預設設定

**左下角的齒輪按鈕**打開一個面板，編輯持久化的初始值。每個選項標籤旁也有一個小小的儲存按鈕，
點它就用目前數值替換該選項的預設值，並短暫顯示一個勾。預設值改動同樣作用於目前預覽。

預設值存在 `localStorage` 的 `dsh-image-merge:defaults:v2` 下。

## 出現位置

註冊在 `conversation.input.left`，也就是輸入框工具列，因此它永遠不會蓋住工作區選擇器或其他彈出層。
編輯器用 portal 掛到 `document.body`，因為停駐的輸入框內部有固定定位的浮層。

它的遮罩從視窗自己的頂部列下方開始，而不是視窗頂端：編輯器讀取版面提供的 `--dsh-frame-chrome-top`
（Windows 上是標題列高度，其他平台是 `0px`），這樣編輯器打開時，帶應用程式功能表和編輯功能表的
標題列依然可見、可點，和內建對話框的表現一致。

編輯器刻意**不**設定 `aria-modal="true"`：輸入框的檔案路由把 `[role="dialog"][aria-modal="true"]`
當作前景模態框，會拒絕把檔案投遞給它背後的輸入框，那樣 **插入輸入框** 就失效了。

## 設定

Host 側沒有設定項。所有選項都在編輯器裡、只在目前工作階段生效，只有預設值會被持久化。

## 發佈

`package.json` 裡的版本就是發佈版本，`v<version>` 標籤是發佈觸發器。推送標籤會執行
[發佈工作流](.github/workflows/release.yml)：先確認標籤與 `package.json` 一致，然後封裝、驗證，
再把產物附到 GitHub Release 上。

```sh
npm run version:bump -- patch   # 或者 minor、major，或一個具體版本號
git add package.json && git commit -m "Release 1.0.1"
git tag v1.0.1 && git push origin main --follow-tags
```

發佈件帶三個檔案：

| 檔案 | 用途 |
|---|---|
| `dsh-image-merge.tgz` | 檔名不帶版本號的封存檔，`releases/latest/download/` 靠它解析。 |
| `dsh-image-merge-<version>.tgz` | 同樣的位元組，用帶版本的檔名留存。 |
| `SHA256SUMS` | `dsh-image-merge.tgz` 的摘要。 |

打標籤前先在本機跑同樣的檢查：

```sh
npm run preflight      # 標籤與版本一致、補丁可安裝、封裝檔案清單
npm run pack           # 寫出 dist/dsh-image-merge.tgz 和 dist/SHA256SUMS
npm run verify:release -- dist/dsh-image-merge.tgz <version>
```

同一套流程也寫給 agent 看，作為專案技能
[`dsh-plugin-release`](.dsh/skills/dsh-plugin-release/SKILL.md)：只要本倉庫是工作目錄，DSH 就會從
`.dsh/skills` 發現它。

### 市場上架

社群市場從這個倉庫讀兩樣東西：`dsh-plugin` topic，以及 `package.json` 裡的 `dsh.bundle.patch` 宣告。
精選清單是一個單檔的 PR，提交到
[`awesome-dsh-plugin/awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)；
要提交的條目留在 [`release/awesome-dsh-plugin.yml`](release/awesome-dsh-plugin.yml)，複製過去成為
`data/plugins/Aaronlan2__dsh-image-merge.yml`。外掛行為變了就跟著重新核對它，因為市場會用程式碼
驗證描述。
