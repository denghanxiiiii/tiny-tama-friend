// 发布后把 url 换成对应的 GitHub Release 下载地址。
// 地址为空时，页面会明确显示“下载地址待配置”，不会编造链接。
export const downloads = [
  {
    id: "mac-apple-silicon",
    platform: "macOS",
    target: "Apple Silicon",
    description: "适用于 M1、M2、M3、M4 等 Apple 芯片 Mac。",
    url: "",
  },
  {
    id: "mac-intel",
    platform: "macOS",
    target: "Intel",
    description: "适用于 Intel 芯片 Mac。",
    url: "",
  },
  {
    id: "windows",
    platform: "Windows",
    target: "x64",
    description: "适用于 Windows 10 / 11 x64。",
    url: "",
  },
];
