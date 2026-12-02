/* 桌面外壳：把单文件 HTML 装进 Chromium 窗口，做成双击即用的 EXE
   - 兼容 Windows 7 / 8 / 8.1 / 10 / 11（32 位与 64 位）
   - 全程离线，不加载任何远程页面
   - 导出走原生保存框 / 系统「下载」文件夹，打印带背景色 */
const { app, BrowserWindow, Menu, shell, dialog, session, ipcMain, clipboard, screen } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");

const APP_TITLE = "施工日志批量生成器";
const APP_HTML = path.join(__dirname, "index.html");

/* ---------- 单实例：重复双击只把已有窗口提到最前 ---------- */
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

/* ---------- Windows 7 / 8 显卡驱动老旧，默认关硬件加速避免白屏 ---------- */
const WIN_MAJOR = parseInt(String(os.release()).split(".")[0], 10);
const IS_LEGACY_WIN = WIN_MAJOR === 6;              // 6.1=Win7  6.2=Win8  6.3=Win8.1
if (IS_LEGACY_WIN) app.disableHardwareAcceleration();

app.setAppUserModelId("com.gd.constructionlog");

/* ---------- 窗口尺寸记忆 ---------- */
const stateFile = () => path.join(app.getPath("userData"), "window-state.json");
function loadState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")) || {}; } catch (e) { return {}; }
}
function saveState(w) {
  try {
    const b = (w.getNormalBounds && w.getNormalBounds()) || w.getBounds();
    const ok = b.width > 800 && b.height > 600;
    fs.writeFileSync(stateFile(), JSON.stringify({
      width: ok ? b.width : 1440, height: ok ? b.height : 920,
      x: ok ? b.x : undefined, y: ok ? b.y : undefined,
      maximized: w.isMaximized(),
      zoom: (w.webContents && w.webContents.getZoomFactor) ? w.webContents.getZoomFactor() : 1
    }));
  } catch (e) {}
}

let win = null;

