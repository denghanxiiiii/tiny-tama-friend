# TinyTama Friend

独立的朋友版桌宠项目，基于原 `tinytama` 项目复制而来，交互逻辑保持一致：

- 桌宠显示
- 按住鼠标左键拖动窗口
- 点击切换表情
- 按住 Command 滚动触控板缩放桌宠
- 同时显示多个桌宠，每个窗口独立拖动、缩放和切换素材

## 运行

```bash
npm install
npm run tauri dev
```

### 多桌宠操作

平时鼠标悬停在桌宠上只显示桌宠本身，不显示额外按钮。

**右键点击桌宠**会打开设置面板：

- 设置一次新增的数量
- 选择新宠物使用的图片素材
- 点击“添加”创建新桌宠
- 点击“关闭此桌宠”关闭当前这只（至少保留一只）

左键点击桌宠仍然是切换素材；按住 Command 滚动触控板仍然是缩放大小。

每个宠物窗口都独立运行，新增或关闭其中一只不会影响其他宠物。

也可以使用环境变量指定启动时同时出现的数量：

```bash
TINYTAMA_FRIEND_PETS=4 npm run tauri dev
```

## 替换桌宠素材

新版本使用独立图片目录：`public/pet/`。

- `pet1.png`：默认图片（猫猫头部）
- `pet2.png`：狗狗站立
- `pet3.png`：猫猫全身
- `pet4.png`：狗狗抱饭团
- `pet5.png`：猫猫跳跃
- `pet6.png`：狗狗生气
- `pet7.png`：戴蓝帽子的狗狗
- `pet8.png`：戴 J 字蓝帽子的狗狗
- `pet9.png`：戴蓝帽子的狗狗全身
- `pet10.png`：白猫抱着玩具
- `pet11.png`：灰色猫猫
- `pet12.png`：戴墨镜的黄色小鸡
- `pet13.png`：白猫全身
- `pet14.png`：白猫头部
- `pet15.png`：戴墨镜的黄色小鸡全身
- `pet16.png`：灰色星星眼猫猫

点击桌宠会按 `pet1` → `pet16` 的顺序循环切换。可直接替换对应文件；建议使用透明背景 PNG，并保持角色比例一致。

闭眼素材放在 `public/pet/blink/`，目前只有 `pet1`、`pet11`、`pet12` 启用了眨眼；没有对应闭眼图的素材保持普通显示。

## 打包

```bash
npm run tauri build
```

独立打包信息：

- 项目名：`tinytama-friend`
- 产品名：`TinyTama Friend`
- 应用标识：`com.tinytamafriend.desktop`
