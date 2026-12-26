# OFFICINA E61 · 意式咖啡机三维交互拆解展厅

仅使用目录内 `vendor/three/` 的 Three.js v0.172.0，无外部网络资源。

## 运行

在本目录启动静态服务器，例如：

```powershell
python -m http.server 8080
```

访问 `http://localhost:8080`。不要直接双击 HTML；ES Modules 需要 HTTP。

## 操作

- 拖拽旋转、滚轮缩放；点击有档案的零件查看材质与工艺。
- 「一键拆解」或滑块控制 0–100% 工程拆解。
- 「开始萃取」：拨杆抬起，压力平滑升至 9 BAR，双股咖啡注入杯中，Crema 与热气同步产生。
- 「蒸汽棒」独立开启水雾与旋钮动作。
- 三套配色、五个预设机位；键盘 `1–5` 切换机位，`B` 开始/停止萃取。

## 自检

使用任务指定只读检测器（PowerShell）：

```powershell
node --% -e "const{spawnSync}=require('node:child_process');const r=spawnSync(process.execPath,process.argv.slice(1),{stdio:'inherit'});process.exit(r.status??1)" <bench_tools>\capture.mjs --dir <本目录> --out <本目录>\_checks --width 1280 --height 720 --wait 2500 --timeout 60000 --actions "[{...checks/actions.json 中的动作...}]"
```

截图与控制台报告输出到 `_checks/`。动画采用实际经过时间驱动，以兼容软件 WebGL 的低帧率检测环境。
