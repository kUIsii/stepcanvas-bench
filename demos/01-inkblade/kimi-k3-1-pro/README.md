# 墨刃 · 一击决胜

零依赖的 Canvas 2D / WebAudio 水墨武侠对决。直接用支持 ES Modules 的静态服务器打开 `index.html` 即可，不需要安装依赖。

## 操作

- **A / D** 或 **← / →**：移动
- **J / 鼠标左键**：轻斩
- **K / 鼠标右键**：居合；按住蓄势，松开出刀
- **Space / L**：精准弹反；持续按住转为普通防御
- **Shift**：瞬步闪避
- **R**：败北后重试本关
- 右上角可切换静音

## 结构

- `index.html` / `styles.css`：标题、HUD、转场、通关卷轴与响应式布局
- `src/main.js`：游戏流程、命中反馈、战斗结算
- `src/fighter.js`：角色状态机、攻击、弹反、防御、闪避、架势
- `src/ai.js`：三种首领的距离控制与招式决策
- `src/renderer.js`：宣纸、山岚庭院、分段人物与布料笔线
- `src/particles.js`：飘叶、刀弧、飞白、墨点与持久朱砂痕迹
- `src/levels.js`：三关首领参数
- `src/input.js`：键鼠输入
- `src/audio.js`：限幅的程序化音效与环境底噪

## 自检

`_checks/final/report.json` 为最终标题与六种规定操作截图的报告；`_checks/flow-final/report.json` 为仅通过正常键盘事件自动打通三关的通关报告。控制台 error 和 pageerror 均为 0。

固定小步长战斗逻辑、AI 追击与弹反、通关状态衔接已经过回归测试。所有美术和声音均由本地代码生成，无外部网络资源。
