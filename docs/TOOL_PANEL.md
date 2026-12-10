# 工具参数面板规范

适用于 `tools/<slug>/` 内每个工具的左侧参数面板，以及它与右侧舞台的衔接。目的只有一个：新增或修改工具时，面板里的每一种组件长得一样、用法一样。

和其他文档的分工：颜色、圆角、字号等 token 的定义在 [设计系统](DESIGN_SYSTEM.md)；目录、元数据与运行约束在 [工具标准](TOOL_STANDARD.md)；本文只管面板里放什么、怎么排、每个组件的规格。三者冲突时，token 以设计系统为准，面板组件以本文为准。

工具之间不能互相引用 CSS 或 JS，所以“统一”靠的是每个工具各自拷贝同一份基线（文末）。改动一条规则时，要同步改所有工具和本文。

## 一、结构

```html
<head>
  …
  <script>if(self!==top)document.documentElement.classList.add('embedded')</script>
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
<main class="app-shell">
  <aside class="panel" aria-label="参数">
    <div class="brand">
      <h1>工具名称</h1>
      <p class="intro">一句话说明它做什么。</p>
    </div>
    <div class="panel-body">
      <div class="section"> … </div>
      <div class="section"> … </div>
    </div>
  </aside>
  <section class="stage" aria-label="预览">
    <div class="stage-toolbar"><span>预览</span><span class="meta">1600 × 1600</span></div>
    <div class="canvas-area"><canvas></canvas></div>
  </section>
</main>
</body>
```

- 骨架固定为 `.app-shell > .panel + .stage`，面板内是 `.brand` 加 `.panel-body`：标识块固定在面板顶部，下面一条横线，其余全部内容放进 `.panel-body`，只在横线以下滚动，不会滚到主站窗口的返回按钮底下。类名不能改。
- 面板宽 320–360px、内距 20px，`.panel-body` 纵向滚动；舞台占余下宽度，顶部是 44px 的信息条。
- `<head>` 里那一行脚本必须在样式表之前，它让工具知道自己正被主站窗口承载。

## 二、面板里的内容顺序

1. **标识块**：名称（18px / 600）加一句简介。不放序号、不放 “DPG / 0X”、不放 logo。
2. **生成与导出**：最常用的动作放最上面——随机、上传、导出倍率与格式、导出按钮。
3. **核心参数**：决定画面主体的参数，按“先结构、后笔触、再构图”的顺序分区。
4. **次要与实验性参数**：默认收在折叠分区里。

分区之间用一条细线分隔，分区小标题是 11px / 500 / 大写 / 三级文字色。一个分区建议不超过 6 个控件，超过就拆分或折叠。

## 三、文案

- 界面语言在一个工具内保持一致。参数名可以“中文 + 英文”并列（如 `密度 Density`），但要么全部并列、要么全部不并列。
- 简介只写一句，说清“输入什么、得到什么”。
- **不写操作步骤**。“01 写下文字 / 02 长按…” 这类分步说明不放进面板；操作应当从控件本身看得出来。
- 说明文字（`.hint`）只在操作确实不直观时用，例如“双击色条添加颜色”。一个分区至多一条，不超过两行。
- 按钮文案用动词开头：“导出 PNG”“随机生成”。不用表情符号，不用“点击这里”。
- 数值读数跟在标签右侧，用等宽数字（`tabular-nums`），带单位时单位写在数字后面。

## 四、组件规格

