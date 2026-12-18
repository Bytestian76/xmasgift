# 圣诞树拆礼盒动画（子站部分）

这是表白站里「拆礼盒 → 圣诞树演出 → 展信」的纯前端动画部分，
不含主站领取页面、后端接口、防刷逻辑。构建产物是一个自包含的
`index.html`（字体、信纸、手写字库、音乐全部内嵌），
丢到任何静态托管就能跑。

## 构建

```bash
npm install
mkdir -p output
npm run build   # 生成 index.html
```

## 自定义信件内容

打开 `src/page.html`，把这一行：

```html
<script id="personal" type="application/json">null</script>
```

换成你的内容（重新构建，或直接改构建好的 index.html 里同一处）：

```html
<script id="personal" type="application/json">
{"to":"收信人","from":"署名人","message":"信件正文","theme":"gold"}
</script>
```

- `theme`：`gold` 香槟金 / `blue` 极光蓝 / `pink` 樱花粉
- 可选 `design` 字段控制树形、挂饰、灯光颜色等，结构见
  `shared/design.js` 的 `DEFAULT_DESIGN`，不填用默认设计。

## 素材文件说明

`assets/` 下的二进制素材（音乐、手写字库、信纸、图标）以
`.b64` 文本形式存放，构建脚本会自动解码，无需手动处理。

## 目录

- `src/` 动画源码（Three.js 场景、粒子、镜头、信件渲染、音乐）
- `shared/` 设计参数与问候语
- `assets/` 音乐、信纸、手写字库、图标
- `tools/pack.cjs` 把所有资源内嵌打包成单个 HTML

## 授权说明

Three.js、Great Vibes、Cormorant Garamond、龙藏体、Pinyon Script
均为开源字体/库，许可证随构建产物内嵌。音乐与信纸素材请自行
确认使用范围。
