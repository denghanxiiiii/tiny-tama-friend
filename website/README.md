# TinyTama Friend Website

TinyTama Friend 的独立官网原型，使用 React + Vite + 原生 CSS。网站不依赖桌面应用代码，也不连接后端或数据库。

## 本地运行

```bash
cd website
npm install
npm run dev
```

打开终端提示的本地地址即可预览。

## 构建与本地预览生产版本

```bash
npm run build
npm run preview
```

构建输出目录是 `website/dist`。

## 修改背景图

替换：

```text
public/images/background.jpg
```

当前文件是纯色占位图。替换后会自动成为首页 Hero 背景，CSS 中的渐变遮罩仍会保留。

## 修改下载链接

编辑：

```text
src/config/downloads.js
```

把对应条目的 `url` 从空字符串改成 GitHub Release 下载地址。地址为空时，页面会显示“下载地址待配置”，不会生成虚假链接。地址不为空时，按钮会自动变成指向该地址的下载链接。

## 修改更新日志

编辑：

```text
src/config/changelog.js
```

当前 `changelog` 为空数组，页面显示占位提示。发布后按文件内注释的结构添加版本号、日期和更新内容。

## 修改产品特点 / 安装教程 / 文案

- 产品特点和安装步骤：`src/config/content.js`
- 网站名称、简介、背景图、GitHub 和反馈地址：`src/config/site.js`
- 全局颜色、字体、间距、圆角：`src/styles/globals.css`

## 部署到 Cloudflare Pages

1. 将整个项目推送到 GitHub。
2. 在 Cloudflare Dashboard 中进入 **Workers & Pages → Create → Pages → Connect to Git**。
3. 选择仓库。
4. 构建设置：
   - Framework preset：`Vite`（或 None）
   - Root directory：`website`
   - Build command：`npm run build`
   - Build output directory：`dist`
5. 保存并部署。之后推送到 GitHub 会自动触发重新构建。

网站是纯静态资源，不需要后端服务、数据库或服务器。
