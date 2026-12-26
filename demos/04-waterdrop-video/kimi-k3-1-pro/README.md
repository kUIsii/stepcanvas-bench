# 露生 / DEWBORN — 一颗水滴的 18 秒旅程

零依赖 Canvas 影像短片。直接用静态服务器打开 `index.html`，无需构建。

## 接口

- `window.renderAtTime(t)`：暂停并确定性重绘，`0 <= t <= 18`。
- `window.setAspectRatio('16:9' | '9:16')`：横屏 / 竖屏独立构图。
- `window.setControlsVisible(bool)`：隐藏 / 显示全部播控与界面文字。
- `window.getFilmState()`：当前播放、画幅及构图参数。

## 模块

- `src/main.js`：播放循环、画幅、镜头叠化、自动化接口。
- `src/timeline.js`：时间轴、缓动、固定哈希、构图与绘制工具。
- `src/backgrounds.js`：按画幅缓存静态背景；动态元素仍由时间逐帧计算。
- `src/scenes/condense.js`：叶尖微距、水珠凝结、折射绘制。
- `src/scenes/fall.js`：脱落卫星滴、下坠震荡、晨光与微尘。
- `src/scenes/impact.js`：水花冠、回弹水柱、同心涟漪。
- `src/scenes/endcard.js`：几何水纹徽记与中英文落版。
- `src/audio.js`：WebAudio 本地合成声效，静音及跳转防爆音。
- `src/ui.js`：播控、时间码、倍速、章节、画幅、声音。

声音默认静音，点击声音按钮后启用。空格播放 / 暂停。

## 自检

`_checks/final-16x9/`：2.5、6.2、9.6、11.8、16.2 秒及报告。
`_checks/final-9x16/`：720 × 1280，2.5、16.2 秒、播控及报告。
`_checks/validation/`：跨幕重绘像素一致性、倍速、进度、静音与播控验证。

三轮截图审查修复了枝叶比例与水珠形态、水花冠锯齿与水面硬光边、均匀涟漪与字幕对比度。最终横竖报告均为 `consoleErrors: []`、`pageErrors: []`。