/* ---------- 保存文件：原生「另存为」框（供页面 showSaveFilePicker 调用） ---------- */
const pendingSaves = new Map();
ipcMain.handle("dlg:save", async (e, opts) => {
  const name = (opts && opts.suggestedName) || "导出文件";
  const dir = app.getPath("downloads");
  const parent = win && !win.isDestroyed() ? win : null;
  const res = await dialog.showSaveDialog(parent, {
    title: "另存为",
    defaultPath: path.join(dir, name),
    buttonLabel: "保存",
    filters: (opts && opts.filters) || undefined,
    properties: ["createDirectory", "showOverwriteConfirmation"]
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  const id = "s" + Date.now() + Math.random().toString(36).slice(2, 8);
  pendingSaves.set(id, res.filePath);
  return { canceled: false, id, path: res.filePath };
});
ipcMain.handle("dlg:write", async (e, payload) => {
  const file = pendingSaves.get(payload && payload.id);
  if (!file) throw new Error("保存会话已失效，请重试");
  pendingSaves.delete(payload.id);
  const buf = Buffer.from(payload.data);
  const tmp = file + ".part";
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, file);                        // 先写临时文件再改名，避免半截文件
  return { ok: true, path: file, size: buf.length };
});
ipcMain.handle("dlg:abort", async (e, payload) => {
  if (payload && payload.id) pendingSaves.delete(payload.id);
  return { ok: true };
});

/* ---------- 打印：走系统打印框，保留背景色与边框 ---------- */
ipcMain.on("app:print", () => {
  if (!win || win.isDestroyed()) return;
  win.webContents.print({ silent: false, printBackground: true }, () => {});
});

/* ---------- <a download> 触发的下载：直接落到「下载」文件夹 ---------- */
function uniquePath(dir, name) {
  const ext = path.extname(name || "");
  const base = path.basename(name || "导出文件", ext);
  let p = path.join(dir, base + ext);
  let i = 1;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${i++})${ext}`);
  return p;
}
function bindDownloads() {
  session.defaultSession.on("will-download", (e, item) => {
    let savePath;
    try {
      const raw = String(item.getFilename() || "").trim();
      savePath = uniquePath(app.getPath("downloads"), raw || "导出文件");
    } catch (err) {
      savePath = path.join(app.getPath("temp"), "导出文件");
    }
    item.setSavePath(savePath);
    item.once("done", async (ev, state) => {
      /* 自动化测试时用环境变量关掉弹窗，避免阻塞脚本（最终用户不受影响） */
      if (process.env.GD_TEST_NO_DIALOG) { if (state === "completed") win.webContents.executeJavaScript("try{setStatus('✅ 已保存到下载文件夹')}catch(e){}"); return; }
      if (state === "completed") {
        const r = await dialog.showMessageBox(win, {
          type: "info", title: "文件已保存", buttons: ["打开文件", "打开所在文件夹", "关闭"],
          defaultId: 0, cancelId: 2, noLink: true,
          message: "导出成功，已保存到：",
          detail: savePath
        });
        if (r.response === 0) shell.openPath(savePath);
        else if (r.response === 1) shell.showItemInFolder(savePath);
      } else if (state !== "cancelled") {
        dialog.showMessageBox(win, { type: "error", title: "保存失败", message: "文件保存失败（" + state + "）", detail: savePath });
      }
    });
  });
  /* 剪贴板等本地能力直接放行，本程序不访问网络摄像头麦克风 */
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(["clipboard-read", "clipboard-sanitized-write", "notifications"].includes(permission));
  });
}

/* ---------- 菜单：只保留快捷键（Ctrl+P / Ctrl+Z / Ctrl+± / F11），默认隐藏菜单栏 ---------- */
function buildMenu() {
  const tpl = [
    {
      label: "文件", submenu: [
        { label: "打印…", accelerator: "CmdOrCtrl+P", click: () => win && win.webContents.print({ silent: false, printBackground: true }, () => {}) },
        { type: "separator" },
        { role: "quit", label: "退出" }
      ]
    },
    {
      label: "编辑", submenu: [
        { role: "undo", label: "撤销" }, { role: "redo", label: "重做" }, { type: "separator" },
        { role: "cut", label: "剪切" }, { role: "copy", label: "复制" }, { role: "paste", label: "粘贴" },
        { role: "selectAll", label: "全选" }
      ]
    },
    {
      label: "视图", submenu: [
        { role: "resetZoom", label: "实际大小" }, { role: "zoomIn", label: "放大" }, { role: "zoomOut", label: "缩小" },
        { type: "separator" }, { role: "togglefullscreen", label: "全屏" }, { role: "reload", label: "刷新" }
      ]
    },
    {
      label: "帮助", submenu: [
        { label: "打开数据目录（草稿/备份）", click: () => shell.openPath(app.getPath("userData")) },
        {
          label: "复制版本信息", click: () => {
            clipboard.writeText(`${APP_TITLE} ${app.getVersion()}\nElectron ${process.versions.electron} / Chromium ${process.versions.chrome}\n${process.platform} ${process.arch} / Windows ${os.release()}`);
            dialog.showMessageBox(win, { type: "info", message: "版本信息已复制到剪贴板", detail: `${APP_TITLE} ${app.getVersion()}\nElectron ${process.versions.electron} / Chromium ${process.versions.chrome}\n${process.arch} / Windows ${os.release()}` });
          }
        },
        {
          label: "关于", click: () => dialog.showMessageBox(win, {
            type: "info", title: "关于", message: APP_TITLE, noLink: true,
            detail: `版本 ${app.getVersion()}\n模板：建筑 GD-C1-317 / 市政 施·通-6 / 园林 / 水利 / 机电 / 公路 共 6 套\n导出：PDF / Word / HTML / Excel 数据表 / Excel 日志表（逐页，与预览同版式）\n内核 Chromium ${process.versions.chrome}\n\n所有数据只存在本机浏览器存储里，不联网也能用。\n导出文件默认保存在「下载」文件夹。`
          })
        },
        { type: "separator" },
        { label: "开发者工具", visible: false, accelerator: "CmdOrCtrl+Shift+I", click: () => win && win.webContents.toggleDevTools() }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

/* ---------- 只允许本地页面，外链一律交给系统浏览器 ---------- */
function guard(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    if (/^file:/i.test(url)) {
      return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: "#f5f6f8", icon: path.join(__dirname, "icon.ico") } };
    }
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    if (!/^file:/i.test(url)) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
  wc.on("render-process-gone", (e, d) => {
    dialog.showMessageBox(win, {
      type: "error", title: "页面异常", message: "界面进程意外退出（" + (d && d.reason) + "）",
      detail: "点「确定」后自动重新加载。若反复出现，请在「帮助 → 开发者工具」里查看报错。",
      buttons: ["确定"], noLink: true
    }).then(() => win && win.reload());
  });
}

function createWindow() {
  const st = loadState();
  /* 按实际屏幕决定初始大小：占可用桌面的 92%，最大 1600×1000；换过显示器/分辨率变小也不会跑出屏幕 */
  const wa = screen.getPrimaryDisplay().workAreaSize;
  let w = st.width || Math.min(1600, Math.round(wa.width * 0.92));
  let h = st.height || Math.min(1000, Math.round(wa.height * 0.92));
  w = Math.max(900, Math.min(w, wa.width));
  h = Math.max(620, Math.min(h, wa.height));
  const zoomPref = (typeof st.zoom === "number" && st.zoom >= 0.5 && st.zoom <= 3) ? st.zoom : 1;
  let x = st.x, y = st.y;
  if (typeof x === "number" && typeof y === "number") {
    const b = screen.getDisplayMatching({ x, y, width: w, height: h }).workArea;
    const off = x < b.x - 30 || y < b.y - 30 || x + w > b.x + b.width + 30 || y + h > b.y + b.height + 30;
    if (off) { x = undefined; y = undefined; }
  }
  win = new BrowserWindow({
    width: w,
    height: h,
    x: x, y: y,
    minWidth: Math.min(1024, wa.width), minHeight: Math.min(700, wa.height),
    title: APP_TITLE,
    backgroundColor: "#f5f6f8",
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      /* 页面是本机静态文件，需要替换 window.print / showSaveFilePicker，
         故与预加载脚本共享 JS 世界；nodeIntegration 仍关闭，页面拿不到 require。 */
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });
  win.setMenuBarVisibility(false);
  win.removeMenu && win.removeMenu();
  buildMenu();

  const wc = win.webContents;
  guard(wc);
  wc.on("did-fail-load", (e, code, desc) => {
    dialog.showMessageBox(win, { type: "error", message: "界面加载失败", detail: `${desc}（${code}）\n请确认程序目录里的 index.html 未被删除或改名。`, buttons: ["退出"] })
      .then(() => app.quit());
  });
  wc.setVisualZoomLevelLimits(1, 1);

  /* 页面上带 <meta name="viewport">，Chromium 可能把整页缩小，
     这里在每次加载完成后把缩放归一，保证 1:1 显示（用户仍可用 Ctrl+± 调字号） */
  wc.on("did-finish-load", () => {
    try { wc.setZoomFactor(zoomPref); } catch (e) {}
  });
  wc.on("zoom-changed", () => { try { wc.setVisualZoomLevelLimits(1, 1); } catch (e) {} });

  win.once("ready-to-show", () => {
    /* 默认最大化：各种分辨率下都能占满屏幕，字不会显得小 */
    win.maximize();
    win.show();
    win.focus();
  });

  win.on("close", () => saveState(win));
  win.on("closed", () => { win = null; });

  win.loadFile(APP_HTML);
}

/* ---------- 启动 ---------- */
app.on("second-instance", () => {
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
});
app.whenReady().then(() => {
  bindDownloads();
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => app.quit());
