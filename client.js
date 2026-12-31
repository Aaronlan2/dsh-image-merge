/**
 * DSH collage — Client half.
 *
 * Contributes one compact control in the composer tool row
 * (`conversation.input.left`, beside the `+` button) that opens a collage
 * editor. The editor lays the chosen images out in uniform cells, draws each
 * one with a cover fit plus per-image zoom and pan, previews the result with
 * view zoom, pan, and fit, and exports it to the download folder, the
 * clipboard, or the composer draft.
 *
 * Output limits are configurable (max width, max height, max area, max bytes,
 * combined) and persisted as defaults in `localStorage`; every field can be
 * pushed into the defaults from the editor.
 *
 * Copy follows the DSH UI language: the strings live in Simplified Chinese,
 * Traditional Chinese, and English dictionaries, and this bundle registers the
 * Traditional Chinese language definition DSH does not ship.
 */

window.__ModuleLoader__.load({
  id: 'dsh-image-merge',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const { useCallback, useEffect, useId, useRef, useState } = React
    const h = React.createElement

    const NS = 'dsh-image-merge'
    /** Hard ceiling for any output side, independent of the user's limits. */
    const HARD_MAX_SIDE = 8192
    /** Hard ceiling for the encoded file, independent of the user's limits. */
    const HARD_MAX_BYTES = 32 * 1024 * 1024
    /** Preview raster cap: the on-screen canvas never exceeds this side. */
    const PREVIEW_MAX_SIDE = 1600
    const STORAGE_KEY = 'dsh-image-merge:defaults:v2'
    const FONT_STACK =
      '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Source Han Sans SC", system-ui, -apple-system, "Segoe UI", sans-serif'
    /** Font families offered for the title and the captions. */
    const FONTS = [
      { value: 'default', label: 'options.font.system', stack: FONT_STACK },
      { value: 'sans', label: 'options.font.sans', stack: '"Segoe UI", "Helvetica Neue", Arial, "Microsoft YaHei", "PingFang SC", sans-serif' },
      { value: 'yahei', label: 'options.font.yahei', stack: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif' },
      { value: 'pingfang', label: 'options.font.pingfang', stack: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif' },
      { value: 'noto', label: 'options.font.noto', stack: '"Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif' },
      { value: 'serif', label: 'options.font.serif', stack: '"Source Han Serif SC", "Noto Serif SC", "Songti SC", SimSun, Georgia, serif' },
      { value: 'song', label: 'options.font.song', stack: 'SimSun, "Songti SC", "Noto Serif SC", serif' },
      { value: 'kai', label: 'options.font.kai', stack: 'KaiTi, "Kaiti SC", STKaiti, "Noto Serif SC", serif' },
      { value: 'hei', label: 'options.font.hei', stack: 'SimHei, "Heiti SC", "Microsoft YaHei", sans-serif' },
      { value: 'georgia', label: 'options.font.georgia', stack: 'Georgia, "Times New Roman", "Songti SC", serif' },
      { value: 'mono', label: 'options.font.mono', stack: 'Consolas, "Cascadia Mono", "SF Mono", Menlo, monospace' },
    ]
    /** Weights offered beside a font family; canvas synthesises what a face lacks. */
    const WEIGHTS = [
      { value: 300, label: 'options.weight.light' },
      { value: 400, label: 'options.weight.regular' },
      { value: 500, label: 'options.weight.medium' },
      { value: 600, label: 'options.weight.semibold' },
      { value: 700, label: 'options.weight.bold' },
    ]
    /** Neutral to accent swatches offered under the colour area. */
    const SWATCHES = [
      '#FFFFFF', '#F5F6F8', '#D8DCE3', '#8A9099', '#3B4048', '#111418',
      '#E5484D', '#F5A524', '#22A06B', '#3B82F6', '#8B5CF6', '#EC4899',
    ]
    /** Bounds for every numeric option, shared by the option tab and the settings sheet. */
    const RANGE = {
      gap: { min: 0, max: 200, step: 1 },
      padding: { min: 0, max: 400, step: 1 },
      radius: { min: 0, max: 200, step: 1 },
      captionGap: { min: 0, max: 200, step: 1 },
      titleSize: { min: 8, max: 320, step: 1 },
      captionSize: { min: 8, max: 240, step: 1 },
      quality: { min: 40, max: 100, step: 1 },
      zoom: { min: 20, max: 600, step: 1 },
    }
    /** Smallest free-edit frame, in layout pixels. */
    const MIN_FREE_SIDE = 24
    const MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' }
    const EXT = { png: 'png', jpeg: 'jpg', webp: 'webp' }
    const DRAG_TYPE = 'application/x-dsh-image-merge-index'
    /**
     * The Traditional Chinese language pack this bundle contributes. DSH ships
     * Simplified Chinese and English, so a bundle that has Traditional text
     * registers the definition as well as the dictionary; DSH then offers it in
     * Settings → General → Language. The fallback is the Simplified dictionary,
     * which reads better for a Traditional reader than English would.
     */
    const TRADITIONAL = { id: 'zh-Hant', label: '繁體中文', fallback: 'zh' }

    const zh = {
      'crop.enter': '裁剪', 'crop.reset': '恢复原图范围', 'crop.apply': '完成裁剪', 'crop.cancel': '取消', 'crop.hint': '拖动边框或控制点调整裁剪区域',
      'edit.annotate': '图片标注', 'edit.move': '移动预览', 'edit.mosaic': '马赛克', 'edit.blur': '模糊', 'edit.pen': '画笔', 'edit.rect': '方框', 'edit.ellipse': '圆圈', 'edit.arrow': '箭头', 'edit.line': '线条', 'edit.color': '颜色', 'edit.width': '线宽', 'edit.undo': '撤销', 'edit.cancel': '取消', 'edit.apply': '应用',
      'trigger.label': '拼图',
      'trigger.title': '拼图：上传、粘贴或拖放多张图片，拼成一张',
      'dialog.title': '拼图',
      'dialog.limit': '输出上限可在左下角设置里调整',
      'dialog.subtitle': '排列、标注与导出图片',
      'dialog.close': '关闭',
      'dropzone.title': '点击添加或拖入图片',
      'dropzone.hint': '支持直接粘贴图片',
      'list.empty': '还没有图片',
      'list.clear': '清空所有图片',
      'list.captionPlaceholder': '添加文本标注…',
      'list.up': '上移',
      'list.down': '下移',
      'list.remove': '移除',
      'list.zoom': '缩放',
      'list.reset': '重置该图',
      'list.dragHint': '拖动缩略图可排序',
      'preview.empty': '添加图片后，这里显示拼图效果',
      'preview.zoomIn': '放大',
      'preview.zoomOut': '缩小',
      'preview.fit': '适应窗口',
      'preview.actual': '实际像素',
      'preview.prev': '上一张',
      'preview.next': '下一张',
      'preview.hint': '滚轮缩放 · 拖动调整 · 双击适应',
      'options.arrangement': '排列方式',
      'options.arrangement.grid': '网格',
      'options.arrangement.vertical': '纵向',
      'options.arrangement.horizontal': '横向',
      'options.columns': '列数',
      'options.rows': '行数',
      'options.auto': '自动',
      'options.gap': '单元格间距',
      'options.padding': '外边距',
      'options.radius': '圆角',
      'options.background': '背景色',
      'options.captionSize': '标注字号',
      'options.titleSize': '标题字号',
      'options.captionGap': '文字与图片间距',
      'options.align': '文字对齐',
      'options.align.left': '左对齐',
      'options.align.center': '居中',
      'options.align.right': '右对齐',
      'options.title': '总体标题',
      'options.titlePlaceholder': '添加拼图标题（选填）',
      'options.format': '格式',
      'options.quality': '压缩质量',
      'options.width': '输出宽度',
      'options.widthPlaceholder': '自适应',
      'settings.open': '默认设置',
      'settings.title': '默认设置',
      'settings.hint': '这里保存的值会成为下次打开拼图时的初始值。',
      'settings.maxWidth': '最大宽度',
      'settings.maxHeight': '最大高度',
      'settings.maxArea': '最大面积',
      'settings.maxBytes': '最大文件',
      'settings.off': '不限',
      'settings.reset': '恢复内置默认',
      'settings.close': '关闭',
      'settings.saved': '已保存',
      'defaults.save': '覆盖此项默认值',
      'defaults.saved': '已设为默认',
      'action.download': '下载',
      'action.copy': '复制',
      'action.copying': '正在复制…',
      'action.copied': '已复制',
      'action.insert': '插入输入框',
      'error.noImages': '请先添加至少一张图片',
      'error.decode': '无法读取这张图片：',
      'error.encode': '编码失败，请重试',
      'error.copy': '复制失败，请检查剪贴板权限',
      'error.insert': '插入失败：当前输入框暂不接受图片',
      'ok.downloaded': '已保存到下载文件夹',
      'ok.inserted': '已插入输入框',
      'busy.working': '处理中…',
      'busy.replacing': '正在替换图片…',
      'unit.px': 'px',
      'unit.mb': 'MB',
      "list.title": "图片",
      "list.add": "添加图片",
      "list.replace": "替换图片",
      "list.captionLabel": "文本标注",
      "list.emptyHint": "添加多张图片，开始制作拼图",
      "preview.title": "预览",
      "preview.emptyHint": "添加图片后即可调整布局、添加标注，并导出为一张图片。",
      "preview.noSize": "等待添加图片",
      "tabs.layout": "布局",
      "tabs.text": "文字",
      "tabs.export": "导出设置",
      "options.titleLabel": "拼图参数",
      "section.arrangement": "图片排列",
      "section.spacing": "间距与圆角",
      "section.canvas": "画布",
      "section.title": "拼图标题",
      "section.captions": "文本标注",
      "section.file": "文件设置",
      "section.dimensions": "输出尺寸",
      "section.limits": "尺寸限制",
      "options.gridHint": "网格使用等大方形单元格，行列留空时自动排列。",
      "options.stripHint": "横向与纵向排列保留图片原始比例。",
      "options.captionHint": "在左侧图片列表中填写每张图片的标注。",
      "options.pngHint": "PNG 为无损格式，无需设置压缩质量。",
      "options.limitsHint": "超过限制时自动缩小，留空表示不限。",
      "settings.done": "完成",
      "defaults.hint": "点击参数旁的保存图标，可覆盖该项默认值",
      "ok.replaced": "已替换图片，标注和顺序已保留",
      'options.titleColor': '标题颜色',
      'options.captionColor': '标注颜色',
      "options.titleFont": "标题字体",
      "options.titleWeight": "标题字重",
      "options.captionFont": "标注字体",
      "options.captionWeight": "标注字重",
      "options.font.system": "系统默认",
      "options.font.sans": "无衬线",
      "options.font.yahei": "微软雅黑",
      "options.font.pingfang": "苹方",
      "options.font.noto": "思源黑体",
      "options.font.serif": "衬线",
      "options.font.song": "宋体",
      "options.font.kai": "楷体",
      "options.font.hei": "黑体",
      "options.font.georgia": "Georgia",
      "options.font.mono": "等宽",
      "options.weight.light": "细体",
      "options.weight.regular": "常规",
      "options.weight.medium": "中等",
      "options.weight.semibold": "半粗",
      "options.weight.bold": "加粗",
      "free.enter": "自由编辑",
      "free.exit": "退出自由编辑",
      "free.reset": "重置摆放",
      "free.hint": "拖动图片改位置 · 拖四角圆圈改大小 · 滚轮缩放 · 按住 Shift 锁定比例",
      "color.open": "打开颜色选择器",
      "color.picker": "选择颜色",
      "color.hex": "十六进制颜色值",
      "color.area": "饱和度与明度",
      "color.hue": "色相",
      "color.eyedropper": "从屏幕取色",
      "color.presets": "常用颜色",
      "guide.open": "使用指南",
      "guide.title": "使用指南",
      "guide.close": "关闭指南",
      "guide.add": "添加图片：点击左侧区域选择文件，或把图片拖进来，也可以直接按 Ctrl+V 粘贴。",
      "guide.reorder": "调整顺序：把缩略图拖到目标位置即可换序，也可以用缩略图上的上下箭头；自由编辑时框重叠，排在后面的图片盖在上面。",
      "guide.adjust": "单图微调：选中图片后拖右侧「缩放」滑块，或直接在预览里拖动这张图片。",
      "guide.edit": "裁剪与标注：选中图片后点画布右上角「裁剪」调取景范围，或点「图片标注」用画笔、方框、圆圈、箭头、线条、马赛克和模糊在这张图上画；两者都跟着图片导出。",
      "guide.free": "自由编辑：点预览右上角「自由编辑」，即可拖动图片改位置、拖四角圆圈改大小、滚轮缩放；「重置摆放」或改动排列方式会回到自动排列。",
      "guide.text": "文字：在「文字」页签里设置标题与标注的字号、字体、字重和对齐方式。",
      "guide.export": "导出：底部可以下载、复制到剪贴板或插入输入框，输出上限在左下角「默认设置」里调整。",
      "language.label": "界面语言",
      "language.auto": "跟随 DSH",
      "language.hint": "只影响拼图界面，不会改变 DSH 其他部分的语言。",
    }

    const zhHant = {
      'crop.enter': '裁剪', 'crop.reset': '恢復原圖範圍', 'crop.apply': '完成裁剪', 'crop.cancel': '取消', 'crop.hint': '拖曳邊框或控制點調整裁剪區域',
      'edit.annotate': '圖片標註', 'edit.move': '移動預覽', 'edit.mosaic': '馬賽克', 'edit.blur': '模糊', 'edit.pen': '畫筆', 'edit.rect': '方框', 'edit.ellipse': '圓圈', 'edit.arrow': '箭頭', 'edit.line': '線條', 'edit.color': '顏色', 'edit.width': '線寬', 'edit.undo': '復原', 'edit.cancel': '取消', 'edit.apply': '套用',
      'trigger.label': '拼圖',
      'trigger.title': '拼圖：上傳、貼上或拖放多張圖片，拼成一張',
      'dialog.title': '拼圖',
      'dialog.limit': '輸出上限可在左下角設定中調整',
      'dialog.subtitle': '排列、標註與匯出圖片',
      'dialog.close': '關閉',
      'dropzone.title': '點選新增或拖入圖片',
      'dropzone.hint': '支援直接貼上圖片',
      'list.empty': '尚無圖片',
      'list.clear': '清除所有圖片',
      'list.captionPlaceholder': '新增文字標註…',
      'list.up': '上移',
      'list.down': '下移',
      'list.remove': '移除',
      'list.zoom': '縮放',
      'list.reset': '重設這張圖片',
      'list.dragHint': '拖曳縮圖可排序',
      'preview.empty': '新增圖片後，這裡會顯示拼圖結果',
      'preview.zoomIn': '放大',
      'preview.zoomOut': '縮小',
      'preview.fit': '符合視窗',
      'preview.actual': '實際像素',
      'preview.prev': '上一張',
      'preview.next': '下一張',
      'preview.hint': '滾輪縮放 · 拖曳調整 · 按兩下符合視窗',
      'options.arrangement': '排列方式',
      'options.arrangement.grid': '網格',
      'options.arrangement.vertical': '縱向',
      'options.arrangement.horizontal': '橫向',
      'options.columns': '欄數',
      'options.rows': '列數',
      'options.auto': '自動',
      'options.gap': '儲存格間距',
      'options.padding': '外邊距',
      'options.radius': '圓角',
      'options.background': '背景色',
      'options.captionSize': '標註字級',
      'options.titleSize': '標題字級',
      'options.captionGap': '文字與圖片間距',
      'options.align': '文字對齊',
      'options.align.left': '靠左',
      'options.align.center': '置中',
      'options.align.right': '靠右',
      'options.title': '總標題',
      'options.titlePlaceholder': '新增拼圖標題（選填）',
      'options.format': '格式',
      'options.quality': '壓縮品質',
      'options.width': '輸出寬度',
      'options.widthPlaceholder': '自動調整',
      'settings.open': '預設設定',
      'settings.title': '預設設定',
      'settings.hint': '這裡儲存的值會成為下次開啟拼圖時的初始值。',
      'settings.maxWidth': '最大寬度',
      'settings.maxHeight': '最大高度',
      'settings.maxArea': '最大面積',
      'settings.maxBytes': '最大檔案大小',
      'settings.off': '不限',
      'settings.reset': '還原內建設定',
      'settings.close': '關閉',
      'settings.saved': '已儲存',
      'defaults.save': '覆寫此項預設值',
      'defaults.saved': '已設為預設',
      'action.download': '下載',
      'action.copy': '複製',
      'action.copying': '正在複製…',
      'action.copied': '已複製',
      'action.insert': '插入輸入框',
      'error.noImages': '請先新增至少一張圖片',
      'error.decode': '無法讀取這張圖片：',
      'error.encode': '編碼失敗，請重試',
      'error.copy': '複製失敗，請檢查剪貼簿權限',
      'error.insert': '插入失敗：目前輸入框暫時不接受圖片',
      'ok.downloaded': '已儲存到下載資料夾',
      'ok.inserted': '已插入輸入框',
      'busy.working': '處理中…',
      'busy.replacing': '正在替換圖片…',
      'unit.px': 'px',
      'unit.mb': 'MB',
      'list.title': '圖片',
      'list.add': '新增圖片',
      'list.replace': '替換圖片',
      'list.captionLabel': '文字標註',
      'list.emptyHint': '新增多張圖片，開始製作拼圖',
      'preview.title': '預覽',
      'preview.emptyHint': '新增圖片後即可調整版面、加入標註，並匯出成一張圖片。',
      'preview.noSize': '等待新增圖片',
      'tabs.layout': '版面',
      'tabs.text': '文字',
      'tabs.export': '匯出設定',
      'options.titleLabel': '拼圖參數',
      'section.arrangement': '圖片排列',
      'section.spacing': '間距與圓角',
      'section.canvas': '畫布',
      'section.title': '拼圖標題',
      'section.captions': '文字標註',
      'section.file': '檔案設定',
      'section.dimensions': '輸出尺寸',
      'section.limits': '尺寸限制',
      'options.gridHint': '網格使用等大的方形儲存格，欄與列留空時會自動排列。',
      'options.stripHint': '橫向與縱向排列會保留圖片的原始比例。',
      'options.captionHint': '在左側圖片清單中填寫每張圖片的標註。',
      'options.pngHint': 'PNG 為無損格式，無需設定壓縮品質。',
      'options.limitsHint': '超過限制時會自動縮小，留空表示不限。',
      'settings.done': '完成',
      'defaults.hint': '點選參數旁的儲存圖示，可覆寫該項預設值',
      'ok.replaced': '已替換圖片，標註與順序皆已保留',
      'options.titleColor': '標題顏色',
      'options.captionColor': '標註顏色',
      'options.titleFont': '標題字型',
      'options.titleWeight': '標題字重',
      'options.captionFont': '標註字型',
      'options.captionWeight': '標註字重',
      'options.font.system': '系統預設',
      'options.font.sans': '無襯線',
      'options.font.yahei': '微軟雅黑',
      'options.font.pingfang': '蘋方',
      'options.font.noto': '思源黑體',
      'options.font.serif': '襯線',
      'options.font.song': '宋體',
      'options.font.kai': '楷體',
      'options.font.hei': '黑體',
      'options.font.georgia': 'Georgia',
      'options.font.mono': '等寬',
      'options.weight.light': '細體',
      'options.weight.regular': '標準',
      'options.weight.medium': '中等',
      'options.weight.semibold': '半粗',
      'options.weight.bold': '粗體',
      'free.enter': '自由編輯',
      'free.exit': '退出自由編輯',
      'free.reset': '重設擺放',
      'free.hint': '拖曳圖片可改位置 · 拖曳四角圓圈可改大小 · 滾輪縮放 · 按住 Shift 鎖定比例',
      'color.open': '開啟顏色選擇器',
      'color.picker': '選擇顏色',
      'color.hex': '十六進位顏色值',
      'color.area': '飽和度與明度',
      'color.hue': '色相',
      'color.eyedropper': '從螢幕取色',
      'color.presets': '常用顏色',
      'guide.open': '使用指南',
      'guide.title': '使用指南',
      'guide.close': '關閉指南',
      'guide.add': '新增圖片：點選左側區域選擇檔案，或把圖片拖進來，也可以直接按 Ctrl+V 貼上。',
      'guide.reorder': '調整順序：把縮圖拖到目標位置即可換序，也可以用縮圖上的上下箭頭；自由編輯時畫框重疊，排在後面的圖片會蓋在上面。',
      'guide.adjust': '單張微調：選取圖片後拖曳右側「縮放」滑桿，或直接在預覽裡拖曳這張圖片。',
      'guide.edit': '裁剪與標註：選取圖片後點畫布右上角「裁剪」調取景範圍，或點「圖片標註」用畫筆、方框、圓圈、箭頭、線條、馬賽克和模糊在這張圖上畫；兩者都跟著圖片匯出。',
      'guide.free': '自由編輯：點選預覽右上角「自由編輯」，即可拖曳圖片改位置、拖曳四角圓圈改大小、滾輪縮放；「重設擺放」或變更排列方式會回到自動排列。',
      'guide.text': '文字：在「文字」分頁裡設定標題與標註的字級、字型、字重和對齊方式。',
      'guide.export': '匯出：底部可以下載、複製到剪貼簿或插入輸入框，輸出上限在左下角「預設設定」裡調整。',
      'language.label': '介面語言',
      'language.auto': '跟隨 DSH',
      'language.hint': '只影響拼圖介面，不會改變 DSH 其他部分的語言。',
    }

    const en = {
      'crop.enter': 'Crop', 'crop.reset': 'Reset crop', 'crop.apply': 'Apply crop', 'crop.cancel': 'Cancel', 'crop.hint': 'Drag the frame or handles to adjust the crop',
      'edit.annotate': 'Annotate image', 'edit.move': 'Move preview', 'edit.mosaic': 'Pixelate', 'edit.blur': 'Blur', 'edit.pen': 'Pen', 'edit.rect': 'Rectangle', 'edit.ellipse': 'Ellipse', 'edit.arrow': 'Arrow', 'edit.line': 'Line', 'edit.color': 'Color', 'edit.width': 'Stroke width', 'edit.undo': 'Undo', 'edit.cancel': 'Cancel', 'edit.apply': 'Apply',
      'trigger.label': 'Collage',
      'trigger.title': 'Collage: upload, paste, or drop several pictures into one',
      'dialog.title': 'Collage',
      'dialog.limit': 'Output limits live in the settings button at the bottom left',
      'dialog.subtitle': 'Arrange, caption, and export images',
      'dialog.close': 'Close',
      'dropzone.title': 'Click to add or drop images',
      'dropzone.hint': 'You can paste images here too',
      'list.empty': 'No images yet',
      'list.clear': 'Clear all images',
      'list.captionPlaceholder': 'Add a caption…',
      'list.up': 'Move up',
      'list.down': 'Move down',
      'list.remove': 'Remove',
      'list.zoom': 'Zoom',
      'list.reset': 'Reset this image',
      'list.dragHint': 'Drag a thumbnail to reorder',
      'preview.empty': 'Add images to see the collage here',
      'preview.zoomIn': 'Zoom in',
      'preview.zoomOut': 'Zoom out',
      'preview.fit': 'Fit',
      'preview.actual': 'Actual pixels',
      'preview.prev': 'Previous',
      'preview.next': 'Next',
      'preview.hint': 'Scroll to zoom · drag to adjust · double-click to fit',
      'options.arrangement': 'Arrangement',
      'options.arrangement.grid': 'Grid',
      'options.arrangement.vertical': 'Vertical',
      'options.arrangement.horizontal': 'Horizontal',
      'options.columns': 'Columns',
      'options.rows': 'Rows',
      'options.auto': 'Auto',
      'options.gap': 'Cell gap',
      'options.padding': 'Outer margin',
      'options.radius': 'Corner radius',
      'options.background': 'Background',
      'options.captionSize': 'Caption size',
      'options.titleSize': 'Title size',
      'options.captionGap': 'Text to image',
      'options.align': 'Text align',
      'options.align.left': 'Left',
      'options.align.center': 'Center',
      'options.align.right': 'Right',
      'options.title': 'Title',
      'options.titlePlaceholder': 'Text above the whole collage (optional)',
      'options.format': 'Format',
      'options.quality': 'Quality',
      'options.width': 'Output width',
      'options.widthPlaceholder': 'Auto',
      'settings.open': 'Default settings',
      'settings.title': 'Default settings',
      'settings.hint': 'Saved values become the starting point the next time you open the collage.',
      'settings.maxWidth': 'Max width',
      'settings.maxHeight': 'Max height',
      'settings.maxArea': 'Max area',
      'settings.maxBytes': 'Max file size',
      'settings.off': 'No limit',
      'settings.reset': 'Reset to built-in',
      'settings.close': 'Close',
      'settings.saved': 'Saved',
      'defaults.save': 'Save this value as the default',
      'defaults.saved': 'Saved as default',
      'action.download': 'Download',
      'action.copy': 'Copy',
      'action.copying': 'Copying…',
      'action.copied': 'Copied',
      'action.insert': 'Insert into composer',
      'error.noImages': 'Add at least one image first',
      'error.decode': 'Could not read this image: ',
      'error.encode': 'Encoding failed; try again',
      'error.copy': 'Copy failed; check the clipboard permission',
      'error.insert': 'Insert failed: the composer does not accept images right now',
      'ok.downloaded': 'Saved to the download folder',
      'ok.inserted': 'Inserted into the composer',
      'busy.working': 'Working…',
      'busy.replacing': 'Replacing image…',
      'unit.px': 'px',
      'unit.mb': 'MB',
      "list.title": "Images",
      "list.add": "Add images",
      "list.replace": "Replace image",
      "list.captionLabel": "Text caption",
      "list.emptyHint": "Add a few images to start your collage",
      "preview.title": "Preview",
      "preview.emptyHint": "Add images to arrange them, write captions, and export a single picture.",
      "preview.noSize": "Add images to see output size",
      "tabs.layout": "Layout",
      "tabs.text": "Text",
      "tabs.export": "Export settings",
      "options.titleLabel": "Collage options",
      "section.arrangement": "Image arrangement",
      "section.spacing": "Spacing and corners",
      "section.canvas": "Canvas",
      "section.title": "Collage title",
      "section.captions": "Text captions",
      "section.file": "File settings",
      "section.dimensions": "Output size",
      "section.limits": "Size limits",
      "options.gridHint": "Grid uses equal square cells. Leave rows and columns empty for an automatic layout.",
      "options.stripHint": "Horizontal and vertical layouts preserve each image’s aspect ratio.",
      "options.captionHint": "Write a caption for each image in the image list.",
      "options.pngHint": "PNG is lossless and does not use a quality setting.",
      "options.limitsHint": "Large outputs scale down to fit. Leave empty for no limit.",
      "settings.done": "Done",
      "defaults.hint": "Use the save icon beside a setting to make it the default",
      "ok.replaced": "Image replaced. Caption and position kept.",
      "options.titleColor": "Title colour",
      "options.captionColor": "Caption colour",
      "options.titleFont": "Title font",
      "options.titleWeight": "Title weight",
      "options.captionFont": "Caption font",
      "options.captionWeight": "Caption weight",
      "options.font.system": "System default",
      "options.font.sans": "Sans serif",
      "options.font.yahei": "Microsoft YaHei",
      "options.font.pingfang": "PingFang",
      "options.font.noto": "Noto Sans",
      "options.font.serif": "Serif",
      "options.font.song": "SimSun",
      "options.font.kai": "KaiTi",
      "options.font.hei": "SimHei",
      "options.font.georgia": "Georgia",
      "options.font.mono": "Monospace",
      "options.weight.light": "Light",
      "options.weight.regular": "Regular",
      "options.weight.medium": "Medium",
      "options.weight.semibold": "Semibold",
      "options.weight.bold": "Bold",
      "free.enter": "Free edit",
      "free.exit": "Exit free edit",
      "free.reset": "Reset placement",
      "free.hint": "Drag to move · drag a corner circle to resize · scroll to zoom · hold Shift to keep the ratio",
      "color.open": "Open the colour picker",
      "color.picker": "Choose a colour",
      "color.hex": "Hex colour value",
      "color.area": "Saturation and brightness",
      "color.hue": "Hue",
      "color.eyedropper": "Pick a colour from the screen",
      "color.presets": "Common colours",
      "guide.open": "Guide",
      "guide.title": "How to use the collage",
      "guide.close": "Close the guide",
      "guide.add": "Add images: click the left panel to choose files, drop images onto the dialog, or press Ctrl+V to paste.",
      "guide.reorder": "Reorder: drag a thumbnail onto another position, or use the up and down arrows on it. When free-edit frames overlap, the image further down the list covers the ones above it.",
      "guide.adjust": "Tune one image: select it and drag the Zoom slider, or drag that image inside the preview.",
      "guide.edit": "Crop and annotate: with an image selected, Crop at the top right of the canvas sets its framing, and Annotate image draws on it with a pen, rectangle, ellipse, arrow, line, pixelate, or blur brush. Both follow the image into the export.",
      "guide.free": "Free edit: use the button at the top right of the preview to drag images, resize one by a corner circle, and zoom it with the wheel. Reset placement, or any change to the arrangement, returns to the automatic layout.",
      "guide.text": "Text: the Text tab sets the size, family, weight, and alignment of the title and the captions.",
      "guide.export": "Export: download, copy, or insert into the composer from the footer; output limits live in Default settings at the bottom left.",
      "language.label": "Interface language",
      "language.auto": "Follow DSH",
      "language.hint": "Affects the collage only; the rest of DSH keeps its own language.",
    }

    /**
     * Languages the editor can draw its own copy from. `auto` defers to the DSH
     * locale; the other three pin this editor regardless of the DSH choice. The
     * `auto` entry names a dictionary key because "follow DSH" reads differently
     * in each language, while a language always names itself.
     */
    const LANGUAGES = [
      { value: 'auto', key: 'language.auto' },
      { value: 'zh', label: '简体中文' },
      { value: 'zh-Hant', label: '繁體中文' },
      { value: 'en', label: 'English' },
    ]

    /** Dictionaries each explicit choice reads, in fallback order. */
    const DICTIONARIES = { zh: [zh, en], 'zh-Hant': [zhHant, zh, en], en: [en] }

    const CSS = `
.dim-trigger{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;height:28px;padding:0 10px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;cursor:pointer}
.dim-trigger svg,.dim-dialog svg{display:block;flex:none}
.dim-trigger:hover{background:var(--dsw-alias-interactive-bg-hover-solid);color:var(--dsw-alias-label-primary)}
/* The mask stops below the window's own top strip — the Windows caption row and
   its application/edit menu — the way the built-in dialogs do, so the title bar
   stays visible and usable while the editor is open. --dsh-frame-chrome-top and
   --dsh-frame-overlay-top are published by the layout (caption height plus the
   panel's own clearance on Windows, the traffic-light strip on macOS) and
   inherit into this portal because they are declared on the root element. */
.dim-backdrop{--dim-chrome-top:var(--dsh-frame-chrome-top,0px);--dim-clear-top:max(var(--dim-chrome-top),var(--dsh-frame-overlay-top,0px));position:fixed;inset:var(--dim-chrome-top) 0 0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;padding-top:max(16px,calc(var(--dim-clear-top) - var(--dim-chrome-top)));background:var(--dsw-alias-bg-mask-3)}
.dim-backdrop.dim-closing{pointer-events:none}
.dim-dialog{--dim-focus:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));position:relative;display:flex;flex-direction:column;width:min(1360px,100%);height:min(780px,calc(100dvh - var(--dim-clear-top,0px) - 32px));min-height:0;border:0;border-radius:16px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent);overflow:hidden;font-family:var(--dsw-font-family,inherit);font-size:13px;line-height:1.5;isolation:isolate}
.dim-dialog *{box-sizing:border-box}
.dim-dialog:focus{outline:none}
.dim-dialog button,.dim-dialog input,.dim-dialog select{font-family:inherit}
.dim-dialog button{touch-action:manipulation}
.dim-trigger:focus-visible,.dim-dialog :is(button,[role="button"],[role="slider"],summary):focus-visible{outline:2px solid var(--dim-focus,var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary)));outline-offset:2px}
.dim-header{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:none;min-height:66px}
.dim-crop-overlay{position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--dsw-alias-bg-layer-2);touch-action:none;cursor:default}
.dim-crop-image{display:block;max-width:calc(100% - 40px);max-height:calc(100% - 40px);object-fit:contain;pointer-events:none;user-select:none}
.dim-crop-bounds{position:absolute;overflow:hidden;touch-action:none}
.dim-crop-frame{position:absolute;border:1px solid white;box-shadow:0 0 0 9999px rgba(0,0,0,.58);cursor:move;touch-action:none}
.dim-crop-handle{position:absolute;width:16px;height:16px;transform:translate(-50%,-50%);background:transparent;touch-action:none}
.dim-crop-handle:after{content:'';position:absolute;inset:3px;border:2px solid white;filter:drop-shadow(0 0 1px #222)}
.dim-crop-handle-nw{left:0;top:0;cursor:nwse-resize}.dim-crop-handle-ne{left:100%;top:0;cursor:nesw-resize}.dim-crop-handle-sw{left:0;top:100%;cursor:nesw-resize}.dim-crop-handle-se{left:100%;top:100%;cursor:nwse-resize}
.dim-crop-handle-n{left:50%;top:0;cursor:ns-resize}.dim-crop-handle-s{left:50%;top:100%;cursor:ns-resize}.dim-crop-handle-w{left:0;top:50%;cursor:ew-resize}.dim-crop-handle-e{left:100%;top:50%;cursor:ew-resize}
.dim-crop-actions{position:absolute;top:10px;right:10px;z-index:4;display:flex;gap:6px}
.dim-crop-tip{position:absolute;left:10px;bottom:10px;z-index:4;padding:5px 9px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:11px}
.dim-header-mark{display:grid;place-items:center;width:32px;height:32px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;color:var(--dsw-alias-label-primary)}
.dim-title{margin:0;font-size:16px;font-weight:600;line-height:24px;letter-spacing:.01em}
.dim-limit{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.dim-close{margin-left:auto;flex:none}
.dim-main{display:grid;grid-template-columns:272px minmax(0,1fr) 288px;min-height:0;flex:1;overflow:hidden}
.dim-left{display:flex;flex-direction:column;gap:14px;padding:18px 14px;border-right:1px solid var(--dsw-alias-border-l1);overflow-y:auto;min-height:0;min-width:0}
/* The panels still scroll, but the platform bar — a dark slab that reads as
   chrome, not content — is replaced by a quiet hairline thumb. The defaults
   sheet hides its bar outright, because it opens over the canvas. */
.dim-left,.dim-options,.dim-list{scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l4) transparent}
.dim-left::-webkit-scrollbar,.dim-options::-webkit-scrollbar,.dim-list::-webkit-scrollbar{width:9px;height:9px}
.dim-left::-webkit-scrollbar-track,.dim-options::-webkit-scrollbar-track,.dim-list::-webkit-scrollbar-track{background:transparent}
.dim-left::-webkit-scrollbar-thumb,.dim-options::-webkit-scrollbar-thumb,.dim-list::-webkit-scrollbar-thumb{border:3px solid transparent;border-radius:999px;background-color:var(--dsw-alias-border-l4);background-clip:padding-box}
.dim-panel-heading{display:flex;align-items:center;gap:8px;min-height:24px}
.dim-panel-title{margin:0;font-size:13px;font-weight:600}
.dim-count{display:grid;place-items:center;min-width:22px;height:20px;padding:0 5px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums}
.dim-panel-heading .dim-icon-btn{margin-left:auto}
.dim-dropzone{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:15px 10px;border-radius:10px;border:1px dashed var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);text-align:left;cursor:pointer;flex:none}
.dim-dropzone:hover,.dim-dropzone-active{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-interactive-bg-hover-solid)}
.dim-dropzone-copy{display:flex;flex-direction:column;gap:3px;min-width:0}
.dim-dropzone-title{font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dim-dropzone-hint,.dim-list-hint{font-size:11px;color:var(--dsw-alias-label-secondary)}
.dim-list-hint{margin:-4px 0 0;line-height:18px}
.dim-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.dim-item{display:grid;grid-template-columns:60px minmax(0,1fr);gap:9px;padding:10px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);cursor:default;min-width:0;user-select:none;-webkit-user-select:none}
.dim-item.dim-selected{border-color:var(--dsw-alias-border-selected,var(--dsw-alias-state-business-primary));background:var(--dsw-alias-bg-layer-2)}
.dim-item.dim-dragging{opacity:.45}
.dim-item.dim-drop-target{border-color:var(--dsw-alias-state-business-primary);border-style:dashed}
.dim-thumb-wrap{position:relative;width:60px;height:72px;border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-base);cursor:grab;flex:none;border:1px solid var(--dsw-alias-border-l1)}
.dim-thumb-wrap:active{cursor:grabbing}
.dim-thumb{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none;-webkit-user-drag:none}
.dim-dialog .dim-replace{position:absolute;right:3px;bottom:3px;width:25px;height:25px;border-radius:6px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel);color:var(--dsw-alias-label-primary)}
.dim-thumb-loading{position:absolute;inset:0;display:grid;place-items:center;background:var(--dsw-alias-bg-mask-drop);color:var(--dsw-alias-label-primary);pointer-events:none}
.dim-item-body{min-width:0;display:flex;flex-direction:column;gap:6px}
.dim-item-name{font-size:11px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:17px}
.dim-item-size{font-size:10px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dim-item .dim-input{height:30px;padding:0 7px;font-size:11px;user-select:text;-webkit-user-select:text}
.dim-item-bottom{grid-column:1/-1;display:flex;align-items:center;gap:7px;min-width:0}
.dim-item-bottom>.dim-slider{flex:1;min-width:0}
.dim-item-actions{display:flex;align-items:center;gap:2px;margin-left:auto;flex:none}
.dim-icon-btn{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;border-radius:7px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dim-icon-btn:hover:not(:disabled){color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-solid)}
.dim-icon-btn:disabled{opacity:.35;cursor:default}
.dim-icon-btn.dim-danger:hover{color:var(--dsw-alias-state-error-primary)}
.dim-right{display:flex;flex-direction:column;gap:12px;padding:18px;min-height:0;min-width:0;background:var(--dsw-alias-bg-base)}
.dim-preview-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:none;min-height:28px}
.dim-preview-controls{display:flex;align-items:center;gap:3px}
.dim-tool{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;min-width:28px;padding:0 7px;border-radius:7px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1;cursor:pointer}
.dim-tool:hover:not(:disabled){color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-solid)}
.dim-tool:disabled{opacity:.35;cursor:default}
.dim-zoomlabel{min-width:42px;text-align:center;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dim-tool-divider{width:1px;height:14px;background:var(--dsw-alias-border-l2);margin:0 5px}
.dim-preview{flex:1;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background-color:var(--dsw-alias-bg-layer-2);background-image:radial-gradient(var(--dsw-alias-border-l2) .75px,transparent .75px);background-size:16px 16px;min-height:180px;touch-action:none;cursor:grab}
.dim-preview.dim-panning{cursor:grabbing}
.dim-canvas{position:absolute;left:0;top:0;display:block;max-width:none;max-height:none;transform-origin:0 0;box-shadow:var(--dsw-elevation-panel);will-change:transform}
.dim-preview-empty{display:flex;flex-direction:column;align-items:center;gap:12px;padding:24px;max-width:320px;text-align:center;color:var(--dsw-alias-label-secondary);cursor:default}
.dim-empty-glyph{display:grid;place-items:center;width:52px;height:52px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1)}
.dim-preview-empty strong{font-size:14px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dim-preview-empty p{margin:0;font-size:12px;line-height:20px}
.dim-stats{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--dsw-alias-label-secondary);flex:none;min-height:18px;font-size:11px}
.dim-dimensions{white-space:nowrap;font-variant-numeric:tabular-nums}
.dim-preview-hint{font-size:10px;text-align:right}
.dim-preview.dim-free{cursor:default}
.dim-annotate-layer{position:absolute;inset:0;z-index:3;touch-action:none;cursor:crosshair}.dim-annotate-bar{position:absolute;left:10px;bottom:10px;right:10px;z-index:5;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-panel)}
.dim-annotate-field{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-size:12px;color:var(--dsw-alias-label-secondary)}.dim-annotate-width{width:64px;height:28px;box-sizing:border-box;padding:0 5px 0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;outline:none}.dim-annotate-width:focus{border-color:var(--dsw-alias-label-secondary)}
.dim-free-actions{position:absolute;top:10px;right:10px;z-index:2;display:flex;align-items:center;gap:6px}
.dim-free-btn{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 88%,transparent);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;box-shadow:var(--dsw-elevation-panel)}
.dim-free-btn:hover{color:var(--dsw-alias-label-primary)}
.dim-free-btn[aria-pressed="true"]{background:var(--dsw-alias-label-primary);border-color:transparent;color:var(--dsw-alias-bg-layer-1)}
.dim-free-layer{position:absolute;inset:0;z-index:1;pointer-events:none}
.dim-free-frame{position:absolute;border:1.5px solid var(--dsw-alias-state-business-primary);border-radius:2px;pointer-events:none}
.dim-free-handle{position:absolute;width:13px;height:13px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid var(--dsw-alias-state-business-primary);background:var(--dsw-alias-bg-layer-1);pointer-events:auto;touch-action:none;box-shadow:var(--dsw-elevation-stroke)}
.dim-free-handle-nw{left:0;top:0;cursor:nwse-resize}
.dim-free-handle-ne{left:100%;top:0;cursor:nesw-resize}
.dim-free-handle-sw{left:0;top:100%;cursor:nesw-resize}
.dim-free-handle-se{left:100%;top:100%;cursor:nwse-resize}
.dim-free-tip{position:absolute;left:10px;bottom:10px;z-index:2;max-width:calc(100% - 20px);padding:5px 9px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 92%,transparent);box-shadow:var(--dsw-elevation-panel);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;pointer-events:none}
.dim-inspector{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--dsw-alias-border-l1)}
.dim-tabs{margin:16px 16px 0}
.dim-subsection{position:relative;display:flex;align-items:stretch;padding:3px;border-radius:10px;background:var(--dsw-alias-interactive-bg-hover);flex:none;min-width:0}
.dim-subsection-thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px) / var(--dim-subsection-count,1));border-radius:7px;background:var(--dsw-alias-bg-layer-3);box-shadow:var(--dsw-elevation-panel);transform:translateX(calc(var(--dim-subsection-index,0) * 100%));pointer-events:none}
.dim-subsection-item{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:6px;flex:1 1 0;height:30px;min-width:0;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer}
.dim-subsection-item>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.dim-subsection-item:hover{color:var(--dsw-alias-label-primary)}
.dim-subsection-item[aria-selected="true"],.dim-subsection-item[aria-pressed="true"]{color:var(--dsw-alias-label-primary);font-weight:500}
.dim-subsection-item:focus-visible{outline:2px solid var(--dim-focus);outline-offset:-2px}
.dim-options{display:flex;flex-direction:column;gap:22px;padding:20px 18px;overflow-y:auto;min-height:0}
.dim-option-section{display:flex;flex-direction:column;gap:14px;min-width:0}
.dim-section-title{margin:0;font-size:12px;font-weight:600;line-height:18px}
.dim-section-hint{margin:-6px 0 0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px}
.dim-fields-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dim-field{display:flex;flex-direction:column;gap:7px;min-width:0}
.dim-field-head{display:flex;align-items:center;gap:6px;min-height:20px;min-width:0}
.dim-field-label{font-size:12px;color:var(--dsw-alias-label-secondary);flex:1;min-width:0}
.dim-save-default{display:grid;place-items:center;flex:none;width:24px;height:24px;margin:-2px 0;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dim-save-default:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-solid)}
.dim-save-default.dim-default-saved{color:var(--dsw-alias-state-success-primary)}
.dim-input,.dim-select{width:100%;height:34px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;min-width:0;outline:none}
.dim-input::placeholder{color:var(--dsw-alias-label-secondary)}
.dim-input:focus{border-color:var(--dim-focus);box-shadow:0 0 0 2px color-mix(in srgb,var(--dim-focus) 15%,transparent)}
.dim-color-control{display:flex;align-items:center;gap:9px;width:100%;height:34px;padding:4px 10px 4px 5px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer;min-width:0}
.dim-color-control:hover{border-color:var(--dsw-alias-border-l1)}
.dim-color-control[aria-expanded="true"]{border-color:var(--dim-focus);box-shadow:0 0 0 2px color-mix(in srgb,var(--dim-focus) 15%,transparent)}
.dim-color-swatch{flex:none;width:20px;height:20px;border-radius:5px;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4)}
.dim-color-hex{font-variant-numeric:tabular-nums;letter-spacing:.04em;overflow:hidden;text-overflow:ellipsis}
/* A listbox trigger is a button, so it needs the flex box the native select
   never had: the value takes the room, the chevron keeps its own. */
.dim-select{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 9px 0 10px;text-align:left;cursor:pointer;font:inherit;font-size:12px;line-height:1;appearance:none}
.dim-select:hover{border-color:var(--dsw-alias-border-l4)}
.dim-select[aria-expanded="true"]{border-color:var(--dsw-alias-state-business-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,transparent)}
.dim-select-value{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dim-select-chevron{display:grid;place-items:center;flex:none;color:var(--dsw-alias-label-secondary)}
.dim-menu{--dim-focus:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));box-sizing:border-box;position:fixed;z-index:2147483100;display:flex;flex-direction:column;gap:1px;max-height:min(420px,62dvh);overflow-y:auto;overscroll-behavior:contain;padding:5px;border-radius:11px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent);font-family:var(--dsw-font-family,inherit);font-size:12px;line-height:1.35;isolation:isolate;scrollbar-width:none}
.dim-menu::-webkit-scrollbar{display:none}
.dim-menu *{box-sizing:border-box}
.dim-menu-item{display:flex;align-items:center;gap:10px;width:100%;height:32px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;font-size:12px;text-align:left;cursor:pointer;white-space:nowrap}
.dim-menu-item[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover)}
.dim-menu-item[aria-selected="true"]{color:var(--dsw-alias-state-business-primary);font-weight:500}
.dim-menu-item:focus-visible{outline:2px solid var(--dim-focus);outline-offset:-2px}
.dim-menu-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.dim-menu-check{display:grid;place-items:center;flex:none;width:14px;height:14px;color:var(--dsw-alias-state-business-primary);opacity:0;transform:scale(.6)}
.dim-menu-item[aria-selected="true"] .dim-menu-check{opacity:1;transform:none}
/* The colour panel follows Ant Design 5's ColorPicker: a borderless
   saturation/brightness palette with the hue rail standing against its right
   edge, then a row of current-colour plate + hex entry, then the presets. The
   reference also carries an alpha rail; this editor's colours are opaque, so
   the palette has one rail instead of two. */
.dim-picker{--dim-focus:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));box-sizing:border-box;position:fixed;z-index:2147483200;display:flex;flex-direction:column;gap:10px;width:252px;padding:12px;border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent);font-family:var(--dsw-font-family,inherit);font-size:12px;line-height:1.5;isolation:isolate}
.dim-picker *{box-sizing:border-box}
.dim-picker :is(button,input,[role="slider"]):focus-visible{outline:2px solid var(--dim-focus);outline-offset:2px}
.dim-picker-body{display:flex;gap:10px}
.dim-picker-area{position:relative;flex:1;min-width:0;height:172px;border-radius:4px;touch-action:none;cursor:crosshair;background-image:linear-gradient(to top,#000,rgba(0,0,0,0)),linear-gradient(to right,#fff,rgba(255,255,255,0))}
.dim-picker-dot{position:absolute;left:calc(6px + var(--dim-picker-s,0) * (100% - 12px));top:calc(6px + var(--dim-picker-v,0) * (100% - 12px));width:12px;height:12px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.38),0 1px 4px rgba(0,0,0,.34);pointer-events:none}
.dim-picker-rail{position:relative;flex:none;width:10px;border-radius:5px;touch-action:none;cursor:ns-resize;background:linear-gradient(to bottom,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)}
.dim-picker-knob{position:absolute;left:50%;top:calc(5px + var(--dim-picker-h,0) * (100% - 10px));width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;border:1px solid rgba(0,0,0,.22);box-shadow:0 1px 3px rgba(0,0,0,.32);pointer-events:none}
.dim-picker-foot{display:flex;align-items:center;gap:8px}
.dim-picker-preview{flex:none;width:22px;height:22px;border-radius:5px;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4)}
.dim-picker-hex{flex:none;width:78px;height:28px;padding:0 8px;border-radius:5px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:12px;letter-spacing:.02em;text-transform:uppercase;outline:none}
.dim-picker-hex:focus{border-color:var(--dim-focus);box-shadow:0 0 0 2px color-mix(in srgb,var(--dim-focus) 15%,transparent)}
.dim-picker-presets{display:flex;flex-direction:column;gap:8px}
.dim-picker-label{color:var(--dsw-alias-label-secondary);font-size:11px}
.dim-picker-swatches{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;justify-items:start}
.dim-picker-swatch{width:18px;height:18px;padding:0;border:0;border-radius:50%;cursor:pointer;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4)}
.dim-picker-swatch:hover{transform:scale(1.16)}
.dim-picker-swatch[aria-pressed="true"]{box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4),0 0 0 2px var(--dsw-alias-bg-layer-1),0 0 0 4px color-mix(in srgb,var(--dsw-alias-label-primary) 40%,transparent)}
.dim-slider{display:flex;align-items:center;gap:12px;min-height:30px;min-width:0}
.dim-slider-rail{position:relative;display:flex;align-items:center;flex:1;height:28px;min-width:32px;cursor:pointer;touch-action:none;border-radius:6px;user-select:none}
.dim-slider-track{position:absolute;inset:12px 0;height:4px;border-radius:999px;corner-shape:round;background:var(--dsw-alias-border-l2);pointer-events:none}
.dim-slider-fill{display:block;height:100%;border-radius:inherit;background:var(--dsw-alias-label-primary)}
.dim-slider-thumb{position:absolute;left:var(--dim-slider-progress);top:50%;width:12px;height:12px;border:2px solid var(--dsw-alias-label-primary);border-radius:50%;corner-shape:round;background:var(--dsw-alias-bg-layer-1);transform:translate(-50%,-50%);pointer-events:none}
.dim-slider-rail:hover .dim-slider-thumb,.dim-slider-rail:focus-visible .dim-slider-thumb{box-shadow:0 0 0 4px color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.dim-slider-value{display:flex;align-items:center;justify-content:flex-end;gap:3px;flex:none;min-width:49px;height:28px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);font-size:10px;font-variant-numeric:tabular-nums}
.dim-slider-number{width:3ch;min-width:0;padding:0;border:0;outline:0;background:transparent;color:var(--dsw-alias-label-primary);text-align:right;font:inherit;font-size:11px;font-variant-numeric:tabular-nums;appearance:textfield}
.dim-slider-number::-webkit-inner-spin-button,.dim-slider-number::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.dim-slider-value:focus-within{border-color:var(--dim-focus);outline:2px solid color-mix(in srgb,var(--dim-focus) 15%,transparent)}
.dim-slider[aria-disabled="true"]{opacity:.4}
.dim-slider[aria-disabled="true"] .dim-slider-rail{cursor:default}
.dim-item-bottom .dim-slider{gap:8px}
.dim-item-bottom .dim-slider-value{min-width:46px;padding:0 4px}
.dim-footer{display:flex;align-items:center;gap:16px;padding:14px 20px;border-top:1px solid var(--dsw-alias-border-l1);flex:none;min-height:66px}
.dim-footer-tools{display:flex;align-items:center;gap:2px;flex:none;margin-left:-8px}
.dim-settings-btn{display:inline-flex;align-items:center;gap:7px;flex:none;height:32px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer}
.dim-settings-btn:hover,.dim-settings-btn[aria-expanded="true"]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover-solid)}
.dim-footer-hint{color:var(--dsw-alias-label-secondary);font-size:11px}
/* A result floats on its own layer instead of living in the footer line, so a
   finished download never pushes the actions around. Layer order inside the
   dialog: content, then the sheets (5), then this pill (6); the two popovers
   that portal to the body sit above the whole dialog (…100 and …200). */
.dim-toast-layer{position:absolute;left:0;right:0;bottom:0;z-index:6;display:flex;justify-content:center;padding:0 16px 104px;pointer-events:none}
.dim-toast{display:inline-flex;align-items:center;gap:8px;max-width:min(480px,100%);padding:8px 15px 8px 12px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 96%,transparent);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;backdrop-filter:blur(10px)}
.dim-toast-icon{display:grid;place-items:center;flex:none;width:18px;height:18px}
.dim-toast-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dim-toast-detail{flex:none;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dim-toast-ok .dim-toast-icon{color:var(--dsw-alias-state-success-primary)}
.dim-toast-ok .dim-toast-text{color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 72%,var(--dsw-alias-label-primary))}
.dim-toast-error .dim-toast-icon{color:var(--dsw-alias-state-error-primary)}
.dim-toast-error .dim-toast-text{color:var(--dsw-alias-state-error-primary)}
.dim-toast-info .dim-toast-icon{color:var(--dsw-alias-label-secondary)}
.dim-actions{margin-left:auto;display:flex;gap:8px;flex:none}
.dim-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;padding:0 13px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;font-weight:500;cursor:pointer}
.dim-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid)}
.dim-btn:disabled{opacity:.4;cursor:default}
.dim-btn-primary{background:var(--dsw-alias-label-primary);border-color:transparent;color:var(--dsw-alias-bg-layer-1)}
.dim-btn-primary:hover:not(:disabled){background:var(--dsw-alias-label-secondary)}
/* The copy button reports its own result. A solid fill could not carry that:
   the generic hover rule repainted the surface and left the white label in
   place, so the text vanished exactly while the pointer was on it. The state
   now tints the button and mixes its own ink, which stays readable in both
   themes and keeps the button's shape. The wave element is the echo the pop
   sends out; it sits under the label in DOM order, so it never covers the text. */
.dim-btn-copy{position:relative}
.dim-btn-copy>svg,.dim-btn-copy .dim-btn-label{position:relative}
.dim-btn-copy[data-state="busy"]{color:var(--dsw-alias-label-secondary)}
.dim-btn-copy[data-state="ok"],.dim-btn-copy[data-state="error"]{--dim-copy-ink:var(--dsw-alias-state-success-primary);opacity:1;background:color-mix(in srgb,var(--dim-copy-ink) 12%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dim-copy-ink) 34%,transparent);color:color-mix(in srgb,var(--dim-copy-ink) 74%,var(--dsw-alias-label-primary))}
.dim-btn-copy[data-state="error"]{--dim-copy-ink:var(--dsw-alias-state-error-primary)}
.dim-btn-copy[data-state="ok"]:hover:not(:disabled),.dim-btn-copy[data-state="error"]:hover:not(:disabled){background:color-mix(in srgb,var(--dim-copy-ink) 19%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dim-copy-ink) 48%,transparent);color:color-mix(in srgb,var(--dim-copy-ink) 74%,var(--dsw-alias-label-primary))}
.dim-btn-wave{position:absolute;inset:0;border-radius:inherit;border:2px solid currentColor;opacity:0;pointer-events:none;will-change:transform,opacity}
.dim-btn-wave-2{border-width:1.5px}
/* A sheet is a fixed header, a scrolling body, and (for the defaults) a fixed
   footer. The body hides its scrollbar and fades its last 14 px instead, so the
   panel keeps one clean edge in both themes; the shadow lives on the section,
   never on the scrolling part, which is what a mask would have clipped. */
.dim-sheet{position:absolute;left:16px;bottom:72px;z-index:5;display:flex;flex-direction:column;width:min(400px,calc(100% - 32px));max-height:min(72dvh,600px);overflow:hidden;border-radius:12px;border:0;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-prominent)}
.dim-sheet.dim-closing{pointer-events:none}
.dim-sheet-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 20px 20px;scrollbar-width:none;-ms-overflow-style:none;-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 14px),transparent);mask-image:linear-gradient(to bottom,#000 calc(100% - 14px),transparent)}
.dim-sheet-body::-webkit-scrollbar{display:none}
.dim-sheet-head{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding:20px 20px 0;flex:none}
.dim-sheet-title{font-size:14px;font-weight:600;margin:0;flex:1}
.dim-sheet-hint{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:20px;margin:0 0 18px}
.dim-sheet-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
/* The language choice governs the whole sheet, so it sits above the grid's
   paired fields and spans both columns. */
.dim-sheet-language{grid-column:1/-1;display:flex;flex-direction:column;gap:5px;min-width:0}
.dim-sheet-language-hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:17px}
.dim-sheet-foot{display:flex;justify-content:space-between;gap:8px;flex:none;border-top:1px solid var(--dsw-alias-border-l1);padding:16px 20px}
.dim-sheet-guide{width:min(460px,calc(100% - 32px))}
.dim-guide-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.dim-guide-list li{display:flex;gap:9px;font-size:12px;line-height:19px;color:var(--dsw-alias-label-secondary)}
.dim-guide-list li::before{content:'';flex:none;width:5px;height:5px;margin-top:7px;border-radius:50%;background:var(--dsw-alias-label-primary)}
.dim-guide-list strong{flex:none;white-space:nowrap;color:var(--dsw-alias-label-primary);font-weight:600}
@media (max-width:1100px){.dim-main{grid-template-columns:244px minmax(0,1fr) 264px}.dim-left{padding:16px 12px}.dim-options{padding:18px 16px}.dim-right{padding:16px 12px}.dim-preview-hint{display:none}.dim-item{padding:8px;gap:8px;grid-template-columns:52px minmax(0,1fr)}.dim-thumb-wrap{width:52px;height:68px}.dim-item-actions{gap:0}.dim-item-actions .dim-icon-btn{width:24px}}
@media (max-width:900px){.dim-main{grid-template-columns:238px minmax(0,1fr);grid-template-rows:minmax(220px,1fr) auto;overflow-y:auto}.dim-inspector{grid-column:1/-1;border-left:0;border-top:1px solid var(--dsw-alias-border-l1);max-height:280px}.dim-tabs{max-width:320px;margin-top:12px}.dim-options{padding:16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}.dim-option-section{gap:12px}.dim-right{min-height:240px}.dim-footer-hint{display:none}}
@media (max-width:600px){.dim-backdrop{padding:8px;padding-top:max(8px,calc(var(--dim-clear-top) - var(--dim-chrome-top)))}.dim-dialog{height:calc(100dvh - var(--dim-clear-top,0px) - 16px);border-radius:12px}.dim-header{min-height:60px;padding:12px 16px}.dim-limit{display:none}.dim-main{display:flex;flex-direction:column;overflow-y:auto}.dim-right{order:0;flex:none;height:280px;padding:12px}.dim-left{order:1;flex:none;border:0;border-top:1px solid var(--dsw-alias-border-l1);overflow:visible;padding:16px}.dim-list{gap:8px}.dim-list:not(:empty){max-height:270px;overflow-y:auto;padding:2px}.dim-item{grid-template-columns:60px minmax(0,1fr)}.dim-thumb-wrap{width:60px;height:68px}.dim-inspector{order:2;flex:none;max-height:none;overflow:visible}.dim-options{display:flex;overflow:visible;padding:18px 16px;gap:20px}.dim-tabs{max-width:none}.dim-footer{padding:12px;gap:8px;flex-wrap:wrap;min-height:60px}.dim-footer-tools{margin-left:0}.dim-settings-btn{width:32px;padding:0;justify-content:center}.dim-settings-btn span{display:none}.dim-btn{padding:0 10px}.dim-btn svg{display:none}.dim-actions{gap:6px}.dim-toast-layer{padding:0 8px 96px}.dim-sheet{left:8px;width:calc(100% - 16px);bottom:66px}.dim-sheet-head{padding:16px 16px 0}.dim-sheet-body{padding:0 16px 16px}.dim-sheet-foot{padding:12px 16px}.dim-sheet-grid{gap:14px 10px}}
@keyframes dim-image-loading{to{transform:rotate(360deg)}}
/* Every surface arrives and leaves on its own keyframes. The durations are
   duplicated in the presence hook, which keeps a surface mounted until its
   exit finishes: 200 ms for the dialog, 160 ms for a sheet, 180 ms for the
   pill, 140 ms for the two body-portalled popovers. */
@keyframes dim-fade-in{from{opacity:0}to{opacity:1}}
@keyframes dim-fade-out{from{opacity:1}to{opacity:0}}
@keyframes dim-dialog-in{from{opacity:0;transform:translateY(12px) scale(.982)}to{opacity:1;transform:none}}
@keyframes dim-dialog-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(7px) scale(.99)}}
@keyframes dim-sheet-in{from{opacity:0;transform:translateY(9px) scale(.972)}to{opacity:1;transform:none}}
@keyframes dim-sheet-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(6px) scale(.98)}}
@keyframes dim-pop-in{from{opacity:0;transform:translateY(-5px) scale(.97)}to{opacity:1;transform:none}}
@keyframes dim-pop-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-4px) scale(.98)}}
@keyframes dim-toast-in{from{opacity:0;transform:translateY(-12px) scale(.9)}to{opacity:1;transform:none}}
@keyframes dim-toast-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-8px) scale(.96)}}
@keyframes dim-copy-pop{0%{transform:scale(1)}26%{transform:scale(.93)}58%{transform:scale(1.045)}80%{transform:scale(.995)}100%{transform:scale(1)}}
/* The two echoes leave the button's own edge and travel outwards, so the ring
   is drawn on the button's box and scaled past it rather than being clipped
   inside it; it stays under the label, which is a later sibling. */
@keyframes dim-copy-wave{0%{opacity:.5;transform:scale(1)}62%{opacity:0;transform:scale(1.42)}100%{opacity:0;transform:scale(1.5)}}
@media (prefers-reduced-motion:no-preference){.dim-thumb-loading svg{animation:dim-image-loading .9s linear infinite}.dim-btn-copy[data-state="busy"] svg{animation:dim-image-loading .9s linear infinite}.dim-trigger,.dim-icon-btn,.dim-btn,.dim-subsection-item,.dim-tool,.dim-free-btn{transition:background .12s ease,color .12s ease}.dim-subsection-thumb{transition:transform .2s cubic-bezier(.2,.7,.2,1)}.dim-slider-thumb{transition:box-shadow .12s ease}.dim-select,.dim-select-chevron,.dim-menu-check{transition:background .12s ease,border-color .12s ease,box-shadow .12s ease,color .12s ease,transform .18s cubic-bezier(.2,.8,.2,1)}.dim-picker-swatch{transition:transform .12s ease,box-shadow .12s ease}.dim-backdrop{animation:dim-fade-in .16s ease-out}.dim-backdrop.dim-closing{animation:dim-fade-out .14s ease-in forwards}.dim-dialog{animation:dim-dialog-in .26s cubic-bezier(.2,.75,.2,1)}.dim-dialog.dim-closing{animation:dim-dialog-out .16s ease-in forwards}.dim-sheet{animation:dim-sheet-in .21s cubic-bezier(.2,.75,.2,1)}.dim-sheet.dim-closing{animation:dim-sheet-out .14s ease-in forwards}.dim-picker,.dim-menu{animation:dim-pop-in .16s cubic-bezier(.2,.75,.2,1)}.dim-picker.dim-closing,.dim-menu.dim-closing{animation:dim-pop-out .12s ease-in forwards}.dim-toast{animation:dim-toast-in .3s cubic-bezier(.2,.9,.25,1)}.dim-toast.dim-closing{animation:dim-toast-out .16s ease-in forwards}.dim-btn-copy[data-state="ok"],.dim-btn-copy[data-state="error"]{animation:dim-copy-pop .44s cubic-bezier(.34,1.42,.64,1)}.dim-btn-copy[data-state="ok"] .dim-btn-wave,.dim-btn-copy[data-state="error"] .dim-btn-wave{animation:dim-copy-wave .62s ease-out}.dim-btn-copy[data-state="ok"] .dim-btn-wave-2,.dim-btn-copy[data-state="error"] .dim-btn-wave-2{animation-delay:.14s}}
`

    const BUILTIN = {
      arrangement: 'grid',
      columns: 0,
      rows: 0,
      gap: 8,
      padding: 16,
      radius: 8,
      background: '#ffffff',
      title: '',
      titleSize: 36,
      titleColor: '#111418',
      titleFont: 'default',
      titleWeight: 700,
      captionSize: 24,
      captionColor: '#1f2328',
      captionFont: 'default',
      captionWeight: 400,
      captionGap: 8,
      /** The editor's own language; `auto` follows the DSH UI language. */
      language: 'auto',
      align: 'center',
      width: 0,
      maxWidth: 4096,
      maxHeight: 4096,
      maxArea: 0,
      maxBytes: 8 * 1024 * 1024,
      format: 'jpeg',
      quality: 0.9,
    }

    /**
     * The translate seat the components read. `language` is the editor's own
     * choice, applied before anything renders; `host` is the DSH seat, used
     * while the choice is `auto`.
     */
    const state = { language: 'auto', host: (key) => key, t: (key) => translate(key) }

    /**
     * Translate one key for the editor's own language choice.
     * @param {string} key - dictionary key.
     * @returns {string} the text, or the key when no dictionary carries it.
     */
    function translate(key) {
      const dictionaries = DICTIONARIES[state.language]
      if (dictionaries === undefined) return state.host(key)
      for (const dictionary of dictionaries) {
        const text = dictionary[key]
        if (text !== undefined) return text
      }
      return key
    }

    /**
     * @param {unknown} value - a stored language choice.
     * @returns {string} that choice when the editor offers it, otherwise `auto`.
     */
    function languageOf(value) {
      return LANGUAGES.some((language) => language.value === value) ? value : 'auto'
    }

    /** @returns the persisted defaults merged over the built-in ones. */
    function loadDefaults() {
      try {
        const raw = window.localStorage?.getItem(STORAGE_KEY)
        if (raw === null || raw === undefined) return { ...BUILTIN }
        const parsed = JSON.parse(raw)
        if (parsed === null || typeof parsed !== 'object') return { ...BUILTIN }
        return { ...BUILTIN, ...parsed }
      } catch {
        return { ...BUILTIN }
      }
    }

    /** @param {object} next - defaults to persist. */
    function saveDefaults(next) {
      try {
        window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // A full or disabled storage keeps the in-memory defaults.
      }
    }

    // The composer trigger translates before any dialog mounts, so the stored
    // language is applied once here rather than when the settings sheet opens.
    state.language = languageOf(loadDefaults().language)

    /** Measuring context shared by every layout pass. */
    const measureCanvas = document.createElement('canvas')
    const measureCtx = measureCanvas.getContext('2d')

    let sequence = 0
    /** @returns a process-local unique item id. */
    function uid() {
      sequence += 1
      return `dim-${Date.now().toString(36)}-${sequence}`
    }

    /** @param {string} value - a font key from `FONTS`. @returns the CSS font stack to draw with. */
    function fontStackOf(value) {
      const font = FONTS.find((candidate) => candidate.value === value)
      return font === undefined ? FONT_STACK : font.stack
    }

    /**
     * @param {number} size - pixel size.
     * @param {number} weight - font weight.
     * @param {string} stack - CSS font stack.
     * @returns a CSS font shorthand.
     */
    function fontOf(size, weight, stack) {
      return `${weight || 400} ${Math.max(1, size)}px ${stack || FONT_STACK}`
    }

    /** @param {number} value - candidate. @param {number} min - lower bound. @param {number} max - upper bound. @returns the clamped value. */
    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value))
    }

    const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

    /** @param {string} input - `#abc`, `abc`, or `#AABBCC`. @returns {string|null} an upper-case `#RRGGBB`, or null. */
    function normalizeHex(input) {
      const match = HEX_PATTERN.exec(String(input === null || input === undefined ? '' : input).trim())
      if (match === null) return null
      const body = match[1]
      const full = body.length === 3 ? body.replace(/./g, (char) => char + char) : body
      return `#${full.toUpperCase()}`
    }

    /** @param {string} hex - any accepted hex form. @returns {{r: number, g: number, b: number}} 0-255 channels. */
    function hexToRgb(hex) {
      const value = normalizeHex(hex) || '#000000'
      return {
        r: Number.parseInt(value.slice(1, 3), 16),
        g: Number.parseInt(value.slice(3, 5), 16),
        b: Number.parseInt(value.slice(5, 7), 16),
      }
    }

    /** @param {number} r - red. @param {number} g - green. @param {number} b - blue. @returns {string} `#RRGGBB`. */
    function rgbToHex(r, g, b) {
      const channel = (value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0').toUpperCase()
      return `#${channel(r)}${channel(g)}${channel(b)}`
    }

    /** @returns {{h: number, s: number, v: number}} hue in degrees, saturation and value in 0..1. */
    function rgbToHsv(r, g, b) {
      const red = r / 255
      const green = g / 255
      const blue = b / 255
      const max = Math.max(red, green, blue)
      const min = Math.min(red, green, blue)
      const span = max - min
      let hue = 0
      if (span > 0) {
        if (max === red) hue = ((green - blue) / span) % 6
        else if (max === green) hue = (blue - red) / span + 2
        else hue = (red - green) / span + 4
        hue *= 60
        if (hue < 0) hue += 360
      }
      return { h: hue, s: max === 0 ? 0 : span / max, v: max }
    }

    /** @param {number} h - hue in degrees. @param {number} s - saturation 0..1. @param {number} v - value 0..1. @returns {string} `#RRGGBB`. */
    function hsvToHex(h, s, v) {
      const hue = ((h % 360) + 360) % 360
      const chroma = v * s
      const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
      const m = v - chroma
      const table = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]]
      const [red, green, blue] = table[Math.floor(hue / 60) % 6]
      return rgbToHex((red + m) * 255, (green + m) * 255, (blue + m) * 255)
    }

    /** @param {object} item - one decoded image. @returns {boolean} whether it floats outside the arrangement. */
    function hasFreeBox(item) {
      const box = item.box
      return box !== null && box !== undefined && Number(box.width) > 0 && Number(box.height) > 0
    }

    /**
     * Trace a rounded rectangle.
     * @param {CanvasRenderingContext2D} ctx - target context.
     * @param {number} x - left. @param {number} y - top. @param {number} w - width. @param {number} h - height. @param {number} r - radius.
     */
    function roundRectPath(ctx, x, y, w, h, r) {
      const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2))
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, radius)
        return
      }
      ctx.beginPath()
      ctx.moveTo(x + radius, y)
      ctx.lineTo(x + w - radius, y)
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
      ctx.lineTo(x + w, y + h - radius)
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
      ctx.lineTo(x + radius, y + h)
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
      ctx.lineTo(x, y + radius)
      ctx.quadraticCurveTo(x, y, x + radius, y)
      ctx.closePath()
    }

    /**
     * Greedy wrap that prefers a space break and falls back to a character break,
     * which is what mixed CJK/Latin captions need.
     * @param {CanvasRenderingContext2D} ctx - measuring context with the font applied.
     * @param {string} text - source text; `\n` starts a new line.
     * @param {number} maxWidth - available width in the context's units.
     * @returns {string[]} the wrapped lines.
     */
    function wrapLines(ctx, text, maxWidth) {
      const out = []
      const paragraphs = String(text).replace(/\r\n?/g, '\n').split('\n')
      for (const para of paragraphs) {
        if (para === '') {
          out.push('')
          continue
        }
        let rest = para
        let guard = 0
        while (rest.length > 0 && guard < 10000) {
          guard += 1
          let fit = 0
          let width = 0
          while (fit < rest.length) {
            const charWidth = ctx.measureText(rest[fit]).width
            if (width + charWidth > maxWidth && fit > 0) break
            width += charWidth
            fit += 1
          }
          if (fit === 0) fit = 1
          if (fit >= rest.length) {
            out.push(rest)
            break
          }
          const head = rest.slice(0, fit)
          const spaceAt = head.lastIndexOf(' ')
          if (spaceAt > 0) {
            out.push(head.slice(0, spaceAt))
            rest = rest.slice(spaceAt + 1).replace(/^[ ]+/, '')
          } else {
            out.push(head)
            rest = rest.slice(fit)
          }
        }
      }
      return out
    }

    /**
     * Resolve the grid's column count from the two grid settings.
     * @param {number} count - number of images.
     * @param {object} opts - effective options.
     * @returns {number} the column count, at least 1.
     */
    function gridColumnCount(count, opts) {
      if (count <= 0) return 1
      const columns = Math.round(Number(opts.columns) || 0)
      if (columns > 0) return Math.min(columns, count)
      const rows = Math.round(Number(opts.rows) || 0)
      if (rows > 0) return Math.max(1, Math.ceil(count / rows))
      return Math.max(1, Math.ceil(Math.sqrt(count)))
    }

    /**
     * Scale that keeps an unscaled layout inside every configured limit.
     * @param {{width: number, height: number}} layout - unscaled layout.
     * @param {object} opts - effective options.
     * @returns {number} a scale in (0, 1].
     */
    function fitScale(layout, opts) {
      let scale = 1
      const maxWidth = Math.min(Number(opts.maxWidth) || 0, HARD_MAX_SIDE)
      const maxHeight = Math.min(Number(opts.maxHeight) || 0, HARD_MAX_SIDE)
      const maxArea = Number(opts.maxArea) || 0
      if (maxWidth > 0) scale = Math.min(scale, maxWidth / layout.width)
      if (maxHeight > 0) scale = Math.min(scale, maxHeight / layout.height)
      if (maxArea > 0) scale = Math.min(scale, Math.sqrt(maxArea / (layout.width * layout.height)))
      return clamp(scale, 0.01, 1)
    }

    /**
     * Lay the collage out in output pixels.
     *
     * Every image gets a frame; `paint` draws it with a cover fit plus the
     * image's own zoom and pan, clipped to the frame. `grid` makes every frame
     * the same square cell, which is what turns the result into a collage.
     * An image that carries its own `box` (free edit) leaves the flow and is
     * placed by that box, which can also grow the canvas.
     * @param {ReadonlyArray<object>} items - decoded images with captions.
     * @param {object} opts - effective options.
     * @param {number} scale - uniform scale applied to every measure.
     * @returns {{width: number, height: number, blocks: Array<object>}} the layout.
     */
    function buildLayout(items, opts, scale) {
      const padding = opts.padding * scale
      const gap = opts.gap * scale
      const captionGap = opts.captionGap * scale
      const titleSize = opts.titleSize * scale
      const captionSize = opts.captionSize * scale
      const titleStack = fontStackOf(opts.titleFont)
      const captionStack = fontStackOf(opts.captionFont)
      const titleWeight = Number(opts.titleWeight) || 400
      const captionWeight = Number(opts.captionWeight) || 400
      const mode = opts.arrangement === 'horizontal' || opts.arrangement === 'vertical' ? opts.arrangement : 'grid'

      // An image the free-edit mode has been given its own box leaves the
      // arrangement flow and is placed by that box instead.
      const flow = []
      items.forEach((item, index) => {
        if (!hasFreeBox(item)) flow.push({ item, index })
      })
      const count = flow.length

      let widest = 0
      for (const entry of flow) widest = Math.max(widest, entry.item.width)
      let natural
      if (mode === 'horizontal') {
        natural = flow.reduce((sum, entry) => sum + entry.item.width, 0) + gap * Math.max(0, count - 1)
      } else if (mode === 'grid') {
        const columns = gridColumnCount(count, opts)
        natural = columns * widest + gap * Math.max(0, columns - 1)
      } else {
        natural = widest
      }
      const contentWidth =
        opts.width > 0 ? Math.max(32, opts.width * scale - padding * 2) : Math.max(32, natural * scale)

      const blocks = []
      let y = padding

      const titleText = String(opts.title || '').trim()
      if (titleText !== '') {
        measureCtx.font = fontOf(titleSize, titleWeight, titleStack)
        const lines = wrapLines(measureCtx, titleText, contentWidth)
        const lineHeight = Math.round(titleSize * 1.3)
        blocks.push({
          kind: 'title',
          lines,
          x: padding,
          y,
          width: contentWidth,
          height: lines.length * lineHeight,
          lineHeight,
          size: titleSize,
          weight: titleWeight,
          stack: titleStack,
        })
        y += lines.length * lineHeight + gap
      }

      /** @param {object} item - one decoded image. @param {number} width - cell width. @returns {object|null} wrapped caption. */
      const captionFor = (item, width) => {
        const text = String(item.caption || '').trim()
        if (text === '' || captionSize <= 0) return null
        measureCtx.font = fontOf(captionSize, captionWeight, captionStack)
        const lines = wrapLines(measureCtx, text, width)
        const lineHeight = Math.round(captionSize * 1.35)
        return { lines, lineHeight, height: lines.length * lineHeight }
      }

      /** @param {object|null} caption - wrapped caption. @param {number} x - cell left. @param {number} top - row top. @param {number} width - cell width. */
      const pushCaption = (caption, x, top, width) => {
        if (caption === null) return
        blocks.push({
          kind: 'caption',
          lines: caption.lines,
          x,
          y: top,
          width,
          height: caption.height,
          lineHeight: caption.lineHeight,
          size: captionSize,
          weight: captionWeight,
          stack: captionStack,
        })
      }

      if (mode === 'grid') {
        const columns = gridColumnCount(count, opts)
        const cellWidth = Math.max(1, (contentWidth - gap * Math.max(0, columns - 1)) / columns)
        const cellHeight = cellWidth
        const rows = Math.ceil(count / columns)
        for (let row = 0; row < rows; row += 1) {
          const cells = []
          for (let column = 0; column < columns; column += 1) {
            const entry = flow[row * columns + column]
            if (entry === undefined) break
            cells.push({ index: entry.index, caption: captionFor(entry.item, cellWidth) })
          }
          let band = 0
          for (const cell of cells) band = Math.max(band, cell.caption === null ? 0 : cell.caption.height)
          if (band > 0) band += captionGap
          cells.forEach((cell, column) => {
            const x = padding + column * (cellWidth + gap)
            pushCaption(cell.caption, x, y, cellWidth)
            blocks.push({ kind: 'image', index: cell.index, x, y: y + band, width: cellWidth, height: cellHeight })
          })
          y += band + cellHeight
          if (row < rows - 1) y += gap
        }
      } else if (mode === 'horizontal') {
        const available = Math.max(1, contentWidth - gap * Math.max(0, count - 1))
        let aspectSum = 0
        for (const entry of flow) aspectSum += entry.item.width / entry.item.height
        const cellHeight = aspectSum > 0 ? available / aspectSum : available
        const cells = flow.map((entry) => {
          const width = cellHeight * (entry.item.width / entry.item.height)
          return { index: entry.index, width, caption: captionFor(entry.item, width) }
        })
        let band = 0
        for (const cell of cells) band = Math.max(band, cell.caption === null ? 0 : cell.caption.height)
        if (band > 0) band += captionGap
        let x = padding
        for (const cell of cells) {
          pushCaption(cell.caption, x, y, cell.width)
          blocks.push({ kind: 'image', index: cell.index, x, y: y + band, width: cell.width, height: cellHeight })
          x += cell.width + gap
        }
        y += band + cellHeight
      } else {
        flow.forEach((entry, position) => {
          const caption = captionFor(entry.item, contentWidth)
          if (caption !== null) {
            pushCaption(caption, padding, y, contentWidth)
            y += caption.height + captionGap
          }
          const drawHeight = Math.max(1, Math.round(contentWidth * (entry.item.height / entry.item.width)))
          blocks.push({ kind: 'image', index: entry.index, x: padding, y, width: contentWidth, height: drawHeight })
          y += drawHeight
          if (position < count - 1) y += gap
        })
      }

      // Free frames float above the arrangement and can extend the canvas.
      let extentX = 0
      let extentY = 0
      items.forEach((item, index) => {
        if (!hasFreeBox(item)) return
        const frame = {
          x: item.box.x * scale,
          y: item.box.y * scale,
          width: item.box.width * scale,
          height: item.box.height * scale,
        }
        const caption = captionFor(item, frame.width)
        if (caption !== null) pushCaption(caption, frame.x, frame.y - captionGap - caption.height, frame.width)
        blocks.push({ kind: 'image', index, x: frame.x, y: frame.y, width: frame.width, height: frame.height })
        extentX = Math.max(extentX, frame.x + frame.width)
        extentY = Math.max(extentY, frame.y + frame.height)
      })

      return {
        width: Math.max(1, Math.round(Math.max(contentWidth + padding * 2, extentX + padding))),
        height: Math.max(1, Math.round(Math.max(y + padding, extentY + padding))),
        blocks,
      }
    }

    /**
     * Lay out at scale 1, then again at the scale that keeps every limit.
     * @param {ReadonlyArray<object>} items - decoded images.
     * @param {object} opts - effective options.
     * @returns {{layout: object, scale: number}} the fitted layout and its scale.
     */
    function computeLayout(items, opts) {
      let layout = buildLayout(items, opts, 1)
      const scale = fitScale(layout, opts)
      if (scale < 1) layout = buildLayout(items, opts, scale)
      return { layout, scale }
    }

    /**
     * Draw one image into its frame with a cover fit, the image's zoom and pan,
     * clipped to the frame's rounded rectangle.
     * @param {CanvasRenderingContext2D} ctx - target context.
     * @param {object} item - decoded image with zoom and offsets.
     * @param {{x: number, y: number, width: number, height: number}} frame - layout frame.
     * @param {number} radius - corner radius.
     */
    function cropPixels(bitmap, crop) {
      const width = bitmapWidth(bitmap), height = bitmapHeight(bitmap)
      const area = crop || { left: 0, top: 0, right: 1, bottom: 1 }
      const x = Math.floor(area.left * width), y = Math.floor(area.top * height)
      const right = Math.min(width, Math.ceil(area.right * width))
      const bottom = Math.min(height, Math.ceil(area.bottom * height))
      return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) }
    }

    function drawCover(ctx, item, frame, radius) {
      const bitmap = item.bitmap
      if (!bitmap) return
      const zoom = clamp(Number(item.zoom) || 1, 0.2, 6)
      const scale = Math.max(frame.width / item.width, frame.height / item.height) * zoom
      const drawWidth = item.width * scale
      const drawHeight = item.height * scale
      const overflowX = Math.max(0, drawWidth - frame.width) / 2
      const overflowY = Math.max(0, drawHeight - frame.height) / 2
      const dx = frame.x + (frame.width - drawWidth) / 2 - overflowX * clamp(Number(item.offsetX) || 0, -1, 1)
      const dy = frame.y + (frame.height - drawHeight) / 2 - overflowY * clamp(Number(item.offsetY) || 0, -1, 1)
      ctx.save()
      roundRectPath(ctx, frame.x, frame.y, frame.width, frame.height, radius)
      ctx.clip()
      try {
        const source = cropPixels(bitmap, item.crop)
        ctx.drawImage(bitmap, source.x, source.y, source.width, source.height, dx, dy, drawWidth, drawHeight)
        if (item.annotations?.length) {
          ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, drawWidth, drawHeight); ctx.clip()
          ctx.translate(dx, dy); ctx.scale(drawWidth / source.width, drawHeight / source.height); ctx.translate(-source.x, -source.y)
          for (const mark of item.annotations) {
            if (mark.tool === 'mosaic' || mark.tool === 'blur') drawObscuredAnnotation(ctx, bitmap, mark)
            else drawAnnotation(ctx, mark)
          }
          ctx.restore()
        }
      } catch {
        // A bitmap that failed to decode leaves the background in place.
      }
      ctx.restore()
    }

    /**
     * Paint one layout onto a canvas at an extra raster factor.
     * @param {HTMLCanvasElement} canvas - target canvas.
     * @param {object} layout - result of `buildLayout`.
     * @param {object} opts - effective options.
     * @param {ReadonlyArray<object>} items - decoded images.
     * @param {number} factor - raster scale on top of the layout.
     */
    function paint(canvas, layout, opts, items, factor) {
      const width = Math.max(1, Math.round(layout.width * factor))
      const height = Math.max(1, Math.round(layout.height * factor))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.scale(factor, factor)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.fillStyle = opts.background
      ctx.fillRect(0, 0, layout.width, layout.height)
      ctx.textBaseline = 'top'
      const radius = Math.max(0, Number(opts.radius) || 0)
      for (const block of layout.blocks) {
        if (block.kind === 'image') {
          const item = items[block.index]
          if (item) drawCover(ctx, item, block, radius)
          continue
        }
        ctx.font = fontOf(block.size, block.weight, block.stack)
        ctx.fillStyle = block.kind === 'title' ? opts.titleColor : opts.captionColor
        ctx.textAlign = opts.align
        const x =
          opts.align === 'left' ? block.x : opts.align === 'right' ? block.x + block.width : block.x + block.width / 2
        for (let index = 0; index < block.lines.length; index += 1) {
          ctx.fillText(block.lines[index], x, block.y + index * block.lineHeight)
        }
      }
    }

    /**
     * @param {HTMLCanvasElement} canvas - source canvas.
     * @param {string} type - MIME type.
     * @param {number} quality - lossy quality.
     * @returns {Promise<Blob | null>} the encoded blob.
     */
    function canvasToBlob(canvas, type, quality) {
      return new Promise((resolve) => {
        try {
          canvas.toBlob((blob) => resolve(blob), type, quality)
        } catch {
          resolve(null)
        }
      })
    }

    /**
     * Decode a browser file, preferring `createImageBitmap` so EXIF orientation is honoured.
     * @param {File} file - source image file.
     * @returns {Promise<ImageBitmap | HTMLImageElement>} the decoded image.
     */
    async function decodeImage(file) {
      if (typeof createImageBitmap === 'function') {
        try {
          return await createImageBitmap(file, { imageOrientation: 'from-image' })
        } catch {
          // Fall through to the element decoder for formats createImageBitmap rejects.
        }
      }
      return await new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const image = new Image()
        image.onload = () => {
          URL.revokeObjectURL(url)
          resolve(image)
        }
        image.onerror = () => {
          URL.revokeObjectURL(url)
          reject(new Error('decode failed'))
        }
        image.src = url
      })
    }

    /** @param {ImageBitmap | HTMLImageElement} bitmap - decoded image. @returns {number} its natural width. */
    function bitmapWidth(bitmap) {
      return bitmap.naturalWidth || bitmap.width || 1
    }

    /** @param {ImageBitmap | HTMLImageElement} bitmap - decoded image. @returns {number} its natural height. */
    function bitmapHeight(bitmap) {
      return bitmap.naturalHeight || bitmap.height || 1
    }

    function releaseImage(item) {
      if (item.url) URL.revokeObjectURL(item.url)
      item.bitmap?.close?.()
    }

    /** @param {string} ext - file extension. @returns a timestamped download name. */
    function timestampName(ext) {
      const now = new Date()
      const pad = (value) => String(value).padStart(2, '0')
      return `collage-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
        now.getHours(),
      )}${pad(now.getMinutes())}${pad(now.getSeconds())}.${ext}`
    }

    /** @param {number} bytes - byte count. @returns a human-readable size. */
    function formatBytes(bytes) {
      if (bytes < 1024) return `${bytes} B`
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
    }

    /**
     * Encode the collage, lowering quality and then the raster scale until the
     * file fits the byte budget.
     * @param {ReadonlyArray<object>} items - decoded images.
     * @param {object} opts - effective options.
     * @returns {Promise<{blob: Blob, canvas: HTMLCanvasElement, width: number, height: number} | null>} the result.
     */
    async function encodeComposition(items, opts) {
      const { layout } = computeLayout(items, opts)
      const canvas = document.createElement('canvas')
      const type = MIME[opts.format] || MIME.jpeg
      const budget = Math.min(Number(opts.maxBytes) || HARD_MAX_BYTES, HARD_MAX_BYTES)
      let factor = 1
      let quality = clamp(Number(opts.quality) || 0.9, 0.3, 1)
      let blob = null
      for (let attempt = 0; attempt < 20; attempt += 1) {
        paint(canvas, layout, opts, items, factor)
        blob = await canvasToBlob(canvas, type, quality)
        if (blob !== null && blob.size <= budget) break
        if (type === 'image/png') {
          factor *= 0.82
        } else {
          quality -= 0.1
          if (quality < 0.4) {
            quality = clamp(Number(opts.quality) || 0.9, 0.3, 1)
            factor *= 0.82
          }
        }
        if (factor < 0.05) break
      }
      if (blob === null) return null
      return {
        blob,
        canvas,
        width: Math.max(1, Math.round(layout.width * factor)),
        height: Math.max(1, Math.round(layout.height * factor)),
      }
    }

    /** @param {Blob} blob - file content. @param {string} name - download name. */
    function downloadBlob(blob, name) {
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = name
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 20000)
    }

    /** @returns {React.ReactElement} the collage glyph. */
    function CollageGlyph() {
      return h(
        'svg',
        { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
        h('rect', { x: 1.4, y: 1.4, width: 6.2, height: 6.2, rx: 1.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3 }),
        h('rect', { x: 8.4, y: 1.4, width: 6.2, height: 6.2, rx: 1.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3 }),
        h('rect', { x: 1.4, y: 8.4, width: 6.2, height: 6.2, rx: 1.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3 }),
        h('rect', { x: 8.4, y: 8.4, width: 6.2, height: 6.2, rx: 1.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3 }),
      )
    }

    function Glyph({ name, size = 16 }) {
      const paths = {
        gear: 'M9.7 3.5 10.3 2h3.4l.6 1.5.5 1.6 1.5.9 1.6-.4 1.6.2 1.7 2.9-.6 1.5-1.1 1.2v1.7l1.1 1.2.6 1.5-1.7 2.9-1.6.2-1.6-.4-1.5.9-.5 1.6-.6 1.5h-3.4l-.6-1.5-.5-1.6-1.5-.9-1.6.4-1.6-.2-1.7-2.9.6-1.5L4.5 13v-1.7L3.4 10l-.6-1.5 1.7-2.9 1.6-.2 1.6.4 1.5-.9z',
        save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2ZM7 3v6h10V3M7 21v-8h10v8',
        check: 'm5 12 4 4L19 6',
        trash: 'M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6M14 10v6',
        replace: 'M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4',
        upload: 'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
        image: 'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm-1 13 6-6 5 5 3-3 4 4M16 7h.01',
        up: 'm6 14 6-6 6 6',
        down: 'm6 10 6 6 6-6',
        left: 'm14 6-6 6 6 6',
        right: 'm10 6 6 6-6 6',
        reset: 'M3 10a9 9 0 1 1 2.6 8.4M3 4v6h6',
        close: 'm6 6 12 12M6 18 18 6',
        minus: 'M5 12h14',
        plus: 'M5 12h14M12 5v14',
        fit: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
        grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
        vertical: 'M4 3h16v7H4zM4 14h16v7H4z',
        horizontal: 'M3 4h7v16H3zM14 4h7v16h-7z',
        text: 'M4 5V3h16v2M12 3v18M8 21h8',
        export: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
        copy: 'M9 9h12v12H9zM15 9V3H3v12h6',
        insert: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
        alignLeft: 'M3 5h18M3 10h12M3 15h18M3 20h12',
        alignCenter: 'M3 5h18M6 10h12M3 15h18M6 20h12',
        alignRight: 'M3 5h18M9 10h12M3 15h18M9 20h12',
        help: 'M9.4 9.2a2.7 2.7 0 1 1 3.5 2.6c-.8.3-1.2.9-1.2 1.7v.4M12 17.2h.01',
        checkCircle: 'm7.9 12.3 2.7 2.7 5.4-5.6',
        alertCircle: 'M12 7.4v5.4M12 16.3h.01',
        chevronDown: 'm6 9.5 6 6 6-6',
        eyedropper: 'M3.6 20.4l.9-3.9 9.4-9.4 2.9 2.9-9.4 9.4zM16.3 4.9l1.2-1.2a2.4 2.4 0 0 1 3.4 3.4l-1.2 1.2',
        free: 'M4 4h6M4 4v6M20 4h-6M20 4v6M4 20h6M4 20v-6M20 20h-6M20 20v-6',
        crop: 'M6 2v16h16M2 6h16v16',
        pen: 'M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5zM14 6.5l3 3',
      }
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', strokeWidth: 1.65, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: paths[name] || paths.image }),
        name === 'gear' ? h('circle', { cx: 12, cy: 12, r: 3 }) : null,
        name === 'help' || name === 'checkCircle' || name === 'alertCircle' ? h('circle', { cx: 12, cy: 12, r: 9 }) : null,
      )
    }

    function IconButton({ icon, label, className = '', ...props }) {
      return h('button', { type: 'button', className: `dim-icon-btn ${className}`, title: label, 'aria-label': label, ...props }, h(Glyph, { name: icon }))
    }

    /**
     * How many popovers (colour picker, listboxes) are open. Each one owns
     * Escape while it is up, so the dialog can tell an Escape meant for the
     * innermost surface from one meant for itself — without depending on the
     * order its document listener happened to be registered in.
     */
    let popoverCount = 0

    /**
     * Keeps a conditionally rendered surface mounted until its exit animation
     * is over, so closing is animated like opening. The duration mirrors the
     * matching keyframe length in the stylesheet.
     *
     * The flag is decided while rendering, not in an effect, because that is
     * what makes the exit start on the frame the surface was dismissed. Closing
     * often arrives outside React's own events — a document keydown, an outside
     * pointerdown, the timer that retires a toast — and those updates are not
     * discrete, so their passive effects run after the browser has painted. An
     * effect that set the flag would commit one frame with the surface already
     * gone and the page showing through, then bring it back at full opacity to
     * play the exit it owed all along: a flicker of exactly one frame. Setting
     * it during the render that saw the new visibility makes React render the
     * component again before committing, so the removed frame never exists.
     * @param {boolean} visible - whether the surface should be showing.
     * @param {number} duration - exit animation length in milliseconds.
     * @returns {{mounted: boolean, leaving: boolean}} what the tree should render.
     */
    function useSurface(visible, duration) {
      const [lastVisible, setLastVisible] = useState(visible)
      const [leaving, setLeaving] = useState(false)
      if (lastVisible !== visible) {
        setLastVisible(visible)
        setLeaving(!visible)
      }
      useEffect(() => {
        if (!leaving) return undefined
        const timer = window.setTimeout(() => setLeaving(false), duration)
        return () => window.clearTimeout(timer)
      }, [leaving, duration])
      return { mounted: visible || leaving, leaving }
    }

    /** @param {boolean} open - whether a popover is showing. @returns {void} */
    function usePopover(open) {
      useEffect(() => {
        if (!open) return undefined
        popoverCount += 1
        return () => {
          popoverCount -= 1
        }
      }, [open])
    }

    function Slider({ value, min = 0, max = 100, step = 1, unit = '', onChange, disabled = false, label, 'aria-labelledby': labelledBy }) {
      const [draft, setDraft] = useState(String(value))
      const pointerRef = useRef(null)
      const progress = (clamp(Number(value) || 0, min, max) - min) / (max - min) * 100
      useEffect(() => setDraft(String(value)), [value])
      const normalize = (next) => Number(clamp(min + Math.round((next - min) / step) * step, min, max).toFixed(6))
      const commit = () => {
        const parsed = draft.trim() === '' ? NaN : Number(draft)
        const next = Number.isFinite(parsed) ? normalize(parsed) : value
        setDraft(String(next))
        if (next !== value) onChange(next)
      }
      const fromPointer = (event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width > 0) onChange(normalize(min + clamp((event.clientX - rect.left) / rect.width, 0, 1) * (max - min)))
      }
      return h('div', { className: 'dim-slider', 'aria-disabled': disabled || undefined },
        h('div', {
          className: 'dim-slider-rail', role: 'slider', tabIndex: disabled ? -1 : 0,
          'aria-label': label, 'aria-labelledby': labelledBy, 'aria-orientation': 'horizontal',
          'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': value,
          'aria-valuetext': `${value}${unit ? ` ${unit}` : ''}`, 'aria-disabled': disabled,
          style: { '--dim-slider-progress': `${progress}%` },
          onPointerDown: (event) => {
            if (disabled || event.button !== 0) return
            event.preventDefault()
            event.stopPropagation()
            pointerRef.current = event.pointerId
            event.currentTarget.focus({ preventScroll: true })
            event.currentTarget.setPointerCapture(event.pointerId)
            fromPointer(event)
          },
          onPointerMove: (event) => {
            if (!disabled && pointerRef.current === event.pointerId) fromPointer(event)
          },
          onPointerUp: (event) => {
            if (pointerRef.current !== event.pointerId) return
            pointerRef.current = null
            event.currentTarget.releasePointerCapture(event.pointerId)
          },
          onPointerCancel: () => { pointerRef.current = null },
          onLostPointerCapture: () => { pointerRef.current = null },
          onKeyDown: (event) => {
            if (disabled) return
            const offsets = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: step * 10, PageDown: -step * 10 }
            let next
            if (event.key === 'Home') next = min
            else if (event.key === 'End') next = max
            else if (offsets[event.key] !== undefined) next = Number(value) + offsets[event.key]
            else return
            event.preventDefault()
            event.stopPropagation()
            onChange(normalize(next))
          },
        }, h('span', { className: 'dim-slider-track' }, h('span', { className: 'dim-slider-fill', style: { width: `${progress}%` } })), h('span', { className: 'dim-slider-thumb' })),
        h('span', { className: 'dim-slider-value' },
          h('input', {
            className: 'dim-slider-number', type: 'number', min, max, step, value: draft, disabled,
            'aria-label': label, 'aria-labelledby': labelledBy, inputMode: 'decimal',
            onChange: (event) => setDraft(event.target.value), onBlur: commit,
            onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); commit() } },
          }),
          unit ? h('span', { 'aria-hidden': true }, unit) : null,
        ),
      )
    }

    function Field({ label, hint, onSave, saved, children }) {
      const labelId = useId()
      return h('div', { className: 'dim-field' },
        h('div', { className: 'dim-field-head' },
          h('span', { id: labelId, className: 'dim-field-label', title: hint }, label),
          onSave === undefined ? null : h('button', {
            type: 'button', className: `dim-save-default${saved ? ' dim-default-saved' : ''}`,
            title: state.t(saved ? 'defaults.saved' : 'defaults.save'),
            'aria-label': `${label}: ${state.t(saved ? 'defaults.saved' : 'defaults.save')}`, onClick: onSave,
          }, h(Glyph, { name: saved ? 'check' : 'save', size: 13 })),
        ),
        React.isValidElement(children) ? React.cloneElement(children, { 'aria-labelledby': labelId }) : children,
      )
    }

    /**
     * A segmented switcher whose selected option sits on one white rounded
     * thumb that slides across the track. The option tabs and every inline
     * group of choices share it, so both read as the same control.
     * @param {object} props - value, options, onChange, role and labelling.
     * @returns {React.ReactElement} the switcher.
     */
    function Subsection({ value, options, onChange, role = 'group', className = '', tabId, onKeyDown, 'aria-labelledby': labelledBy, 'aria-label': ariaLabel }) {
      const chosen = Math.max(0, options.findIndex((option) => option.value === value))
      const isTabList = role === 'tablist'
      return h('div', {
        className: `dim-subsection${className === '' ? '' : ` ${className}`}`,
        role,
        'aria-labelledby': labelledBy,
        'aria-label': ariaLabel,
        style: { '--dim-subsection-count': String(options.length), '--dim-subsection-index': String(chosen) },
      },
        h('span', { className: 'dim-subsection-thumb', 'aria-hidden': true }),
        options.map((option) => {
          const active = option.value === value
          return h('button', {
            key: option.value, type: 'button', className: 'dim-subsection-item',
            role: isTabList ? 'tab' : undefined,
            id: isTabList ? `${tabId}-${option.value}` : undefined,
            'aria-selected': isTabList ? active : undefined,
            'aria-pressed': isTabList ? undefined : active,
            'aria-controls': isTabList ? `${tabId}-panel` : undefined,
            tabIndex: isTabList ? (active ? 0 : -1) : undefined,
            title: option.label,
            onClick: () => onChange(option.value),
            onKeyDown,
          },
            option.icon ? h(Glyph, { name: option.icon, size: 14 }) : null,
            h('span', null, option.label),
          )
        }),
      )
    }

    /**
     * A colour field and its popover: a saturation/brightness area, a hue rail,
     * hex entry, the screen eyedropper when the browser has one, and presets.
     * @param {{value: string, onChange: Function}} props - current `#RRGGBB` and its setter.
     * @returns {React.ReactElement} the field, plus the picker while it is open.
     */
    function ColorControl({ value, onChange, 'aria-labelledby': labelledBy }) {
      const t = state.t
      const [open, setOpen] = useState(false)
      const [anchor, setAnchor] = useState(null)
      const [draft, setDraft] = useState(value)
      // The popover is portalled and measured, so it also needs to stay mounted
      // for the length of its exit before the anchor can be dropped.
      const surface = useSurface(open, 140)
      usePopover(open)
      const triggerRef = useRef(null)
      const dragRef = useRef(null)
      const chromaRef = useRef({ s: 1, v: 1 })
      const hex = normalizeHex(value) || '#000000'
      const rgb = hexToRgb(hex)
      const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b)
      const canPickScreen = typeof window.EyeDropper === 'function'

      useEffect(() => setDraft(hex), [hex])
      useEffect(() => {
        if (hsv.s > 0 && hsv.v > 0) chromaRef.current = { s: hsv.s, v: hsv.v }
      }, [hsv.s, hsv.v])

      // The anchor is kept after closing: the popover paints its exit from the
      // last measured rectangle, and every open measures again anyway.
      const close = useCallback(() => {
        setOpen(false)
      }, [])

      const openPicker = useCallback(() => {
        const node = triggerRef.current
        if (node === null) return
        const rect = node.getBoundingClientRect()
        // The panel's own box: 12 + 172 (palette) + 10 + 28 (plate and hex row)
        // + 10 + 69 (preset label and its two rows) + 12 of padding.
        const width = 252
        const height = 313
        const left = clamp(rect.left, 12, Math.max(12, window.innerWidth - width - 12))
        const top = rect.bottom + 8 + height > window.innerHeight - 12
          ? Math.max(12, rect.top - height - 8)
          : rect.bottom + 8
        setAnchor({ left, top })
        setOpen(true)
      }, [])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          if (triggerRef.current?.contains(event.target)) return
          if (event.target instanceof Element && event.target.closest('.dim-picker') !== null) return
          close()
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          close()
          triggerRef.current?.focus({ preventScroll: true })
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, close])

      const drag = (handler) => ({
        onPointerDown: (event) => {
          if (event.button !== 0) return
          event.preventDefault()
          event.stopPropagation()
          dragRef.current = event.pointerId
          event.currentTarget.setPointerCapture?.(event.pointerId)
          handler(event)
        },
        onPointerMove: (event) => {
          if (dragRef.current === event.pointerId) handler(event)
        },
        onPointerUp: (event) => {
          if (dragRef.current !== event.pointerId) return
          dragRef.current = null
          event.currentTarget.releasePointerCapture?.(event.pointerId)
        },
        onPointerCancel: () => { dragRef.current = null },
      })

      const setFromArea = (event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return
        const saturation = clamp((event.clientX - rect.left) / rect.width, 0, 1)
        const brightness = 1 - clamp((event.clientY - rect.top) / rect.height, 0, 1)
        onChange(hsvToHex(hsv.h, saturation, brightness))
      }

      const setFromRail = (event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.height <= 0) return
        const hue = clamp((event.clientY - rect.top) / rect.height, 0, 1) * 359.9
        onChange(hsvToHex(hue, chromaRef.current.s, chromaRef.current.v))
      }

      const areaKeyDown = (event) => {
        const step = event.shiftKey ? 0.1 : 0.02
        let saturation = hsv.s
        let brightness = hsv.v
        if (event.key === 'ArrowRight') saturation = clamp(saturation + step, 0, 1)
        else if (event.key === 'ArrowLeft') saturation = clamp(saturation - step, 0, 1)
        else if (event.key === 'ArrowUp') brightness = clamp(brightness + step, 0, 1)
        else if (event.key === 'ArrowDown') brightness = clamp(brightness - step, 0, 1)
        else return
        event.preventDefault()
        event.stopPropagation()
        onChange(hsvToHex(hsv.h, saturation, brightness))
      }

      const railKeyDown = (event) => {
        const step = event.shiftKey ? 12 : 4
        let hue = hsv.h
        // The rail reads top to bottom, so down is a larger hue and Home is its top end.
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') hue += step
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') hue -= step
        else if (event.key === 'Home') hue = 0
        else if (event.key === 'End') hue = 359.9
        else return
        event.preventDefault()
        event.stopPropagation()
        onChange(hsvToHex(hue, chromaRef.current.s, chromaRef.current.v))
      }

      const commitHex = () => {
        const next = normalizeHex(draft)
        if (next === null) setDraft(hex)
        else if (next !== hex) onChange(next)
      }

      const pickFromScreen = () => {
        try {
          new window.EyeDropper().open().then(
            (result) => {
              const next = normalizeHex(result.sRGBHex)
              if (next !== null) onChange(next)
            },
            () => {},
          )
        } catch {
          // A browser that refuses the eyedropper keeps the rest of the picker.
        }
      }

      return h(React.Fragment, null,
        h('button', {
          type: 'button', ref: triggerRef, className: 'dim-color-control', 'aria-labelledby': labelledBy,
          'aria-label': t('color.open'), 'aria-haspopup': 'dialog', 'aria-expanded': open,
          onClick: () => (open ? close() : openPicker()),
        },
          h('span', { className: 'dim-color-swatch', style: { background: hex } }),
          h('span', { className: 'dim-color-hex' }, hex),
        ),
        surface.mounted && anchor !== null ? createPortal(h('div', {
          className: `dim-picker${surface.leaving ? ' dim-closing' : ''}`, role: 'dialog', 'aria-label': t('color.picker'),
          style: { left: `${anchor.left}px`, top: `${anchor.top}px` },
        },
          h('div', { className: 'dim-picker-body' },
            h('div', Object.assign({
              className: 'dim-picker-area', role: 'slider', tabIndex: 0,
              'aria-label': t('color.area'), 'aria-valuetext': hex,
              style: { backgroundColor: `hsl(${hsv.h} 100% 50%)` },
            }, drag(setFromArea), { onKeyDown: areaKeyDown }),
              h('span', { className: 'dim-picker-dot', style: { '--dim-picker-s': hsv.s, '--dim-picker-v': 1 - hsv.v } }),
            ),
            h('div', Object.assign({
              className: 'dim-picker-rail', role: 'slider', tabIndex: 0, 'aria-orientation': 'vertical',
              'aria-label': t('color.hue'), 'aria-valuemin': 0, 'aria-valuemax': 360, 'aria-valuenow': Math.round(hsv.h),
              style: { '--dim-picker-h': hsv.h / 360 },
            }, drag(setFromRail), { onKeyDown: railKeyDown }),
              h('span', { className: 'dim-picker-knob' }),
            ),
          ),
          h('div', { className: 'dim-picker-foot' },
            h('span', { className: 'dim-picker-preview', style: { background: hex } }),
            h('input', {
              className: 'dim-picker-hex', value: draft, spellCheck: false, 'aria-label': t('color.hex'),
              onChange: (event) => setDraft(event.target.value), onBlur: commitHex,
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitHex()
                }
                event.stopPropagation()
              },
            }),
            canPickScreen ? h(IconButton, { icon: 'eyedropper', label: t('color.eyedropper'), onClick: pickFromScreen }) : null,
          ),
          h('div', { className: 'dim-picker-presets' },
            h('span', { className: 'dim-picker-label' }, t('color.presets')),
            h('div', { className: 'dim-picker-swatches' }, SWATCHES.map((item) => h('button', {
              key: item, type: 'button', className: 'dim-picker-swatch', style: { background: item },
              title: item, 'aria-label': item, 'aria-pressed': item.toUpperCase() === hex,
              onClick: () => onChange(item),
            }))),
          ),
        ), document.body) : null,
      )
    }

    /**
     * A themed listbox. The native `select` cannot be styled — its popup
     * belongs to the operating system — so every choice in the editor uses this
     * instead: a button naming the current value, a portal card of options, a
     * check on the chosen one, and the arrow keys to walk the list. It portals
     * to the body for the same reason the colour picker does: the options
     * column scrolls, and a scrolling ancestor would clip the card.
     * @param {object} props - value, options, change handler and labelling.
     * @returns {React.ReactElement} the trigger and, while open, the listbox.
     */
    function Select({ value, options, onChange, className = '', 'aria-labelledby': labelledBy, 'aria-label': ariaLabel }) {
      const menuId = useId()
      const [open, setOpen] = useState(false)
      const [anchor, setAnchor] = useState(null)
      const [active, setActive] = useState(0)
      const triggerRef = useRef(null)
      const menuRef = useRef(null)
      const surface = useSurface(open, 140)
      usePopover(open)
      const chosenIndex = Math.max(0, options.findIndex((option) => option.value === value))
      const chosen = options[chosenIndex]

      const close = useCallback((restoreFocus) => {
        setOpen(false)
        if (restoreFocus) triggerRef.current?.focus({ preventScroll: true })
      }, [])

      const openMenu = useCallback(() => {
        const node = triggerRef.current
        if (node === null) return
        const rect = node.getBoundingClientRect()
        const width = Math.max(140, Math.round(rect.width))
        // One row is 33px (32 plus the gap), so the card is never cut mid-row:
        // every list in this editor has 3, 5 or 11 entries.
        const height = Math.min(options.length * 33 + 10, 420)
        const below = window.innerHeight - rect.bottom - 12
        const top = below >= height || rect.top - height - 12 < 12 ? rect.bottom + 6 : rect.top - height - 6
        setAnchor({
          left: clamp(rect.left, 12, Math.max(12, window.innerWidth - width - 12)),
          top: Math.max(12, top),
          width,
        })
        setActive(chosenIndex)
        setOpen(true)
      }, [chosenIndex, options.length])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          if (triggerRef.current?.contains(event.target)) return
          if (event.target instanceof Element && event.target.closest('.dim-menu') !== null) return
          close(false)
        }
        // The card is pinned to a measured rectangle, so anything that moves the
        // page under it retires it instead of letting it drift away.
        const onScroll = (event) => {
          if (event.target instanceof Element && event.target.closest?.('.dim-menu') !== null) return
          close(false)
        }
        const onResize = () => close(false)
        // Escape belongs to the innermost surface, and the card is the innermost
        // one while it is up; the document listener keeps that true even if the
        // focus wanders off the trigger.
        const onEscape = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          close(true)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onEscape, true)
        window.addEventListener('scroll', onScroll, true)
        window.addEventListener('resize', onResize)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onEscape, true)
          window.removeEventListener('scroll', onScroll, true)
          window.removeEventListener('resize', onResize)
        }
      }, [open, close])

      useEffect(() => {
        if (!open) return undefined
        menuRef.current?.querySelectorAll('[role="option"]')[active]?.scrollIntoView({ block: 'nearest' })
        return undefined
      }, [open, active])

      const onKeyDown = (event) => {
        const last = options.length - 1
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          if (!open) {
            openMenu()
            return
          }
          setActive((current) => {
            const next = event.key === 'ArrowDown' ? current + 1 : current - 1
            return next < 0 ? last : next > last ? 0 : next
          })
          return
        }
        if ((event.key === 'Home' || event.key === 'End') && open) {
          event.preventDefault()
          setActive(event.key === 'Home' ? 0 : last)
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          if (!open) {
            openMenu()
            return
          }
          const option = options[active]
          if (option !== undefined) onChange(option.value)
          close(true)
          return
        }
        if (event.key === 'Escape') {
          if (!open) return
          event.stopPropagation()
          close(true)
          return
        }
        if (event.key === 'Tab') close(false)
      }

      return h(React.Fragment, null,
        h('button', {
          ref: triggerRef, type: 'button', className: `dim-select${className === '' ? '' : ` ${className}`}`,
          role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': open,
          'aria-controls': open ? menuId : undefined,
          'aria-activedescendant': open && options[active] !== undefined ? `${menuId}-${active}` : undefined,
          'aria-labelledby': labelledBy, 'aria-label': ariaLabel,
          title: chosen === undefined ? undefined : chosen.label,
          onClick: () => (open ? close(false) : openMenu()),
          onKeyDown,
        },
          h('span', { className: 'dim-select-value', style: chosen?.style }, chosen === undefined ? '' : chosen.label),
          h('span', { className: 'dim-select-chevron', 'aria-hidden': true }, h(Glyph, { name: 'chevronDown', size: 15 })),
        ),
        surface.mounted && anchor !== null ? createPortal(h('div', {
          ref: menuRef, id: menuId, role: 'listbox',
          className: `dim-menu${surface.leaving ? ' dim-closing' : ''}`,
          'aria-labelledby': labelledBy, 'aria-label': ariaLabel,
          style: { left: `${anchor.left}px`, top: `${anchor.top}px`, width: `${anchor.width}px` },
          // Keep the focus on the trigger: the trigger is the combobox, and the
          // card would otherwise take it and leave the keyboard nowhere.
          onMouseDown: (event) => event.preventDefault(),
          onPointerDown: (event) => event.stopPropagation(),
        }, options.map((option, index) => h('button', {
          key: option.value, id: `${menuId}-${index}`, type: 'button', role: 'option',
          className: 'dim-menu-item', 'aria-selected': option.value === value,
          'data-active': index === active ? 'true' : undefined,
          style: option.style,
          onPointerEnter: () => setActive(index),
          onClick: () => {
            onChange(option.value)
            close(true)
          },
        },
          h('span', { className: 'dim-menu-label' }, option.label),
          h('span', { className: 'dim-menu-check', 'aria-hidden': true }, h(Glyph, { name: 'check', size: 14 })),
        ))), document.body) : null,
      )
    }

    /** @param {{value: string, onChange: Function}} props - selected font key and its setter. @returns {React.ReactElement} the font menu. */
    function FontSelect({ value, onChange, 'aria-labelledby': labelledBy }) {
      const t = state.t
      return h(Select, {
        value, onChange, 'aria-labelledby': labelledBy,
        options: FONTS.map((font) => ({ value: font.value, label: t(font.label), style: { fontFamily: font.stack } })),
      })
    }

    /** @param {{value: number, onChange: Function}} props - selected weight and its setter. @returns {React.ReactElement} the weight menu. */
    function WeightSelect({ value, onChange, 'aria-labelledby': labelledBy }) {
      const t = state.t
      return h(Select, {
        value: String(value),
        // Weights are numbers everywhere else; only the listbox keys on strings.
        onChange: (next) => onChange(Number(next)),
        'aria-labelledby': labelledBy,
        options: WEIGHTS.map((weight) => ({ value: String(weight.value), label: t(weight.label), style: { fontWeight: weight.value } })),
      })
    }

    /** @param {object} props - defaults, its setter, reset, close, and whether it is leaving. @returns {React.ReactElement} the defaults sheet. */
    function SettingsSheet({ defaults, onChange, onReset, onClose, closing }) {
      const t = state.t
      const numberField = (key, label, max) => {
        const factor = key === 'maxBytes' ? 1024 * 1024 : 1
        return h(Field, { label }, h('input', {
          className: 'dim-input', type: 'number', min: 0, max: max / factor, step: factor > 1 ? 1 : 16,
          value: Number(defaults[key]) > 0 ? String(defaults[key] / factor) : '', placeholder: t('settings.off'),
          onChange: (event) => {
            const value = Number.parseInt(event.target.value, 10)
            onChange(key, Number.isFinite(value) && value > 0 ? Math.min(value * factor, max) : 0)
          },
        }))
      }
      const slider = (key, unit = 'px') => h(Field, { label: t(`options.${key}`) }, h(Slider, {
        value: key === 'quality' ? Math.round(defaults[key] * 100) : defaults[key],
        min: RANGE[key].min, max: RANGE[key].max, step: RANGE[key].step, unit,
        disabled: key === 'quality' && defaults.format === 'png',
        onChange: (value) => onChange(key, key === 'quality' ? value / 100 : value),
      }))
      return h('section', { className: `dim-sheet${closing ? ' dim-closing' : ''}`, role: 'region', 'aria-label': t('settings.title') },
        h('div', { className: 'dim-sheet-head' }, h(Glyph, { name: 'gear', size: 18 }), h('h3', { className: 'dim-sheet-title' }, t('settings.title')), h(IconButton, { icon: 'close', label: t('settings.close'), onClick: onClose })),
        h('div', { className: 'dim-sheet-body' },
          h('p', { className: 'dim-sheet-hint' }, t('settings.hint')),
          h('div', { className: 'dim-sheet-grid' },
            h('div', { className: 'dim-sheet-language' },
              h(Field, { label: t('language.label') }, h(Select, {
                value: languageOf(defaults.language),
                onChange: (value) => onChange('language', value),
                options: LANGUAGES.map((language) => ({ value: language.value, label: language.label ?? t(language.key) })),
              })),
              h('p', { className: 'dim-sheet-language-hint' }, t('language.hint')),
            ),
            numberField('maxWidth', `${t('settings.maxWidth')} (px)`, HARD_MAX_SIDE),
            numberField('maxHeight', `${t('settings.maxHeight')} (px)`, HARD_MAX_SIDE),
            numberField('maxArea', `${t('settings.maxArea')} (px²)`, HARD_MAX_SIDE * HARD_MAX_SIDE),
            numberField('maxBytes', `${t('settings.maxBytes')} (MB)`, HARD_MAX_BYTES),
            h(Field, { label: t('options.format') }, h(Select, {
              value: defaults.format, onChange: (value) => onChange('format', value),
              options: [{ value: 'jpeg', label: 'JPEG' }, { value: 'webp', label: 'WebP' }, { value: 'png', label: 'PNG' }],
            })),
            slider('quality', '%'), slider('gap'), slider('padding'), slider('radius'), slider('captionGap'),
            h(Field, { label: t('options.titleFont') }, h(FontSelect, { value: defaults.titleFont, onChange: (value) => onChange('titleFont', value) })),
            h(Field, { label: t('options.titleWeight') }, h(WeightSelect, { value: defaults.titleWeight, onChange: (value) => onChange('titleWeight', value) })),
            h(Field, { label: t('options.titleColor') }, h(ColorControl, { value: defaults.titleColor, onChange: (value) => onChange('titleColor', value) })),
            h(Field, { label: t('options.captionFont') }, h(FontSelect, { value: defaults.captionFont, onChange: (value) => onChange('captionFont', value) })),
            h(Field, { label: t('options.captionWeight') }, h(WeightSelect, { value: defaults.captionWeight, onChange: (value) => onChange('captionWeight', value) })),
            h(Field, { label: t('options.captionColor') }, h(ColorControl, { value: defaults.captionColor, onChange: (value) => onChange('captionColor', value) })),
            h(Field, { label: t('options.background') }, h(ColorControl, { value: defaults.background, onChange: (value) => onChange('background', value) })),
          ),
        ),
        h('div', { className: 'dim-sheet-foot' }, h('button', { type: 'button', className: 'dim-btn', onClick: onReset }, t('settings.reset')), h('button', { type: 'button', className: 'dim-btn dim-btn-primary', onClick: onClose }, t('settings.done'))),
      )
    }

    /** @param {{onClose: Function, closing: boolean}} props - close handler and whether it is leaving. @returns {React.ReactElement} the usage guide. */
    function GuideSheet({ onClose, closing }) {
      const t = state.t
      const steps = ['guide.add', 'guide.reorder', 'guide.adjust', 'guide.edit', 'guide.replace', 'guide.free', 'guide.text', 'guide.export']
      return h('section', { className: `dim-sheet dim-sheet-guide${closing ? ' dim-closing' : ''}`, role: 'region', 'aria-label': t('guide.title') },
        h('div', { className: 'dim-sheet-head' }, h(Glyph, { name: 'help', size: 18 }), h('h3', { className: 'dim-sheet-title' }, t('guide.title')), h(IconButton, { icon: 'close', label: t('guide.close'), onClick: onClose })),
        h('div', { className: 'dim-sheet-body' },
          h('ul', { className: 'dim-guide-list' }, steps.map((key) => {
            const text = t(key)
            const split = text.search(/[：:]/)
            return h('li', { key }, split < 0 ? text : h(React.Fragment, null, h('strong', null, text.slice(0, split + 1)), text.slice(split + 1)))
          })),
        ),
      )
    }

    /**
     * The editor's own notice channel: one pill above the content, so a result
     * never has to share a line with the buttons that produced it. It carries
     * its own layer instead of living in the footer, which keeps the actions
     * from shifting every time a message comes and goes.
     * @param {{notice: object, closing: boolean}} props - the notice and whether it is leaving.
     * @returns {React.ReactElement} the pill layer.
     */
    function Toast({ notice, closing }) {
      const tone = notice.kind === 'error' ? 'error' : notice.kind === 'ok' ? 'ok' : 'info'
      return h('div', { className: 'dim-toast-layer' },
        h('div', {
          className: `dim-toast dim-toast-${tone}${closing ? ' dim-closing' : ''}`,
          role: 'status', 'aria-live': 'polite', title: notice.detail === undefined ? notice.text : `${notice.text} · ${notice.detail}`,
        },
          h('span', { className: 'dim-toast-icon' }, h(Glyph, { name: tone === 'ok' ? 'checkCircle' : tone === 'error' ? 'alertCircle' : 'help', size: 17 })),
          h('span', { className: 'dim-toast-text' }, notice.text),
          notice.detail === undefined ? null : h('span', { className: 'dim-toast-detail' }, notice.detail),
        ),
      )
    }

    function drawObscuredAnnotation(ctx, bitmap, mark) {
      if (!mark.points.length) return
      const radius = Math.max(1, mark.width) / 2 + 2
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      for (const point of mark.points) {
        minX = Math.min(minX, point.x); minY = Math.min(minY, point.y)
        maxX = Math.max(maxX, point.x); maxY = Math.max(maxY, point.y)
      }
      const x = Math.max(0, Math.floor(minX - radius)), y = Math.max(0, Math.floor(minY - radius))
      const right = Math.min(bitmapWidth(bitmap), Math.ceil(maxX + radius)), bottom = Math.min(bitmapHeight(bitmap), Math.ceil(maxY + radius))
      const width = right - x, height = bottom - y
      if (width <= 0 || height <= 0) return
      const factor = Math.min(1, 2048 / Math.max(width, height))
      const layer = document.createElement('canvas')
      layer.width = Math.max(1, Math.ceil(width * factor)); layer.height = Math.max(1, Math.ceil(height * factor))
      const target = layer.getContext('2d')
      if (!target) return
      if (mark.tool === 'mosaic') {
        const pixels = document.createElement('canvas')
        const size = Math.max(8, mark.width / 3)
        pixels.width = Math.max(1, Math.ceil(width / size)); pixels.height = Math.max(1, Math.ceil(height / size))
        const small = pixels.getContext('2d')
        if (!small) return
        small.drawImage(bitmap, x, y, width, height, 0, 0, pixels.width, pixels.height)
        target.imageSmoothingEnabled = false
        target.drawImage(pixels, 0, 0, layer.width, layer.height)
      } else {
        target.filter = `blur(${Math.max(2, mark.width / 5) * factor}px)`
        target.drawImage(bitmap, x, y, width, height, 0, 0, layer.width, layer.height)
        target.filter = 'none'
      }
      const mask = document.createElement('canvas')
      mask.width = layer.width; mask.height = layer.height
      const brush = mask.getContext('2d')
      if (!brush) return
      brush.strokeStyle = '#000'; brush.lineCap = 'round'; brush.lineJoin = 'round'
      brush.lineWidth = Math.max(1, mark.width) * factor
      brush.beginPath()
      const first = mark.points[0]
      brush.moveTo((first.x - x) * factor, (first.y - y) * factor)
      if (mark.points.length === 1) brush.lineTo((first.x - x) * factor + 0.01, (first.y - y) * factor)
      else for (const point of mark.points.slice(1)) brush.lineTo((point.x - x) * factor, (point.y - y) * factor)
      brush.stroke()
      target.globalCompositeOperation = 'destination-in'
      target.drawImage(mask, 0, 0)
      ctx.drawImage(layer, x, y, width, height)
    }

    function drawAnnotation(ctx, mark) {
      const points = mark.points
      const a = points[0], b = points[points.length - 1]
      if (!a || !b) return
      ctx.save()
      ctx.strokeStyle = mark.color
      ctx.fillStyle = mark.color
      ctx.lineWidth = mark.width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      if (mark.tool === 'pen') {
        ctx.moveTo(a.x, a.y)
        if (points.length === 1) ctx.lineTo(a.x + 0.01, a.y)
        else for (const point of points.slice(1)) ctx.lineTo(point.x, point.y)
      } else if (mark.tool === 'rect') {
        ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y)
      } else if (mark.tool === 'ellipse') {
        ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2)
      } else {
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
      }
      ctx.stroke()
      if (mark.tool === 'arrow') {
        const angle = Math.atan2(b.y - a.y, b.x - a.x)
        const size = Math.max(mark.width * 4, 12)
        ctx.beginPath(); ctx.moveTo(b.x, b.y)
        ctx.lineTo(b.x - size * Math.cos(angle - Math.PI / 6), b.y - size * Math.sin(angle - Math.PI / 6))
        ctx.lineTo(b.x - size * Math.cos(angle + Math.PI / 6), b.y - size * Math.sin(angle + Math.PI / 6))
        ctx.closePath(); ctx.fill()
      }
      ctx.restore()
    }

    function AnnotationOverlay({ item, frame, view, rasterScale, onChange, onCancel, onApply }) {
      const t = state.t
      const [tool, setTool] = useState('pen'), [color, setColor] = useState('#ff2020')
      const [width, setWidth] = useState(() => Math.max(2, Math.round(bitmapWidth(item.bitmap) / 180)))
      const [marks, setMarks] = useState(() => item.annotations || [])
      const original = useRef(item.annotations || []), gesture = useRef(null), rootRef = useRef(null)
      const source = cropPixels(item.bitmap, item.crop)
      const imageScale = Math.max(frame.width / item.width, frame.height / item.height) * clamp(Number(item.zoom) || 1, 0.2, 6)
      const dw = item.width * imageScale, dh = item.height * imageScale
      const dx = frame.x + (frame.width - dw) / 2 - Math.max(0, dw - frame.width) / 2 * clamp(Number(item.offsetX) || 0, -1, 1)
      const dy = frame.y + (frame.height - dh) / 2 - Math.max(0, dh - frame.height) / 2 * clamp(Number(item.offsetY) || 0, -1, 1)
      const point = (event, hit = false) => {
        const rect = rootRef.current.parentElement.getBoundingClientRect(), scale = rasterScale * view.zoom
        if (!scale) return null
        const x = (event.clientX - rect.left - view.x) / scale, y = (event.clientY - rect.top - view.y) / scale
        if (hit && (x < frame.x || x > frame.x + frame.width || y < frame.y || y > frame.y + frame.height || x < dx || x > dx + dw || y < dy || y > dy + dh)) return null
        return { x: source.x + clamp((x - dx) / dw, 0, 1) * source.width, y: source.y + clamp((y - dy) / dh, 0, 1) * source.height }
      }
      const down = (event) => {
        // The drawing surface owns every press here. Only the explicit Move
        // tool lets pointer events through to the preview to pan the view.
        event.stopPropagation()
        if (event.button !== 0) return
        const pos = point(event, true)
        if (!pos) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        gesture.current = { tool, color, width: Number(width) || 1, points: [pos] }
      }
      const move = (event) => {
        if (!gesture.current) return
        event.stopPropagation()
        const current = gesture.current, pos = point(event)
        if (!pos) return
        const next = { ...current, points: current.tool === 'pen' || current.tool === 'mosaic' || current.tool === 'blur' ? [...current.points, pos] : [current.points[0], pos] }
        gesture.current = next; onChange([...marks, next])
      }
      const end = (event, cancel = false) => {
        const current = gesture.current
        if (!current) return
        event.stopPropagation(); gesture.current = null
        if (cancel) { onChange(marks); return }
        const pos = point(event) || current.points[current.points.length - 1]
        const next = { ...current, points: current.tool === 'pen' || current.tool === 'mosaic' || current.tool === 'blur' ? [...current.points, pos] : [current.points[0], pos] }
        const updated = [...marks, next]; setMarks(updated); onChange(updated)
      }
      return h(React.Fragment, null,
        h('div', { ref: rootRef, className: 'dim-annotate-layer', style: tool === 'move' ? { pointerEvents: 'none' } : undefined, onPointerDown: down, onPointerMove: move, onPointerUp: end, onPointerCancel: (event) => end(event, true), onDoubleClick: (event) => event.stopPropagation() }),
        h('div', { className: 'dim-annotate-bar', onPointerDown: (event) => event.stopPropagation() },
          ['move', 'pen', 'rect', 'ellipse', 'arrow', 'line', 'mosaic', 'blur'].map((name) => h('button', { key: name, type: 'button', className: 'dim-free-btn', 'aria-pressed': tool === name, onClick: () => { setTool(name); if (name === 'mosaic' || name === 'blur') setWidth((value) => Math.max(32, value)) } }, t(`edit.${name}`))),
          h('span', { className: 'dim-annotate-field' }, t('edit.color'), h(ColorControl, { value: color, onChange: setColor })),
          h('label', { className: 'dim-annotate-field' }, t('edit.width'), h('input', { className: 'dim-annotate-width', type: 'number', min: 1, max: 200, value: width, onChange: (event) => setWidth(clamp(Number(event.target.value) || 1, 1, 200)) })),
          h('button', { type: 'button', className: 'dim-free-btn', disabled: marks.length === 0, onClick: () => { const updated = marks.slice(0, -1); setMarks(updated); onChange(updated) } }, t('edit.undo')),
          h('button', { type: 'button', className: 'dim-free-btn', onClick: () => { onChange(original.current); onCancel() } }, t('edit.cancel')),
          h('button', { type: 'button', className: 'dim-free-btn', onClick: onApply }, t('edit.apply')),
        ),
      )
    }

    function CropOverlay({ item, onCancel, onApply, saving }) {
      const t = state.t
      const rootRef = useRef(null)
      const imageRef = useRef(null)
      const drag = useRef(null)
      const [bounds, setBounds] = useState(null)
      const [crop, setCrop] = useState(() => item.crop || { left: 0, top: 0, right: 1, bottom: 1 })
      const measure = useCallback(() => {
        const root = rootRef.current, image = imageRef.current
        if (!root || !image) return
        const outer = root.getBoundingClientRect(), rect = image.getBoundingClientRect()
        if (rect.width && rect.height) setBounds({ left: rect.left - outer.left, top: rect.top - outer.top, width: rect.width, height: rect.height })
      }, [])
      useEffect(() => {
        const observer = new ResizeObserver(measure)
        if (rootRef.current) observer.observe(rootRef.current)
        if (imageRef.current) observer.observe(imageRef.current)
        measure()
        return () => observer.disconnect()
      }, [measure])
      const start = (edge) => (event) => {
        if (event.button !== 0 || !bounds || saving) return
        event.preventDefault(); event.stopPropagation()
        rootRef.current.setPointerCapture(event.pointerId)
        drag.current = { edge, x: event.clientX, y: event.clientY, crop, pointer: event.pointerId }
      }
      const move = (event) => {
        event.stopPropagation()
        const active = drag.current
        if (!active || active.pointer !== event.pointerId || !bounds) return
        const dx = (event.clientX - active.x) / bounds.width, dy = (event.clientY - active.y) / bounds.height
        const c = active.crop
        if (active.edge === 'move') {
          const x = clamp(dx, -c.left, 1 - c.right), y = clamp(dy, -c.top, 1 - c.bottom)
          setCrop({ left: c.left + x, right: c.right + x, top: c.top + y, bottom: c.bottom + y })
          return
        }
        const minX = Math.min(1, 2 / bitmapWidth(item.bitmap)), minY = Math.min(1, 2 / bitmapHeight(item.bitmap))
        setCrop({
          left: active.edge.includes('w') ? clamp(c.left + dx, 0, c.right - minX) : c.left,
          right: active.edge.includes('e') ? clamp(c.right + dx, c.left + minX, 1) : c.right,
          top: active.edge.includes('n') ? clamp(c.top + dy, 0, c.bottom - minY) : c.top,
          bottom: active.edge.includes('s') ? clamp(c.bottom + dy, c.top + minY, 1) : c.bottom,
        })
      }
      const end = (event) => { event.stopPropagation(); if (drag.current?.pointer === event.pointerId) drag.current = null }
      return h('div', { ref: rootRef, className: 'dim-crop-overlay', onPointerDown: (event) => event.stopPropagation(), onPointerMove: move, onPointerUp: end, onPointerCancel: end, onDoubleClick: (event) => event.stopPropagation() },
        h('img', { ref: imageRef, className: 'dim-crop-image', src: item.url, alt: item.name, draggable: false, onLoad: measure }),
        bounds ? h('div', { className: 'dim-crop-bounds', style: { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height } },
          h('div', { className: 'dim-crop-frame', style: { left: `${crop.left * 100}%`, top: `${crop.top * 100}%`, width: `${(crop.right - crop.left) * 100}%`, height: `${(crop.bottom - crop.top) * 100}%` }, onPointerDown: start('move') },
            ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((edge) => h('span', { key: edge, className: `dim-crop-handle dim-crop-handle-${edge}`, onPointerDown: start(edge), role: 'presentation' })),
          ),
        ) : null,
        h('div', { className: 'dim-crop-actions' },
          h('button', { type: 'button', className: 'dim-free-btn', disabled: saving, onClick: () => setCrop({ left: 0, top: 0, right: 1, bottom: 1 }) }, t('crop.reset')),
          h('button', { type: 'button', className: 'dim-free-btn', disabled: saving, onClick: onCancel }, t('crop.cancel')),
          h('button', { type: 'button', className: 'dim-free-btn', disabled: saving || !bounds, onClick: () => onApply(crop) }, t('crop.apply')),
        ),
        h('div', { className: 'dim-crop-tip' }, t('crop.hint')),
      )
    }

    function MergeDialog({ onClose, attachmentCount, closing }) {
      const t = state.t
      const [defaults, setDefaults] = useState(loadDefaults)
      const [opts, setOpts] = useState(() => ({ ...loadDefaults() }))
      const [items, setItems] = useState([])
      const [editingId, setEditingId] = useState(null)
      const [cropId, setCropId] = useState(null)
      const [replacingIds, setReplacingIds] = useState(() => new Set())
      const [selected, setSelected] = useState(null)
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)
      const [dims, setDims] = useState({ width: 0, height: 0 })
      const [dragOver, setDragOver] = useState(false)
      const [dragIndex, setDragIndex] = useState(null)
      const [dropIndex, setDropIndex] = useState(null)
      const [sheetOpen, setSheetOpen] = useState(false)
      const [guideOpen, setGuideOpen] = useState(false)
      const [freeMode, setFreeMode] = useState(false)
      const [optionTab, setOptionTab] = useState('layout')
      const tabsId = useId()
      const [savedDefault, setSavedDefault] = useState(null)
      const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
      const [layout, setLayout] = useState(null)
      const [layoutScale, setLayoutScale] = useState(1)
      const [rasterScale, setRasterScale] = useState(1)
      /** Copy feedback on the button itself: null | 'busy' | 'ok' | 'error'. */
      const [copyState, setCopyState] = useState(null)
      // Surfaces animate out, so each one stays mounted for the length of its
      // exit keyframe. The notice keeps its text in a ref: the state has to be
      // cleared before the pill can finish leaving.
      const sheetSurface = useSurface(sheetOpen, 160)
      const guideSurface = useSurface(guideOpen, 160)
      const toastSurface = useSurface(notice !== null, 180)

      const canvasRef = useRef(null)
      const previewRef = useRef(null)
      const fileInputRef = useRef(null)
      const replaceInputRef = useRef(null)
      const replaceTargetRef = useRef(null)
      const replacementVersionsRef = useRef(new Map())
      const mountedRef = useRef(true)
      const intakeVersionRef = useRef(0)
      const committedItemsRef = useRef([])
      const dialogRef = useRef(null)
      const itemsRef = useRef(items)
      const countRef = useRef(attachmentCount)
      const optsRef = useRef(opts)
      const dragRef = useRef(null)
      const fitRef = useRef('')
      const layoutRef = useRef(null)
      const rasterRef = useRef(1)
      const exportCountRef = useRef(0)
      const deferredReleasesRef = useRef(new Set())
      const pendingMoveRef = useRef(null)
      const moveFrameRef = useRef(0)
      const lastNoticeRef = useRef(null)

      const retireImage = useCallback((item) => {
        if (exportCountRef.current > 0) deferredReleasesRef.current.add(item)
        else releaseImage(item)
      }, [])

      itemsRef.current = items
      optsRef.current = opts

      useEffect(() => {
        countRef.current = attachmentCount
      }, [attachmentCount])

      useEffect(() => {
        mountedRef.current = true
        dialogRef.current?.focus()
        return () => {
          mountedRef.current = false
          intakeVersionRef.current += 1
          const owned = new Map([...committedItemsRef.current, ...itemsRef.current].map((item) => [item.bitmap, item]))
          for (const item of owned.values()) retireImage(item)
        }
      }, [retireImage])

      useEffect(() => {
        const bitmaps = new Set(items.map((item) => item.bitmap))
        for (const item of committedItemsRef.current) {
          if (!bitmaps.has(item.bitmap)) retireImage(item)
        }
        committedItemsRef.current = items
      }, [items, retireImage])

      useEffect(() => {
        if (savedDefault === null) return undefined
        const timer = window.setTimeout(() => setSavedDefault(null), 1200)
        return () => window.clearTimeout(timer)
      }, [savedDefault])

      // A finished copy keeps its own state on the button for a moment, then
      // returns to the plain copy affordance on its own.
      useEffect(() => {
        if (copyState !== 'ok' && copyState !== 'error') return undefined
        const timer = window.setTimeout(() => setCopyState(null), 2000)
        return () => window.clearTimeout(timer)
      }, [copyState])

      // A result is a notification, not a log: it shows for long enough to be
      // read and then retires on its own. Failures stay up longer because they
      // usually ask the reader to do something.
      useEffect(() => {
        if (notice !== null) lastNoticeRef.current = notice
        if (notice === null || notice.kind === 'info') return undefined
        const timer = window.setTimeout(() => setNotice(null), notice.kind === 'error' ? 4200 : 2600)
        return () => window.clearTimeout(timer)
      }, [notice])

      /** Drops every free-edit frame so the arrangement lays the images out again. */
      const clearFreeBoxes = useCallback(() => {
        setItems((prev) => (prev.some((item) => item.box) ? prev.map((item) => (item.box ? { ...item, box: null } : item)) : prev))
      }, [])

      const setOption = useCallback((key, value) => {
        setOpts((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }))
        // Asking for a different automatic arrangement gives up the manual one.
        if (key === 'arrangement' || key === 'columns' || key === 'rows') clearFreeBoxes()
      }, [clearFreeBoxes])

      const updateDefault = useCallback((key, value) => {
        // The sheet has to read in the language it just picked, so the choice
        // reaches the translate seat before the re-render does.
        if (key === 'language') state.language = languageOf(value)
        setDefaults((prev) => {
          const next = { ...prev, [key]: value }
          saveDefaults(next)
          return next
        })
        // Editing a default in the sheet applies it to the open session too, so
        // the preview always shows what was just changed.
        setOpts((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }))
      }, [])

      const saveDefault = useCallback(
        (key) => {
          updateDefault(key, optsRef.current[key])
          setSavedDefault(key)
        },
        [updateDefault],
      )

      const resetDefaults = useCallback(() => {
        const next = { ...BUILTIN }
        state.language = languageOf(next.language)
        saveDefaults(next)
        setDefaults(next)
        setOpts(next)
      }, [])

      const replaceFile = useCallback(async (id, file) => {
        const version = uid()
        replacementVersionsRef.current.set(id, version)
        setReplacingIds((prev) => new Set(prev).add(id))
        try {
          const bitmap = await decodeImage(file)
          if (!mountedRef.current || replacementVersionsRef.current.get(id) !== version || !itemsRef.current.some((item) => item.id === id)) {
            bitmap.close?.()
            return
          }
          const url = URL.createObjectURL(file)
          setItems((prev) => prev.map((item) => item.id === id ? {
            ...item, name: file.name || 'image', bitmap, url,
            width: bitmapWidth(bitmap), height: bitmapHeight(bitmap), crop: null, annotations: [], zoom: 1, offsetX: 0, offsetY: 0,
          } : item))
          setSelected(id)
          setNotice({ kind: 'ok', text: t('ok.replaced') })
          return true
        } catch {
          if (mountedRef.current && replacementVersionsRef.current.get(id) === version && itemsRef.current.some((item) => item.id === id)) {
            setNotice({ kind: 'error', text: `${t('error.decode')}${file.name || ''}` })
          }
        } finally {
          if (replacementVersionsRef.current.get(id) === version) {
            replacementVersionsRef.current.delete(id)
            if (mountedRef.current) setReplacingIds((prev) => {
              const next = new Set(prev)
              next.delete(id)
              return next
            })
          }
        }
      }, [t])

      const onReplacePick = useCallback((event) => {
        const file = event.target.files?.[0]
        const id = replaceTargetRef.current
        event.target.value = ''
        replaceTargetRef.current = null
        if (file && id) void replaceFile(id, file)
      }, [replaceFile])

      const addFiles = useCallback(
        async (fileList) => {
          const files = Array.from(fileList || []).filter(
            (file) => file && (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '')),
          )
          if (files.length === 0) return
          const loaded = []
          const version = intakeVersionRef.current
          for (const file of files) {
            try {
              const bitmap = await decodeImage(file)
              if (!mountedRef.current || version !== intakeVersionRef.current) {
                bitmap.close?.()
                break
              }
              loaded.push({
                id: uid(),
                name: file.name || 'image',
                bitmap,
                url: URL.createObjectURL(file),
                width: bitmapWidth(bitmap),
                height: bitmapHeight(bitmap),
                caption: '',
                zoom: 1,
                offsetX: 0,
                offsetY: 0,
                box: null,
              })
            } catch {
              if (mountedRef.current) setNotice({ kind: 'error', text: `${t('error.decode')}${file.name || ''}` })
            }
          }
          if (!mountedRef.current || version !== intakeVersionRef.current) {
            loaded.forEach(releaseImage)
          } else if (loaded.length > 0) {
            setItems((prev) => [...prev, ...loaded])
            setSelected((current) => current ?? loaded[0].id)
          }
        },
        [t],
      )

      // File drags are claimed before the host's document-level drop handlers.
      // Internal thumbnail drags keep their normal React event path.
      useEffect(() => {
        let fileDrag = false
        const route = (event) => {
          const types = Array.from(event.dataTransfer?.types || [])
          const isFile = types.includes('Files') || (event.type === 'dragleave' && fileDrag)
          if (!isFile) return
          event.preventDefault()
          event.stopImmediatePropagation()
          if (event.type === 'drop') {
            fileDrag = false
            setDragOver(false)
            if (event.dataTransfer?.files?.length) void addFiles(event.dataTransfer.files)
          } else if (event.type === 'dragleave') {
            if (!event.relatedTarget) { fileDrag = false; setDragOver(false) }
          } else {
            fileDrag = true
            setDragOver(true)
          }
        }
        const names = ['dragenter', 'dragover', 'dragleave', 'drop']
        for (const name of names) window.addEventListener(name, route, true)
        return () => { for (const name of names) window.removeEventListener(name, route, true) }
      }, [addFiles])

      const removeItem = useCallback((id) => {
        replacementVersionsRef.current.delete(id)
        setReplacingIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        setItems((prev) => prev.filter((item) => item.id !== id))
        setSelected((current) => (current === id ? null : current))
        setCropId((current) => current === id ? null : current)
      }, [])

      const moveItem = useCallback((from, to) => {
        setItems((prev) => {
          if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev
          const copy = prev.slice()
          const [moved] = copy.splice(from, 1)
          copy.splice(to, 0, moved)
          return copy
        })
      }, [])

      const updateCaption = useCallback((id, caption) => {
        setItems((prev) => prev.map((item) => (item.id === id ? { ...item, caption } : item)))
      }, [])

      const patchItem = useCallback((id, patch) => {
        setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
      }, [])

      const clearAll = useCallback(() => {
        intakeVersionRef.current += 1
        replacementVersionsRef.current.clear()
        setReplacingIds(new Set())
        setItems([])
        setCropId(null)
        setSelected(null)
        setNotice(null)
        fitRef.current = ''
      }, [])

      // Paste anywhere in the page while the dialog is open, and take the event
      // before the composer's document-level file router sees it. Synthetic
      // events are the dialog's own insert-into-composer dispatch, not a paste.
      useEffect(() => {
        const onPaste = (event) => {
          if (event.isTrusted === false) return
          if (event.clipboardData === null) return
          const files = []
          for (const entry of event.clipboardData.items) {
            if (entry.kind !== 'file') continue
            const file = entry.getAsFile()
            if (file !== null && file.type.startsWith('image/')) files.push(file)
          }
          if (files.length === 0) return
          event.preventDefault()
          event.stopPropagation()
          void addFiles(files)
        }
        document.addEventListener('paste', onPaste, true)
        return () => document.removeEventListener('paste', onPaste, true)
      }, [addFiles])

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          // An open listbox or colour picker owns the key first: one Escape
          // dismisses the innermost surface, never the whole editor.
          if (popoverCount > 0) return
          event.stopPropagation()
          if (cropId !== null) { if (!busy) setCropId(null) }
          else if (editingId !== null) setEditingId(null)
          else if (sheetOpen) setSheetOpen(false)
          else if (guideOpen) setGuideOpen(false)
          else if (freeMode) setFreeMode(false)
          else onClose()
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [onClose, sheetOpen, guideOpen, freeMode, editingId, cropId, busy])

      // Live preview: one relayout and repaint per displayed frame. The view
      // transform is re-fitted whenever the layout size changes, so a new
      // arrangement always starts fully visible.
      useEffect(() => {
        const canvas = canvasRef.current
        if (canvas === null) return undefined
        const ready = items.filter((item) => item.bitmap)
        if (ready.length === 0) {
          setDims({ width: 0, height: 0 })
          setLayout(null)
          layoutRef.current = null
          canvas.width = 1
          canvas.height = 1
          return undefined
        }
        // A timer that every new event restarts would starve a gesture: a drag,
        // a resize handle, a slider and the wheel all fire faster than 80 ms, so
        // the canvas would hold still for the whole gesture and jump at the end.
        // A frame callback keeps at most one pass per frame instead.
        const frame = window.requestAnimationFrame(() => {
          try {
            const computed = computeLayout(ready, opts)
            const layout = computed.layout
            setDims({ width: layout.width, height: layout.height })
            const factor = Math.min(1, PREVIEW_MAX_SIDE / Math.max(layout.width, layout.height))
            paint(canvas, layout, opts, ready, factor)
            // The free-edit overlay positions itself from the live layout, so
            // both the layout and its raster factor are kept for rendering.
            layoutRef.current = layout
            rasterRef.current = factor
            setLayout(layout)
            setLayoutScale(computed.scale)
            setRasterScale(factor)
            const preview = previewRef.current
            // Refit only when the composition's own size changes, so typing a
            // caption never throws away the user's zoom and pan.
            const fitKey = `${layout.width}x${layout.height}`
            // Never refit mid-drag: a frame that grows the canvas would move the
            // very image the pointer is holding.
            if (preview !== null && dragRef.current === null && fitRef.current !== fitKey) {
              fitRef.current = fitKey
              const rect = preview.getBoundingClientRect()
              const fit = Math.min(
                1,
                (rect.width - 24) / Math.max(1, layout.width * factor),
                (rect.height - 24) / Math.max(1, layout.height * factor),
              )
              setView({
                zoom: fit,
                x: (rect.width - layout.width * factor * fit) / 2,
                y: (rect.height - layout.height * factor * fit) / 2,
              })
            }
          } catch (error) {
            console.error('[dsh-image-merge] preview failed', error)
          }
        })
        return () => window.cancelAnimationFrame(frame)
      }, [items, opts])

      const runExport = useCallback(async () => {
        const ready = itemsRef.current.filter((item) => item.bitmap)
        if (ready.length === 0) {
          setNotice({ kind: 'error', text: t('error.noImages') })
          return null
        }
        exportCountRef.current += 1
        try {
          const result = await encodeComposition(ready, optsRef.current)
          if (result === null) setNotice({ kind: 'error', text: t('error.encode') })
          return result
        } finally {
          exportCountRef.current -= 1
          if (exportCountRef.current === 0) {
            for (const item of deferredReleasesRef.current) releaseImage(item)
            deferredReleasesRef.current.clear()
          }
        }
      }, [t])

      const onDownload = useCallback(async () => {
        setBusy(true)
        setNotice(null)
        try {
          const result = await runExport()
          if (result === null) return
          downloadBlob(result.blob, timestampName(EXT[optsRef.current.format] || 'jpg'))
          setNotice({ kind: 'ok', text: t('ok.downloaded'), detail: `${result.width} × ${result.height} · ${formatBytes(result.blob.size)}` })
        } catch (error) {
          console.error('[dsh-image-merge] download failed', error)
          setNotice({ kind: 'error', text: t('error.encode') })
        } finally {
          setBusy(false)
        }
      }, [runExport, t])

      const onCopy = useCallback(async () => {
        setBusy(true)
        setNotice(null)
        setCopyState('busy')
        try {
          const result = await runExport()
          if (result === null) {
            setNotice(null)
            setCopyState('error')
            return
          }
          const png = result.blob.type === 'image/png' ? result.blob : await canvasToBlob(result.canvas, 'image/png')
          if (png === null) {
            setNotice(null)
            setCopyState('error')
            return
          }
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
          setCopyState('ok')
        } catch (error) {
          console.error('[dsh-image-merge] copy failed', error)
          setNotice(null)
          setCopyState('error')
        } finally {
          setBusy(false)
        }
      }, [runExport])

      const onInsert = useCallback(async () => {
        setBusy(true)
        setNotice(null)
        try {
          const result = await runExport()
          if (result === null) {
            setBusy(false)
            return
          }
          const before = countRef.current
          const name = timestampName(EXT[optsRef.current.format] || 'jpg')
          const file = new File([result.blob], name, { type: result.blob.type || 'image/jpeg' })
          const transfer = new DataTransfer()
          transfer.items.add(file)
          // The composer's document-level file router owns attachment intake, so
          // hand it the file the same way a real paste does and confirm that the
          // draft actually gained an attachment.
          document.dispatchEvent(
            new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }),
          )
          window.setTimeout(() => {
            setBusy(false)
            if (countRef.current === before) {
              setNotice({ kind: 'error', text: t('error.insert') })
            } else {
              setNotice({ kind: 'ok', text: t('ok.inserted') })
              onClose()
            }
          }, 700)
        } catch (error) {
          console.error('[dsh-image-merge] insert failed', error)
          setBusy(false)
          setNotice({ kind: 'error', text: t('error.insert') })
        }
      }, [onClose, runExport, t])

      const onPick = useCallback(
        (event) => {
          const files = event.target.files
          if (files !== null && files.length > 0) void addFiles(files)
          event.target.value = ''
        },
        [addFiles],
      )

      const onDrop = useCallback(
        (event) => {
          event.preventDefault()
          event.stopPropagation()
          setDragOver(false)
          const files = event.dataTransfer?.files
          if (files !== null && files !== undefined && files.length > 0) {
            void addFiles(files)
            return
          }
          const raw = event.dataTransfer?.getData(DRAG_TYPE)
          if (raw === undefined || raw === '') return
          const from = Number.parseInt(raw, 10)
          const to = Number.parseInt(event.currentTarget.dataset.index ?? '', 10)
          if (Number.isFinite(from) && Number.isFinite(to)) moveItem(from, to)
          setDragIndex(null)
          setDropIndex(null)
        },
        [addFiles, moveItem],
      )

      const onDragOver = useCallback((event) => {
        event.preventDefault()
        setDragOver(true)
      }, [])

      const onDragLeave = useCallback(() => setDragOver(false), [])

      // ---- preview view transform -------------------------------------------
      const zoomTo = useCallback((nextZoom, clientX, clientY) => {
        const preview = previewRef.current
        if (preview === null) return
        setView((prev) => {
          const zoom = clamp(nextZoom, 0.1, 8)
          if (Math.abs(zoom - prev.zoom) < 1e-4) return prev
          const rect = preview.getBoundingClientRect()
          const cx = clientX === undefined ? rect.width / 2 : clientX - rect.left
          const cy = clientY === undefined ? rect.height / 2 : clientY - rect.top
          const ratio = zoom / prev.zoom
          return { zoom, x: cx - (cx - prev.x) * ratio, y: cy - (cy - prev.y) * ratio }
        })
      }, [])

      useEffect(() => {
        const preview = previewRef.current
        if (preview === null) return undefined
        const onWheel = (event) => {
          event.preventDefault()
          if (cropId !== null) return
          // In free edit a wheel over the selected frame scales that image;
          // everywhere else it still zooms the view.
          if (freeMode) {
            const ready = itemsRef.current.filter((item) => item.bitmap)
            const index = ready.findIndex((item) => item.id === selected)
            const canvasLayout = layoutRef.current
            const block = index < 0 || canvasLayout === null
              ? undefined
              : canvasLayout.blocks.find((entry) => entry.kind === 'image' && entry.index === index)
            if (block !== undefined) {
              const rect = preview.getBoundingClientRect()
              const unit = rasterRef.current * view.zoom
              const left = view.x + block.x * unit
              const top = view.y + block.y * unit
              const x = event.clientX - rect.left
              const y = event.clientY - rect.top
              if (x >= left && x <= left + block.width * unit && y >= top && y <= top + block.height * unit) {
                const item = ready[index]
                patchItem(item.id, { zoom: clamp((Number(item.zoom) || 1) * Math.exp(-event.deltaY * 0.0018), 0.2, 6) })
                return
              }
            }
          }
          zoomTo(view.zoom * Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY)
        }
        preview.addEventListener('wheel', onWheel, { passive: false })
        return () => preview.removeEventListener('wheel', onWheel)
      }, [freeMode, patchItem, selected, view, zoomTo, cropId])

      const onPointerDown = useCallback(
        (event) => {
          const preview = previewRef.current
          if (preview === null) return
          preview.setPointerCapture?.(event.pointerId)
          const rect = preview.getBoundingClientRect()
          const canvas = canvasRef.current
          const ready = itemsRef.current.filter((item) => item.bitmap)
          if (canvas === null || ready.length === 0) return
          const computed = computeLayout(ready, optsRef.current)
          const layout = computed.layout
          const unit = computed.scale > 0 ? computed.scale : 1
          const factor = Math.min(1, PREVIEW_MAX_SIDE / Math.max(layout.width, layout.height))
          const scale = factor * view.zoom
          const lx = (event.clientX - rect.left - view.x) / scale
          const ly = (event.clientY - rect.top - view.y) / scale
          const hit = layout.blocks.find(
            (block) => block.kind === 'image' && lx >= block.x && lx <= block.x + block.width && ly >= block.y && ly <= block.y + block.height,
          )
          const item = hit === undefined ? undefined : ready[hit.index]
          if (editingId !== null) {
            dragRef.current = { mode: 'view', startX: event.clientX, startY: event.clientY, originX: view.x, originY: view.y }
            preview.classList.add('dim-panning')
            return
          }
          if (freeMode) {
            // Free edit: dragging an image moves its own frame, and empty space
            // still pans the view. `unitScale` converts a screen delta into the
            // unscaled layout units a stored box is kept in.
            if (item === undefined || hit === undefined) {
              setSelected(null)
              dragRef.current = { mode: 'view', startX: event.clientX, startY: event.clientY, originX: view.x, originY: view.y }
              preview.classList.add('dim-panning')
              return
            }
            setSelected(item.id)
            dragRef.current = {
              mode: 'move',
              index: hit.index,
              startX: event.clientX,
              startY: event.clientY,
              unitScale: (scale > 0 ? scale : 1) * unit,
              box: { x: hit.x / unit, y: hit.y / unit, width: hit.width / unit, height: hit.height / unit },
            }
            return
          }
          dragRef.current = {
            mode: item === undefined ? 'view' : 'image',
            index: hit === undefined ? -1 : hit.index,
            startX: event.clientX,
            startY: event.clientY,
            originX: view.x,
            originY: view.y,
            originOffsetX: item?.offsetX ?? 0,
            originOffsetY: item?.offsetY ?? 0,
            frame: hit,
            scale,
          }
          if (item !== undefined) setSelected(item.id)
          preview.classList.add('dim-panning')
        },
        [freeMode, editingId, view.x, view.y, view.zoom],
      )

      const onPointerMove = useCallback((event) => {
        const drag = dragRef.current
        if (drag === null) return
        const dx = event.clientX - drag.startX
        const dy = event.clientY - drag.startY
        if (drag.mode === 'view') {
          setView((prev) => ({ ...prev, x: drag.originX + dx, y: drag.originY + dy }))
          return
        }
        const ready = itemsRef.current.filter((item) => item.bitmap)
        const item = ready[drag.index]
        if (item === undefined) return
        const step = drag.unitScale > 0 ? drag.unitScale : 1
        if (drag.mode === 'move') {
          patchItem(item.id, {
            box: {
              x: Math.max(0, drag.box.x + dx / step),
              y: Math.max(0, drag.box.y + dy / step),
              width: drag.box.width,
              height: drag.box.height,
            },
          })
          return
        }
        if (drag.mode === 'resize') {
          const box = drag.box
          const west = drag.corner.includes('w')
          const north = drag.corner.includes('n')
          let left = box.x
          let top = box.y
          let right = box.x + box.width
          let bottom = box.y + box.height
          if (west) left = clamp(left + dx / step, 0, right - MIN_FREE_SIDE)
          else right = Math.max(right + dx / step, left + MIN_FREE_SIDE)
          if (north) top = clamp(top + dy / step, 0, bottom - MIN_FREE_SIDE)
          else bottom = Math.max(bottom + dy / step, top + MIN_FREE_SIDE)
          if (event.shiftKey && box.width > 0 && box.height > 0) {
            const ratio = box.width / box.height
            if ((right - left) / (bottom - top) > ratio) {
              const width = (bottom - top) * ratio
              if (west) left = right - width
              else right = left + width
            } else {
              const height = (right - left) / ratio
              if (north) top = bottom - height
              else bottom = top + height
            }
          }
          patchItem(item.id, {
            box: {
              x: Math.max(0, left),
              y: Math.max(0, top),
              width: Math.max(MIN_FREE_SIDE, right - left),
              height: Math.max(MIN_FREE_SIDE, bottom - top),
            },
          })
          return
        }
        if (drag.frame === undefined) return
        const zoom = clamp(Number(item.zoom) || 1, 0.2, 6)
        const scale = Math.max(drag.frame.width / item.width, drag.frame.height / item.height) * zoom
        const overflowX = Math.max(1e-3, (item.width * scale - drag.frame.width) / 2)
        const overflowY = Math.max(1e-3, (item.height * scale - drag.frame.height) / 2)
        const viewScale = drag.scale || 1
        patchItem(item.id, {
          offsetX: clamp(drag.originOffsetX + dx / viewScale / overflowX, -1, 1),
          offsetY: clamp(drag.originOffsetY + dy / viewScale / overflowY, -1, 1),
        })
      }, [patchItem])

      /**
       * Pointer events can arrive faster than the display refreshes, and each
       * one costs a full relayout and repaint. Only the newest sample matters,
       * because every box is derived from the drag's origin rather than
       * accumulated, so the handler applies at most one sample per frame.
       */
      const onPreviewPointerMove = useCallback((event) => {
        if (dragRef.current === null) return
        pendingMoveRef.current = { clientX: event.clientX, clientY: event.clientY, shiftKey: event.shiftKey === true }
        if (moveFrameRef.current !== 0) return
        moveFrameRef.current = window.requestAnimationFrame(() => {
          moveFrameRef.current = 0
          const sample = pendingMoveRef.current
          pendingMoveRef.current = null
          if (sample !== null) onPointerMove(sample)
        })
      }, [onPointerMove])

      const endDrag = useCallback(() => {
        if (moveFrameRef.current !== 0) {
          window.cancelAnimationFrame(moveFrameRef.current)
          moveFrameRef.current = 0
        }
        // Apply the sample the cancelled frame was holding, so the frame the
        // pointer let go of is the frame that stays.
        const sample = pendingMoveRef.current
        pendingMoveRef.current = null
        if (sample !== null && dragRef.current !== null) onPointerMove(sample)
        dragRef.current = null
        previewRef.current?.classList.remove('dim-panning')
      }, [onPointerMove])

      const resetView = useCallback(() => {
        const preview = previewRef.current
        const canvas = canvasRef.current
        if (!preview || !canvas) return
        const { width, height } = preview.getBoundingClientRect()
        const zoom = Math.max(0.01, Math.min(1, (width - 32) / Math.max(1, canvas.width), (height - 32) / Math.max(1, canvas.height)))
        setView({ zoom, x: (width - canvas.width * zoom) / 2, y: (height - canvas.height * zoom) / 2 })
      }, [])

      useEffect(() => {
        const preview = previewRef.current
        if (!preview) return undefined
        const observer = new ResizeObserver(() => resetView())
        observer.observe(preview)
        return () => observer.disconnect()
      }, [resetView])

      useEffect(() => {
        if (editingId !== null && !items.some((item) => item.id === editingId && item.bitmap)) setEditingId(null)
      }, [editingId, items])

      const cropItem = items.find((item) => item.id === cropId)
      const applyCrop = (crop) => {
        if (!cropItem || busy) return
        const area = cropPixels(cropItem.bitmap, crop)
        patchItem(cropItem.id, { crop, width: area.width, height: area.height, zoom: 1, offsetX: 0, offsetY: 0 })
        setCropId(null)
      }
      const empty = items.length === 0
      const disabled = busy || empty || replacingIds.size > 0 || cropId !== null || editingId !== null
      /** A replacement in flight is the only thing the footer still reports. */
      const busyHint = replacingIds.size > 0 ? t('busy.replacing') : null
      // The pill keeps its last text once `notice` clears, so it can leave
      // with an animation instead of blinking out of the tree.
      const shownNotice = notice !== null ? notice : lastNoticeRef.current

      const field = (key, label, control) => h(Field, { label, onSave: () => saveDefault(key), saved: savedDefault === key }, control)
      const rangeField = (key, unit = 'px') => field(key, t(`options.${key}`), h(Slider, {
        value: key === 'quality' ? Math.round(opts[key] * 100) : opts[key],
        min: RANGE[key].min, max: RANGE[key].max, step: RANGE[key].step, unit,
        disabled: key === 'quality' && opts.format === 'png',
        onChange: (value) => setOption(key, key === 'quality' ? value / 100 : value),
      }))
      const numberField = (key, label, max, placeholder = t('settings.off'), factor = 1, step = 16) => field(key, label, h('input', {
        className: 'dim-input', type: 'number', min: 0, max: max / factor, step: factor > 1 ? 1 : step,
        value: opts[key] > 0 ? String(opts[key] / factor) : '', placeholder,
        onChange: (event) => {
          const value = Number.parseInt(event.target.value, 10)
          setOption(key, Number.isFinite(value) && value > 0 ? Math.min(value * factor, max) : 0)
        },
      }))
      const section = (title, ...children) => h('section', { className: 'dim-option-section' }, h('h3', { className: 'dim-section-title' }, title), ...children)
      // The tabs are text only: the strip is only as wide as the 288px option
      // column, and an icon next to a four-character label would push it into an
      // ellipsis. The inline groups below keep their icons, and the tab strip
      // still reads as the same control as those groups.
      const tabs = [
        { value: 'layout', label: t('tabs.layout') },
        { value: 'text', label: t('tabs.text') },
        { value: 'export', label: t('tabs.export') },
      ]
      const tabKeyDown = (event) => {
        const current = tabs.findIndex((tab) => tab.value === optionTab)
        let next
        if (event.key === 'ArrowRight') next = (current + 1) % tabs.length
        else if (event.key === 'ArrowLeft') next = (current + tabs.length - 1) % tabs.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = tabs.length - 1
        else return
        event.preventDefault()
        setOptionTab(tabs[next].value)
        event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next]?.focus()
      }

      // The free-edit frame of the selected image, in the window's own pixels.
      const ready = items.filter((item) => item.bitmap)
      const selectedIndex = ready.findIndex((item) => item.id === selected)
      const selectedBlock = freeMode && editingId === null && layout !== null && selectedIndex >= 0
        ? layout.blocks.find((block) => block.kind === 'image' && block.index === selectedIndex) || null
        : null
      const screenScale = rasterScale * view.zoom
      const screenFrame = selectedBlock === null ? null : {
        left: view.x + selectedBlock.x * screenScale,
        top: view.y + selectedBlock.y * screenScale,
        width: selectedBlock.width * screenScale,
        height: selectedBlock.height * screenScale,
      }

      /** @param {string} corner - 'nw' | 'ne' | 'sw' | 'se'. @returns {Function} the handle's pointer handler. */
      const onFreeHandleDown = (corner) => (event) => {
        if (event.button !== 0 || selectedBlock === null || screenFrame === null) return
        event.preventDefault()
        event.stopPropagation()
        previewRef.current?.setPointerCapture?.(event.pointerId)
        const unit = layoutScale > 0 ? layoutScale : 1
        dragRef.current = {
          mode: 'resize',
          corner,
          index: selectedIndex,
          startX: event.clientX,
          startY: event.clientY,
          unitScale: (screenScale > 0 ? screenScale : 1) * unit,
          box: {
            x: selectedBlock.x / unit,
            y: selectedBlock.y / unit,
            width: selectedBlock.width / unit,
            height: selectedBlock.height / unit,
          },
        }
      }

      /**
       * Free edit takes over the arrangement: every image is pinned to the
       * frame it already has, so switching the mode on moves nothing.
       */
      const enterFreeMode = () => {
        const ready = itemsRef.current.filter((item) => item.bitmap)
        const computed = computeLayout(ready, optsRef.current)
        const unit = computed.scale > 0 ? computed.scale : 1
        const frames = new Map()
        for (const block of computed.layout.blocks) {
          if (block.kind !== 'image') continue
          const item = ready[block.index]
          if (item === undefined || item.box) continue
          frames.set(item.id, { x: block.x / unit, y: block.y / unit, width: block.width / unit, height: block.height / unit })
        }
        if (frames.size > 0) {
          setItems((prev) => prev.map((item) => (frames.has(item.id) ? { ...item, box: frames.get(item.id) } : item)))
        }
        setFreeMode(true)
        setSelected((current) => current ?? ready[0]?.id ?? null)
      }

      const exitFreeMode = () => {
        setFreeMode(false)
        dragRef.current = null
      }

      const resetFreeBoxes = () => {
        dragRef.current = null
        clearFreeBoxes()
      }

      return h('div', {
        className: `dim-backdrop${closing ? ' dim-closing' : ''}`,
        onPointerDown: (event) => { if (event.target === event.currentTarget) onClose() },
        onDragOver, onDrop,
      }, h('div', {
        ref: dialogRef, className: `dim-dialog${closing ? ' dim-closing' : ''}`, role: 'dialog', 'aria-label': t('dialog.title'), tabIndex: -1,
        // The composer accepts generated attachments while this non-modal dialog is open.
        onDragOver, onDragLeave, onDrop,
      },
        h('header', { className: 'dim-header' },
          h('div', { className: 'dim-header-mark' }, h(CollageGlyph)),
          h('h2', { className: 'dim-title' }, t('dialog.title')),
          h('span', { className: 'dim-limit' }, t('dialog.subtitle')),
          h(IconButton, { icon: 'close', label: t('dialog.close'), className: 'dim-close', onClick: onClose }),
        ),
        h('div', { className: 'dim-main' },
          h('section', { className: 'dim-left', 'aria-label': t('list.title') },
            h('div', { className: 'dim-panel-heading' },
              h('h3', { className: 'dim-panel-title' }, t('list.title')),
              h('span', { className: 'dim-count' }, items.length),
              h(IconButton, { icon: 'trash', label: t('list.clear'), className: 'dim-danger', onClick: clearAll, disabled: empty }),
            ),
            h('button', { type: 'button', className: `dim-dropzone${dragOver ? ' dim-dropzone-active' : ''}`, onClick: () => fileInputRef.current?.click() },
              h(Glyph, { name: 'upload', size: 22 }),
              h('span', { className: 'dim-dropzone-copy' }, h('span', { className: 'dim-dropzone-title' }, t('dropzone.title')), h('span', { className: 'dim-dropzone-hint' }, t('dropzone.hint'))),
            ),
            h('input', { ref: fileInputRef, type: 'file', accept: 'image/*', multiple: true, hidden: true, onChange: onPick, 'aria-label': t('list.add') }),
            h('input', { ref: replaceInputRef, type: 'file', accept: 'image/*', hidden: true, onChange: onReplacePick, 'aria-label': t('list.replace') }),
            h('p', { className: 'dim-list-hint' }, empty ? t('list.emptyHint') : t('list.dragHint')),
            h('ul', { className: 'dim-list' }, items.map((item, index) => h('li', {
              key: item.id,
              className: `dim-item${item.id === selected ? ' dim-selected' : ''}${dragIndex === index ? ' dim-dragging' : ''}${dropIndex === index ? ' dim-drop-target' : ''}`,
              'data-index': index,
              onDragOver: (event) => {
                if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
                event.preventDefault(); event.stopPropagation(); setDropIndex(index)
              },
              onDrop, onClick: () => setSelected(item.id),
            },
              h('div', {
                className: 'dim-thumb-wrap', draggable: true, title: t('list.dragHint'),
                onDragStart: (event) => { event.dataTransfer.setData(DRAG_TYPE, String(index)); event.dataTransfer.effectAllowed = 'move'; setDragIndex(index) },
                onDragEnd: () => { setDragIndex(null); setDropIndex(null) },
              },
                h('img', { className: 'dim-thumb', src: item.url, alt: '', draggable: false }),
                replacingIds.has(item.id) ? h('span', { className: 'dim-thumb-loading', role: 'status', 'aria-label': t('busy.replacing') }, h(Glyph, { name: 'reset', size: 18 })) : null,
                h(IconButton, {
                  icon: 'replace', label: `${t('list.replace')}: ${item.name}`, className: 'dim-replace', draggable: false,
                  onDragStart: (event) => { event.preventDefault(); event.stopPropagation() },
                  onClick: (event) => { event.stopPropagation(); replaceTargetRef.current = item.id; replaceInputRef.current?.click() },
                }),
              ),
              h('div', { className: 'dim-item-body' },
                h('div', { className: 'dim-item-name', title: item.name }, `${index + 1}. ${item.name}`),
                h('div', { className: 'dim-item-size' }, `${item.width} × ${item.height}`),
                h('input', {
                  className: 'dim-input', draggable: false, value: item.caption, placeholder: t('list.captionPlaceholder'),
                  'aria-label': `${index + 1}. ${t('list.captionLabel')}`,
                  onDragStart: (event) => { event.preventDefault(); event.stopPropagation() },
                  onChange: (event) => updateCaption(item.id, event.target.value),
                }),
              ),
              h('div', { className: 'dim-item-bottom' },
                h(Slider, { label: `${index + 1}. ${t('list.zoom')}`, min: RANGE.zoom.min, max: RANGE.zoom.max, step: RANGE.zoom.step, unit: '%', value: Math.round((Number(item.zoom) || 1) * 100), onChange: (value) => patchItem(item.id, { zoom: value / 100 }) }),
                h('div', { className: 'dim-item-actions' },
                  h(IconButton, { icon: 'reset', label: t('list.reset'), onClick: () => patchItem(item.id, { zoom: 1, offsetX: 0, offsetY: 0, box: null }) }),
                  h(IconButton, { icon: 'up', label: t('list.up'), disabled: index === 0, onClick: () => moveItem(index, index - 1) }),
                  h(IconButton, { icon: 'down', label: t('list.down'), disabled: index === items.length - 1, onClick: () => moveItem(index, index + 1) }),
                  h(IconButton, { icon: 'close', label: t('list.remove'), className: 'dim-danger', onClick: () => removeItem(item.id) }),
                ),
              ),
            ))),
          ),
          h('section', { className: 'dim-right', 'aria-label': t('preview.title') },
            h('div', { className: 'dim-preview-tools' },
              h('h3', { className: 'dim-panel-title' }, t('preview.title')),
              h('div', { className: 'dim-preview-controls' },
                h(IconButton, { icon: 'minus', label: t('preview.zoomOut'), disabled: empty, onClick: () => zoomTo(view.zoom / 1.2) }),
                h('span', { className: 'dim-zoomlabel' }, empty ? '—' : `${Math.round(view.zoom * 100)}%`),
                h(IconButton, { icon: 'plus', label: t('preview.zoomIn'), disabled: empty, onClick: () => zoomTo(view.zoom * 1.2) }),
                h('span', { className: 'dim-tool-divider', 'aria-hidden': true }),
                h('button', { type: 'button', className: 'dim-tool', title: t('preview.fit'), disabled: empty, onClick: resetView }, h(Glyph, { name: 'fit', size: 14 }), t('preview.fit')),
              ),
            ),
            h('div', {
              ref: previewRef, className: `dim-preview${freeMode ? ' dim-free' : ''}`, onPointerDown, onPointerMove: onPreviewPointerMove,
              onPointerUp: endDrag, onPointerCancel: endDrag, onDoubleClick: freeMode ? undefined : resetView,
            },
              h('canvas', { ref: canvasRef, className: 'dim-canvas', 'aria-label': t('preview.title'), style: empty ? { display: 'none' } : { transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` } }),
              screenFrame === null ? null : h('div', { className: 'dim-free-layer' },
                h('div', {
                  className: 'dim-free-frame',
                  style: { left: `${screenFrame.left}px`, top: `${screenFrame.top}px`, width: `${screenFrame.width}px`, height: `${screenFrame.height}px` },
                }, ['nw', 'ne', 'sw', 'se'].map((corner) => h('span', {
                  key: corner, className: `dim-free-handle dim-free-handle-${corner}`, role: 'presentation',
                  onPointerDown: onFreeHandleDown(corner),
                }))),
              ),
              editingId !== null && layout ? (() => {
                const index = ready.findIndex((item) => item.id === editingId)
                const frame = layout.blocks.find((block) => block.kind === 'image' && block.index === index)
                return index >= 0 && frame ? h(AnnotationOverlay, { key: editingId, item: ready[index], frame, view, rasterScale, onChange: (annotations) => patchItem(editingId, { annotations }), onCancel: () => setEditingId(null), onApply: () => setEditingId(null) }) : null
              })() : null,
              cropItem ? h(CropOverlay, { key: cropItem.id, item: cropItem, saving: busy, onCancel: () => setCropId(null), onApply: applyCrop }) : null,
              empty || editingId !== null || cropId !== null ? null : h('div', { className: 'dim-free-actions', onPointerDown: (event) => event.stopPropagation() },
                h('button', {
                  type: 'button', className: 'dim-free-btn', disabled: replacingIds.size > 0 || busy,
                  title: t('crop.enter'),
                  onClick: () => setCropId(selected && items.some((item) => item.id === selected) ? selected : items[0].id),
                }, h(Glyph, { name: 'crop', size: 14 }), t('crop.enter')),
                h('button', {
                  type: 'button', className: 'dim-free-btn', disabled: replacingIds.size > 0 || busy,
                  title: t('edit.annotate'),
                  onClick: () => setEditingId(selected && items.some((item) => item.id === selected && item.bitmap) ? selected : items.find((item) => item.bitmap)?.id ?? null),
                }, h(Glyph, { name: 'pen', size: 14 }), t('edit.annotate')),
                freeMode ? h('button', { type: 'button', className: 'dim-free-btn', onClick: resetFreeBoxes }, h(Glyph, { name: 'reset', size: 14 }), t('free.reset')) : null,
                h('button', {
                  type: 'button', className: 'dim-free-btn', 'aria-pressed': freeMode,
                  title: t(freeMode ? 'free.exit' : 'free.enter'),
                  onClick: () => {
                    if (freeMode) {
                      exitFreeMode()
                      return
                    }
                    enterFreeMode()
                  },
                }, h(Glyph, { name: 'free', size: 14 }), t(freeMode ? 'free.exit' : 'free.enter')),
              ),
              freeMode && !empty ? h('p', { className: 'dim-free-tip' }, t('free.hint')) : null,
              empty ? h('div', { className: 'dim-preview-empty', onPointerDown: (event) => event.stopPropagation() },
                h('span', { className: 'dim-empty-glyph' }, h(Glyph, { name: 'image', size: 24 })),
                h('strong', null, t('preview.empty')),
                h('p', null, t('preview.emptyHint')),
                h('button', { type: 'button', className: 'dim-btn', onClick: () => fileInputRef.current?.click() }, h(Glyph, { name: 'plus', size: 14 }), t('list.add')),
              ) : null,
            ),
            h('div', { className: 'dim-stats' },
              h('span', { className: 'dim-dimensions' }, dims.width > 0 ? `${dims.width} × ${dims.height} px` : t('preview.noSize')),
              h('span', { className: 'dim-preview-hint' }, t('preview.hint')),
            ),
          ),
          h('aside', { className: 'dim-inspector', 'aria-label': t('options.titleLabel') },
            h(Subsection, {
              value: optionTab, options: tabs, onChange: setOptionTab, role: 'tablist', className: 'dim-tabs',
              tabId: tabsId, onKeyDown: tabKeyDown, 'aria-label': t('options.titleLabel'),
            }),
            h('div', { className: 'dim-options', id: `${tabsId}-panel`, role: 'tabpanel', 'aria-labelledby': `${tabsId}-${optionTab}`, tabIndex: 0, key: optionTab },
              optionTab === 'layout' ? h(React.Fragment, null,
                section(t('section.arrangement'),
                  field('arrangement', t('options.arrangement'), h(Subsection, { value: opts.arrangement, options: [
                    { value: 'grid', label: t('options.arrangement.grid'), icon: 'grid' },
                    { value: 'horizontal', label: t('options.arrangement.horizontal'), icon: 'horizontal' },
                    { value: 'vertical', label: t('options.arrangement.vertical'), icon: 'vertical' },
                  ], onChange: (value) => setOption('arrangement', value) })),
                  opts.arrangement === 'grid' ? h('div', { className: 'dim-fields-pair' }, numberField('columns', t('options.columns'), 30, t('options.auto'), 1, 1), numberField('rows', t('options.rows'), 30, t('options.auto'), 1, 1)) : null,
                  h('p', { className: 'dim-section-hint' }, t(opts.arrangement === 'grid' ? 'options.gridHint' : 'options.stripHint')),
                ),
                section(t('section.spacing'), rangeField('gap'), rangeField('padding'), rangeField('radius')),
                section(t('section.canvas'), field('background', t('options.background'), h(ColorControl, { value: opts.background, onChange: (value) => setOption('background', value) }))),
              ) : null,
              optionTab === 'text' ? h(React.Fragment, null,
                section(t('section.title'),
                  field('title', t('options.title'), h('input', { className: 'dim-input', value: opts.title, placeholder: t('options.titlePlaceholder'), onChange: (event) => setOption('title', event.target.value) })),
                  rangeField('titleSize'),
                  field('titleColor', t('options.titleColor'), h(ColorControl, { value: opts.titleColor, onChange: (value) => setOption('titleColor', value) })),
                  h('div', { className: 'dim-fields-pair' },
                    field('titleFont', t('options.titleFont'), h(FontSelect, { value: opts.titleFont, onChange: (value) => setOption('titleFont', value) })),
                    field('titleWeight', t('options.titleWeight'), h(WeightSelect, { value: opts.titleWeight, onChange: (value) => setOption('titleWeight', value) })),
                  ),
                ),
                section(t('section.captions'), h('p', { className: 'dim-section-hint' }, t('options.captionHint')), rangeField('captionSize'), rangeField('captionGap'),
                  field('captionColor', t('options.captionColor'), h(ColorControl, { value: opts.captionColor, onChange: (value) => setOption('captionColor', value) })),
                  h('div', { className: 'dim-fields-pair' },
                    field('captionFont', t('options.captionFont'), h(FontSelect, { value: opts.captionFont, onChange: (value) => setOption('captionFont', value) })),
                    field('captionWeight', t('options.captionWeight'), h(WeightSelect, { value: opts.captionWeight, onChange: (value) => setOption('captionWeight', value) })),
                  ),
                ),
                section(t('options.align'), field('align', t('options.align'), h(Subsection, { value: opts.align, options: [
                  { value: 'left', label: t('options.align.left'), icon: 'alignLeft' },
                  { value: 'center', label: t('options.align.center'), icon: 'alignCenter' },
                  { value: 'right', label: t('options.align.right'), icon: 'alignRight' },
                ], onChange: (value) => setOption('align', value) }))),
              ) : null,
              optionTab === 'export' ? h(React.Fragment, null,
                section(t('section.file'),
                  field('format', t('options.format'), h(Subsection, { value: opts.format, options: [ { value: 'jpeg', label: 'JPEG' }, { value: 'webp', label: 'WebP' }, { value: 'png', label: 'PNG' } ], onChange: (value) => setOption('format', value) })),
                  rangeField('quality', '%'),
                  opts.format === 'png' ? h('p', { className: 'dim-section-hint' }, t('options.pngHint')) : null,
                  numberField('maxBytes', `${t('settings.maxBytes')} (MB)`, HARD_MAX_BYTES, t('settings.off'), 1024 * 1024),
                ),
                section(t('section.dimensions'), numberField('width', `${t('options.width')} (px)`, HARD_MAX_SIDE, t('options.widthPlaceholder'))),
                section(t('section.limits'),
                  h('div', { className: 'dim-fields-pair' }, numberField('maxWidth', `${t('settings.maxWidth')} (px)`, HARD_MAX_SIDE), numberField('maxHeight', `${t('settings.maxHeight')} (px)`, HARD_MAX_SIDE)),
                  numberField('maxArea', `${t('settings.maxArea')} (px²)`, HARD_MAX_SIDE * HARD_MAX_SIDE),
                  h('p', { className: 'dim-section-hint' }, t('options.limitsHint')),
                ),
              ) : null,
            ),
          ),
        ),
        h('footer', { className: 'dim-footer' },
          h('div', { className: 'dim-footer-tools' },
            h('button', {
              type: 'button', className: 'dim-settings-btn', title: t('settings.open'), 'aria-label': t('settings.open'),
              'aria-expanded': sheetOpen, onClick: () => { setGuideOpen(false); setSheetOpen((open) => !open) },
            }, h(Glyph, { name: 'gear', size: 17 }), h('span', null, t('settings.open'))),
            h('button', {
              type: 'button', className: 'dim-settings-btn', title: t('guide.open'), 'aria-label': t('guide.open'),
              'aria-expanded': guideOpen, onClick: () => { setSheetOpen(false); setGuideOpen((open) => !open) },
            }, h(Glyph, { name: 'help', size: 17 }), h('span', null, t('guide.open'))),
          ),
          sheetSurface.mounted ? h(SettingsSheet, {
            defaults, onChange: updateDefault, onReset: resetDefaults, closing: sheetSurface.leaving,
            onClose: () => setSheetOpen(false),
          }) : null,
          guideSurface.mounted ? h(GuideSheet, { closing: guideSurface.leaving, onClose: () => setGuideOpen(false) }) : null,
          // A replacement in flight is a status, not a result, so it stays in the
          // footer line; everything the user asked for reports through the pill.
          h('span', { className: 'dim-footer-hint', role: 'status', 'aria-live': 'polite', title: busyHint === null ? undefined : busyHint }, busyHint ?? t('defaults.hint')),
          h('div', { className: 'dim-actions' },
            h('button', { type: 'button', className: 'dim-btn', disabled, onClick: onDownload }, h(Glyph, { name: 'export', size: 15 }), t('action.download')),
            h('button', {
              type: 'button', className: 'dim-btn dim-btn-copy', disabled, onClick: onCopy,
              'data-state': copyState ?? undefined,
              // The button itself carries the outcome, so the label only has to
              // name the state for assistive technology and for the tooltip —
              // which is the only place a failed copy explains itself now.
              title: t(copyState === 'busy' ? 'action.copying' : copyState === 'ok' ? 'action.copied' : copyState === 'error' ? 'error.copy' : 'action.copy'),
              'aria-label': t(copyState === 'busy' ? 'action.copying' : copyState === 'ok' ? 'action.copied' : copyState === 'error' ? 'error.copy' : 'action.copy'),
            },
              h('span', { className: 'dim-btn-wave', 'aria-hidden': true }),
              h('span', { className: 'dim-btn-wave dim-btn-wave-2', 'aria-hidden': true }),
              h(Glyph, { name: copyState === 'busy' ? 'reset' : copyState === 'ok' ? 'check' : copyState === 'error' ? 'close' : 'copy', size: 15 }),
              h('span', { className: 'dim-btn-label' }, t('action.copy')),
            ),
            h('button', { type: 'button', className: 'dim-btn dim-btn-primary', disabled, onClick: onInsert }, h(Glyph, { name: 'insert', size: 15 }), busy ? t('busy.working') : t('action.insert')),
          ),
        ),
        toastSurface.mounted && shownNotice !== null ? h(Toast, { notice: shownNotice, closing: toastSurface.leaving }) : null,
      ))
    }

    /**
     * The compact composer control.
     * @param {{useInput: Function}} props - slot standard props.
     * @returns {React.ReactElement} the control and, while open, its dialog.
     */
    function ImageMergeControl(props) {
      const t = state.t
      const [open, setOpen] = useState(false)
      // Closing is animated, so the dialog outlives the click that closed it.
      const surface = useSurface(open, 200)
      const attachmentCount = props.useInput((input) => input.attachmentIds.length)
      const close = useCallback(() => setOpen(false), [])
      return h(
        React.Fragment,
        null,
        h('style', null, CSS),
        h(
          'button',
          {
            type: 'button',
            className: 'dim-trigger',
            title: t('trigger.title'),
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
            onPointerDown: (event) => event.stopPropagation(),
            onClick: (event) => {
              event.stopPropagation()
              setOpen(true)
            },
          },
          h(CollageGlyph),
          h('span', null, t('trigger.label')),
        ),
        surface.mounted
          ? createPortal(h(MergeDialog, { onClose: close, attachmentCount, closing: surface.leaving }), document.body)
          : null,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        state.host = ctx.locale.bind(NS)
        // A language pack may already own this id (another bundle shipping
        // Traditional text); an occupied catalog keeps its own definition.
        ctx.effect(() => {
          const owned = ctx.locale.getLocale().locales
            .some((entry) => entry.id.toLowerCase() === TRADITIONAL.id.toLowerCase())
          return owned ? () => {} : ctx.locale.addLanguage(TRADITIONAL)
        }, 'dsh-image-merge: Traditional Chinese language')
        ctx.effect(() => ctx.locale.register(NS, { zh, [TRADITIONAL.id]: zhHant, en }), 'dsh-image-merge: dictionaries')
        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.left',
              id: 'dsh-image-merge',
              order: 40,
            },
            ImageMergeControl,
          ),
        )
      },
    }
  },
})