| 组件 | 规格 | 用法 |
| --- | --- | --- |
| 主按钮 `.btn.btn-primary` | 高 32px、圆角 6px、13px / 500，`--primary` 底深色字 | 每个面板至多一个，通常是“导出” |
| 次按钮 `.btn` | 同尺寸，5% 白填充加细边 | 其余动作；并排时用 `.btn-row`，间距 8px，等宽 |
| 图标按钮 `.icon-btn` | 32 × 32px，图标 15px，次文字色 | 必须带 `aria-label` 和 `title` |
| 滑杆 `input[type=range]` | 高 16px；4px 细轨、白色已填充段、16px 白色圆形滑块；**无描边** | 标签在上、读数在标签右侧；需要精确输入时用 `.slider-line` 在右侧加一个 56px 的数字框 |
| 下拉 `select` | 高 32px、圆角 6px；自绘箭头，距右边缘 12px | 菜单从控件下方展开，不盖住控件本身（见第六节的浏览器限制） |
| 数字 / 文本框 `.num-field` `.text-field` | 高 32px、圆角 6px、水平内距 10px | 占位文字用三级文字色 |
| 分段切换 `.seg` | 高 30px，整组一个细边框，项与项之间一条细线 | 2–3 个互斥选项；选中项是 `--hover` 底加主文字色，不反白 |
| 开关 `.switch` | 36 × 20px，开启为白底深色滑块 | 用 `<button role="switch" aria-checked>`；文字在左、开关在右，一行一个（`.switch-row`） |
| 折叠分区 `.collapse` | 标题行高 44px，右侧一个 14px 箭头，展开时旋转 180° | 标题行右侧可以再放一个开关，表示“启用这一组” |
| 颜色 | 32 × 32px 色块加等宽字体的十六进制输入框，并排 | 输入非法值时给出可读提示，不静默忽略 |
| 说明 `.hint` | 12px、三级文字色、行高 1.6 | 见第三节 |

通用规则：

- 控件圆角一律 6px，弹窗 12px；控件高度只有 28、30、32px 三档。
- 控件之间的竖向间距 14px（开关行 12px），并排控件的间距 8px。
- 悬停反馈 150ms ease-out：填充落到 `--hover`、边线加强到 `--line-strong`。
- 键盘焦点统一是 2px 白色描边、偏移 2px。不要去掉 `outline`。
- 禁用态 40% 不透明度，光标恢复默认。
- 滑杆、下拉、滚动条都不使用系统外观。

## 五、舞台

- 信息条左侧写“预览”，右侧放尺寸或状态，12px 次文字色。
- 画布必须随舞台容器等比缩放并完整显示：给 `.canvas-area` 设 `container-type:size`，画布用 `max-width:100cqw; max-height:100cqh`。不要用 `100vh` 减一个固定值来估算可用高度——站内窗口会给舞台加外边距，估算会让画布被裁。
- 画布四周留 22px，圆角 6px，外加一圈细边。
- 没有内容时（等待上传等）在舞台中央放一句次文字色的提示。

## 六、站内嵌入态

工具被主站窗口承载时，`<html>` 上会有 `.embedded`，基线里的同名规则随之生效：

- 页面和面板底色透明，面板右侧分隔线去掉——面板直接落在主站的深色玻璃上。
- 面板顶部留 52px 给窗口左上角的返回按钮；标识块固定在其下方，滚动内容在标识块下的横线处裁切。
- 舞台收成一个深色圆角容器：四周 12px 外距（左侧为 0）、14px 圆角、细边、58% 近黑底。
- 次级与三级文字各提亮一档，以适应玻璃底。
- 面板不显示滚动条（仍可滚动）。
- 窄屏下舞台吸顶并保持不透明，信息条左侧留 64px 给圆点。

两点限制要知道：

- 下拉菜单“从下方展开”依赖 `appearance:base-select`，目前只有较新的 Chrome 内核浏览器支持；其他浏览器退回系统菜单，功能不受影响。
- 不要在工具里使用 `backdrop-filter`：在透明底的 iframe 里它会渲染成一块暗斑。

## 七、响应式与无障碍

- 断点 860px：以下改为单栏，舞台在上并吸顶（高 48vh、至少 280px），面板在下随页面滚动。
- 检查宽度至少 390 / 768 / 1280px，站内嵌入与独立打开两种状态都要看。
- 每个控件都有可见标签或 `aria-label`；`label` 用 `for` 关联到控件。
- 所有功能可用键盘完成；需要长按或悬停的交互，要有键盘等价操作。
- 遵守 `prefers-reduced-motion`。

## 八、新增工具时的检查清单

