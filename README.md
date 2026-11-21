# 施工日志批量生成器（广东统表 2024 版 GD-C1-317）

一个免安装、可离线运行的 Windows 桌面工具，用于按广东省现行统表 **GD-C1-317（2024 版）** 批量生成施工日志，支持导出 PDF / Word / HTML / Excel，表格线型按法定表式统一。

> 💬 **遇到问题或有建议？欢迎到 [讨论区留言](https://github.com/bigmifeng/gd-construction-log/discussions)** —— 提问、反馈 bug、提功能建议都可以，我会定期查看并优化软件。程序报错请用 [问题反馈模板](https://github.com/bigmifeng/gd-construction-log/issues/new/choose)（带版本、系统、复现步骤）。

## 功能特性

- **批量生成**：导入 Excel / Word 数据，一天一张 A4，支持合并同日同子分部。
- **五种导出**：PDF（1pt 矢量网格）、Word `.docx`、Word 兼容版 `.doc`、HTML、Excel `.xlsx`，全部带完整表格边框。
- **GD-C1-317 法定表式**：6 列表头、竖排标签列、10 项主要记事、页脚签字栏与注释，单线网格横竖线宽一致。
- **自动定位**：手填城市名即可解析经纬度；城市为空时走 IP 定位（国内源优先），境外出口给出明确提示。
- **离线可用**：核心功能不联网；天气、AI 助手为可选联网功能。
- **界面自适应**：启动最大化，按屏幕分辨率自动缩放（1024×600 ～ 3840×2160 实测）。
- **本地数据**：自动草稿每 6 秒保存，数据只存本机 `%APPDATA%\施工日志批量生成器`。

## 支持的系统

Windows 7 SP1 / 8 / 8.1 / 10 / 11，32 位与 64 位均可（提供两个便携包）。

## 快速开始

1. 到本仓库 [Releases](https://github.com/bigmifeng/gd-construction-log/releases) 下载对应系统的便携版压缩包（Win64 / Win32）。
2. 把整个文件夹解压到任意位置（例如 `D:\施工日志`），**不要只拷 exe 一个文件**。
3. 双击「施工日志批量生成器.exe」运行，免安装。

完整使用说明见 [`USAGE.md`](USAGE.md)（含定位、导出、表格线型、快捷键、数据安全与卸载）。

## 界面预览

**主界面** — 六步引导，从工程信息到生成导出：

![主界面](docs/screenshots/home.png)

**日志预览** — 生成的 A4 施工日志，GD-C1-317 法定表式、完整表格线：

![日志预览](docs/screenshots/preview.png)

**PDF 导出效果** — 1pt 矢量网格，放大不糊：

![PDF 导出效果](docs/screenshots/pdf-output.png)

## 从源码运行 / 自行打包

源码主体是单文件 `index.html`（内联全部依赖，可直接用浏览器打开体验界面），Windows 外壳为 Electron 22.3.27。

```text
index.html                     主程序（界面 + 全部业务逻辑 + 内联依赖）
_exe/app/main.js               Electron 主进程（窗口、单实例锁、下载保存）
_exe/app/preload.js            预加载脚本
_exe/app/package.json          Electron 应用描述
_exe/mkicon.py                 生成 exe 图标
_exe/mkzip.py                  生成便携版 zip
_exe/finalcheck.js             21 项自动化回归测试（需 CDP 调试端口）
CHANGELOG_r70.md               历次迭代与修复记录
```

构建便携版需要 Node.js 22+、Python 3 与 Electron 22.3.27（最后支持 Win7 且含 32 位构建的版本）。构建产物默认输出到 `_exe/dist/`，该目录已加入 `.gitignore`。

## 问题反馈 / 留言

使用中遇到问题、有功能建议、或想和大家交流，欢迎留言——我会定期查看并优化软件：

| 渠道 | 适合 |
|---|---|
| 💬 [讨论区留言](https://github.com/bigmifeng/gd-construction-log/discussions) | 提问、建议、使用心得，不用提正式 Issue |
| 🐛 [问题反馈](https://github.com/bigmifeng/gd-construction-log/issues/new/choose) | 程序报错、导出异常、表格线不对——按模板填系统和复现步骤，我好定位 |
| 💡 [功能建议](https://github.com/bigmifeng/gd-construction-log/issues/new/choose) | 想要新功能、改进表式或导出格式 |

反馈时请尽量带上：**软件版本**（帮助 → 关于）、**系统版本与分辨率**、**出问题的那一步**、**截图或导出的原始文件**。信息越全，修得越快。

## 贡献

欢迎 Issue 与 Pull Request。提交前请阅读 [`CONTRIBUTING.md`](CONTRIBUTING.md)。本项目采用 MIT 许可证，详见 [`LICENSE`](LICENSE)。

## 版本

当前版本 `r75`（2026-11-15）。完整迭代记录见 [`CHANGELOG_r70.md`](CHANGELOG_r70.md)。
