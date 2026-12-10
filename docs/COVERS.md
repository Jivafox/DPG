# 工具封面替换

每个工具的封面放在 `tools/<slug>/assets/` 下，由 tool.json 的 `cover` 字段指定，首页会实际读取这张图片。

| 工具 | 替换路径 |
| --- | --- |
| ASCII I | `tools/ascii-studio/assets/cover.webp` |
| ASCII II | `tools/ascii-motion/assets/cover.webp` |
| Seal | `tools/wax-seal/assets/cover.webp` |
| Gradient I | `tools/gradient/assets/cover.webp` |
| Gradient II | `tools/gradient-curves/assets/cover.webp` |
| Geometry | `tools/geometry/assets/cover.webp` |
| Sphere | `tools/sphere/assets/cover.png` |
| Pixel | `tools/pixel/assets/cover.webp` |
| Diffuse | `tools/diffuse/assets/cover.webp` |

封面是一张“作品图”，由站点所有者制作并提供，可以带作品标题；Seal 的封面是透明底的印章，直接落在邮票纸面上（投影已烘焙进图片）。首页把封面作为邮票画面显示：画面的宽高比取自图片本身，限制在竖 4:5 到横 8:5 之间，在此范围内不裁切，超出时才居中裁切；越接近竖版，邮票越窄，各枚画面的高度大致相当。

邮票的纸色与版式默认按位置轮换；封面与轮到的纸色不搭时，在 `site/styles/app.css` 里按工具单独指定纸色（目前是 ASCII II、Gradient II、Sphere、Diffuse）。满幅的渐变或色块封面（ASCII II、Gradient I、Gradient II、Geometry）有一个角向纸面淡出，淡出的角同样在该文件里按工具指定。换封面后若主色变了，由协作者一并调整。

当前封面为宽 800px 左右的 WebP（Sphere 沿用 v0.3.0 的 640 × 480px PNG）。

替换步骤：

1. 准备可公开的图片，先在仓库外检查图片可见内容及元数据。原图交给协作者即可：协作者把它缩到宽约 800px、转成 WebP，透明底的图裁掉四周空白并加投影。
2. 覆盖表中对应路径的文件，保持路径和文件名不变；格式变化时同步修改 tool.json 的 cover 字段。
3. 运行 `npm run build`，刷新本地首页；仍看到旧图时强制刷新。不要修改 dist 中的副本，下一次构建会覆盖它。

图片只用于首页邮票，不改变工具运行画面。

新增工具时由协作者提供默认封面，并在 tool.json 设置 `"cover": "assets/cover.png"`。如果想使用 JPG、WebP、SVG 或 AVIF，提供图片后由协作者同步修改 cover 字段；不要只改文件扩展名来伪装格式。

构建会将 cover 字段写入 catalog，并复制图片。省略 cover 时显示编号占位；已配置但文件不存在时阻断构建；网络或图片解码失败时回退为编号，工具入口仍可使用。封面和名称已在同一卡片内呈现，因此图片为装饰内容，不重复播报名称。

更新公开网站仍需重新构建、检查和经确认发布，仅替换本地图片不会自动推送或上线。

## Logo

站点 Logo 位于 `site/assets/mark.svg`，由菜单栏标识与浏览器 favicon 共用。当前图形为白色放射形标记与圆点；页眉把它当作蒙版并填以白色，因此只取形状、不取颜色；页眉里它还会经过液态滤镜变形，过细的线条会被融掉，图形宜保持饱满。替换时保留 SVG 文件名与有效 viewBox，使用单色不透明图形，检查小尺寸辨识度与透明背景；先审核可见图形和元数据，再重新构建，检查菜单栏与浏览器图标。不要直接修改 `dist/assets/mark.svg`。