- [ ] 结构是 `.app-shell > .panel + .stage`，面板内是 `.brand` + `.panel-body`，`<head>` 里有嵌入脚本，且在样式表之前
- [ ] 拷贝了文末的基线样式，没有改动其中的数值
- [ ] 标识块只有名称和一句简介，没有序号
- [ ] 面板里没有分步操作说明；每个分区至多一条说明文字
- [ ] 主按钮只有一个
- [ ] 滑杆无描边；下拉箭头不贴边；控件高度只用 28 / 30 / 32px
- [ ] 画布在站内窗口里完整显示，改变窗口大小和画幅比例后不被裁
- [ ] 站内嵌入态：面板透明、顶部不与圆点重叠、没有滚动条、舞台是圆角容器
- [ ] 390 / 768 / 1280px 三档宽度下没有横向溢出
- [ ] 键盘能走完主要流程，焦点可见

## 九、与现有工具的差异

本文的类名取自 Gradient I、Gradient II、Geometry、Sphere、Pixel、Seal 这一组，它们的面板基本一致。ASCII I 与 ASCII II 是较早接入的，类名不同（如 `.field`、`.slider-row`、`.control-group`），但数值与外观已经对齐。新工具一律用本文的类名；改动旧工具时不必为了改名而改名。

个别工具有自己的专用组件（色标条、模板弹窗、上传区等），它们沿用同一套 token、圆角和控件高度即可，不在本文逐一规定。

## 十、基线样式

新工具把下面整段拷进自己的 `styles.css`，再在其后写工具专用的样式。不要用后面的规则去覆盖基线里的数值；确实需要例外时，在该工具的 QA 记录里写明原因。

