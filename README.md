# 生日祝福交互网站 毛坯框架

本项目沿用原生日网站入口。第二模块现使用提供的 15 张透明 PNG，实现散开、拨动、选择、绑束和带深度的旋转。

## 运行

```sh
pnpm install
pnpm dev
```

打开开发服务器输出的本地地址。构建使用 `pnpm build`。

## 结构

- `src/core`：全局状态、音频、素材清单与预加载、模块生命周期。
- `src/modules/fireworks`：Three.js 场景入口；正式粒子、照片纹理、正面识别、像素文字待接入。
- `src/modules/balloons`：气球配置、统一动画循环和第二模块样式。
- `src/modules/letter`：分层信封与闭合、抽出、半开状态骨架。

正式素材集中登记在 `src/core/assets.js`。目前背景音乐源为空，因此控制按钮明确显示“音乐素材待接入”。模块切换通过顶部导航进行，作为未确定最终衔接方式期间的调试入口。

## 气球模块调整

- 原图副本在 `public/balloons/`，不会被裁改。逐张归一化主体范围、连接点、原丝带范围、类别、尺寸、碰撞和两个布局位置在 `src/modules/balloons/config.js`。
- `tuning` 中的 `push`、`spring`、`damping`、`rotationSpeed` 分别控制拨动、回弹、阻尼和旋转。主体显示高度在 `src/modules/balloons/index.js` 的 `size()`；散开与束状构图在配置中的 `scatter`、`bouquet`。
- 内部检查页：开发服务器启动后打开 `/tools/balloon-inspection.html`，左边是原图及主体框、连接点，右边是适配预览。它不会出现在生日页面。
- 烟花首幕右上角的“第二幕 · 气球”可进入原项目的气球模块。第二模块内“全选气球”可选中全部 15 个，也可点“选择气球”后逐个选择。