```css
/* —— token：值与 docs/DESIGN_SYSTEM.md「工具 token」一致 —— */
:root{color-scheme:dark;--bg:#08090a;--panel:#0f1011;--elevated:oklch(1 0 0 / 5%);--hover:oklch(1 0 0 / 9%);--line:oklch(1 0 0 / 8%);--line-strong:oklch(1 0 0 / 14%);--text:#f7f8f8;--muted:#8a8f98;--faint:#62666d;--accent:#fff;--primary:#e6e6e6;--on-accent:#08090a}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font:13px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,"PingFang SC",sans-serif;font-feature-settings:"cv01","ss03";-webkit-font-smoothing:antialiased}
button,input,select{font:inherit}
button{cursor:pointer}
button:disabled{cursor:default;opacity:.4}
button:focus-visible,input:focus-visible,select:focus-visible,[role=button]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

/* —— 骨架：左侧参数面板 + 右侧舞台 —— */
.app-shell{display:grid;grid-template-columns:minmax(320px,360px) minmax(0,1fr);min-height:100vh}
.panel{height:100vh;overflow-y:auto;overscroll-behavior:contain;border-right:1px solid var(--line);background:var(--panel);padding:20px}
.stage{display:grid;grid-template-rows:44px minmax(0,1fr);min-width:0;background:var(--bg)}
.stage-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 16px;border-bottom:1px solid var(--line);color:var(--muted);font-size:12px}
.stage-toolbar .meta{font-variant-numeric:tabular-nums}
/* 画布按舞台内容区等比缩放：容器多大都完整显示，不要用 100vh 减固定值去估算 */
.canvas-area{display:grid;place-items:center;min-width:0;min-height:0;padding:22px;overflow:hidden;container-type:size}
.canvas-area canvas{display:block;max-width:100cqw;max-height:100cqh;border-radius:6px;box-shadow:0 0 0 1px var(--line)}

/* —— 标识块：只有名称和一句简介 —— */
.brand{margin-bottom:8px}
.brand h1{font-size:18px;line-height:1.3;letter-spacing:-.015em;font-weight:600}
.brand .intro{color:var(--muted);font-size:13px;line-height:1.55;margin-top:8px}

/* —— 分区 —— */
.section{padding:18px 0;border-top:1px solid var(--line)}
.section-title{font-size:11px;font-weight:500;letter-spacing:.06em;color:var(--faint);text-transform:uppercase;margin-bottom:12px}

/* —— 字段行 —— */
.row{margin-bottom:14px}
.row label{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted);margin-bottom:6px}
.row label .val{color:var(--text);font-variant-numeric:tabular-nums}
.two-col{display:flex;gap:8px}
.two-col>div{flex:1;min-width:0}
input[type=range]{width:100%;display:block;margin:8px 0 4px}
.slider-line{display:flex;align-items:center;gap:8px}
.slider-line input[type=range]{flex:1;margin:0}
.slider-line .num{width:56px;flex:none;height:28px;background:var(--elevated);border:1px solid var(--line);border-radius:6px;color:var(--text);font-size:12px;text-align:center;padding:0 4px}
select,.num-field,.text-field{width:100%;height:32px;background-color:var(--elevated);color:var(--text);border:1px solid var(--line);border-radius:6px;padding:0 10px;font-size:13px}
select{cursor:pointer}
.text-field::placeholder{color:var(--faint)}

/* —— 按钮 —— */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:32px;padding:0 12px;border-radius:6px;font-size:13px;font-weight:500;border:1px solid var(--line);background:var(--elevated);color:var(--text);transition:background .15s ease-out,border-color .15s ease-out}
.btn:hover:not(:disabled){background:var(--hover);border-color:var(--line-strong)}
.btn-primary{background:var(--primary);border-color:var(--primary);color:var(--on-accent)}
.btn-primary:hover:not(:disabled){background:#fff;border-color:#fff}
.btn-row{display:flex;gap:8px;margin-bottom:14px}
.btn-row .btn{flex:1}
.icon-btn{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:1px solid var(--line);border-radius:6px;background:var(--elevated);color:var(--muted);transition:color .15s ease-out,border-color .15s ease-out}
.icon-btn:hover{color:var(--text);border-color:var(--line-strong)}
.icon-btn svg{width:15px;height:15px}

/* —— 分段切换 —— */
.seg{display:flex;border:1px solid var(--line);border-radius:6px;overflow:hidden;margin-bottom:14px}
.seg button{flex:1;height:30px;background:transparent;color:var(--muted);border:0;font-size:12px;transition:background .15s ease-out,color .15s ease-out}
.seg button+button{border-left:1px solid var(--line)}
.seg button:hover:not(.active){color:var(--text)}
.seg button.active{background:var(--hover);color:var(--text)}

/* —— 开关 —— */
.switch-row{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--muted);margin-bottom:12px}
.switch{position:relative;flex:none;width:36px;height:20px;border-radius:999px;border:1px solid var(--line);background:var(--elevated);padding:0;transition:background .15s ease-out,border-color .15s ease-out}
.switch .knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--muted);transition:left .15s ease-out,background .15s ease-out}
.switch[aria-checked=true]{background:var(--accent);border-color:var(--accent)}
.switch[aria-checked=true] .knob{left:18px;background:var(--on-accent)}

/* —— 折叠分区 —— */
.collapse{border-top:1px solid var(--line)}
.collapse-head{display:flex;align-items:center;gap:8px;width:100%;height:44px;border:0;background:none;color:var(--muted);font-size:11px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;text-align:left}
.collapse-head:hover{color:var(--text)}
.collapse-head .head-title{flex:1}
.collapse-head .caret{display:inline-flex;transition:transform .15s ease-out}
.collapse-head .caret svg{width:14px;height:14px}
.collapse.open .caret{transform:rotate(180deg)}
.collapse-body{display:none;padding:4px 0 18px}
.collapse.open .collapse-body{display:block}

/* —— 说明文字：只在操作不直观时用 —— */
.hint{font-size:12px;color:var(--faint);line-height:1.6;margin-top:8px}

/* —— 窄屏：舞台吸顶，面板随页面滚动 —— */
@media(max-width:860px){
  .app-shell{grid-template-columns:1fr}
  .stage{grid-row:1;min-height:280px;height:48vh;position:sticky;top:0;z-index:2;border-bottom:1px solid var(--line)}
  .panel{height:auto;overflow:visible;border-right:0}
}

/* —— 站内嵌入：底色交给主站的深色玻璃窗口 —— */
html.embedded,html.embedded body{background:transparent}
html.embedded{--muted:#a6abb3;--faint:#868b93;--line:oklch(1 0 0 / 11%)}
html.embedded .panel{background:transparent;border-right:0}
@media(min-width:861px){
  html.embedded .panel{padding-top:52px}
  html.embedded .stage{margin:12px 12px 12px 0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:rgb(6 7 8 / 58%)}
}
@media(max-width:860px){html.embedded .stage-toolbar{padding-left:64px}}

/* 控件统一：滑杆不用系统外观与描边——4px 细轨、已填充段与圆形滑块，填充段由滑块的 border-image 向两侧延伸画出，无需脚本；
   下拉框自绘箭头并与右边缘留出间距 */
input[type=range]{-webkit-appearance:none;appearance:none;height:16px;padding:0;border:0;border-radius:8px;background:none;overflow:hidden;cursor:pointer;--range-fill:#f7f8f8;--range-track:oklch(1 0 0 / 14%)}
input[type=range]::-webkit-slider-runnable-track{height:16px;border:0;background:none}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:16px;height:16px;border:0;border-radius:50%;background:#fff;border-image:linear-gradient(90deg,var(--range-fill) 50%,var(--range-track) 0) 0 1/calc(50% - 2px) 100vw/0 100vw}
input[type=range]::-moz-range-track{height:16px;border:0;background:none}
input[type=range]::-moz-range-thumb{width:16px;height:16px;border:0;border-radius:50%;background:#fff;border-image:linear-gradient(90deg,var(--range-fill) 50%,var(--range-track) 0) 0 1/calc(50% - 2px) 100vw/0 100vw}
input[type=range]:disabled{cursor:not-allowed}
select{-webkit-appearance:none;appearance:none;padding-left:10px;padding-right:32px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none' stroke='%23a6abb3' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center;background-size:12px}
/* 下拉菜单：支持 appearance:base-select 的浏览器里，菜单改为从控件下方展开的深色浮层（放不下时翻到上方），
   不再用系统弹出菜单盖住控件本身；不支持的浏览器保持系统菜单 */
@supports (appearance:base-select){
  select,select::picker(select){appearance:base-select}
  select{display:flex;align-items:center}
  select::picker-icon{display:none}
  select::picker(select){margin:4px 0;padding:4px;min-width:anchor-size(width);border:1px solid oklch(1 0 0 / 14%);border-radius:8px;background:#1c1d21;color:#f7f8f8;box-shadow:0 12px 32px rgb(0 0 0 / 45%);font-size:13px}
  select option{padding:6px 10px;border-radius:5px;gap:8px;min-height:0;cursor:pointer}
  select option::checkmark{display:none}
  select option:hover,select option:focus-visible{background:oklch(1 0 0 / 9%);outline:0}
  select option:checked{background:oklch(1 0 0 / 14%);font-weight:500}
}
/* 嵌入态不显示参数面板的滚动条（仍可滚动） */
html.embedded .panel,html.embedded .panel *{scrollbar-width:none}
html.embedded .panel::-webkit-scrollbar,html.embedded .panel *::-webkit-scrollbar{display:none}

/* 面板：标识块固定在顶部，其余内容在横线以下滚动，不再滚到返回按钮底下；窄屏下面板随页面滚动，不单独分区 */
.panel{display:flex;flex-direction:column;overflow:hidden;padding-bottom:0}
.panel>.brand{flex:none;margin-bottom:0;padding-bottom:16px;border-bottom:1px solid var(--line)}
.panel-body{flex:1;min-height:0;margin:0 -20px;padding:0 20px 20px;overflow-y:auto;overscroll-behavior:contain}
.panel-body>:first-child{border-top:0}
@media(max-width:860px){.panel{display:block;overflow:visible;padding-bottom:20px}.panel-body{margin:0;padding:0;overflow:visible}}
```
