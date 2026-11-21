/* 预加载脚本：让网页在桌面窗口里"像浏览器但更顺"
   与页面共享同一个 JS 世界（contextIsolation:false），这样才能替换 window.print 等原生方法。
   页面本身仍是本地 file:// 静态文件，nodeIntegration 关闭，拿不到 require / process。 */
const { ipcRenderer } = require("electron");

/* ---- 1. 真正的原生「另存为」框（Electron 未实现 File System Access API） ---- */
async function showSaveFilePicker(opts) {
  opts = opts || {};
  const suggested = String(opts.suggestedName || opts.name || "导出文件");
  const res = await ipcRenderer.invoke("dlg:save", { suggestedName: suggested });
  if (!res || res.canceled) {
    const err = new Error("用户取消了保存");
    err.name = "AbortError";
    throw err;
  }
  return {
    name: res.path,
    async createWritable() {
      const chunks = [];
      let total = 0;
      return {
        async write(data) {
          let buf;
          if (data && typeof data.arrayBuffer === "function") {
            buf = new Uint8Array(await data.arrayBuffer());            // Blob / File
          } else if (typeof data === "string") {
            buf = new TextEncoder().encode(data);
          } else if (data instanceof Uint8Array) {
            buf = data;
          } else if (data instanceof ArrayBuffer) {
            buf = new Uint8Array(data);
          } else {
            buf = new TextEncoder().encode(String(data));
          }
          chunks.push(buf); total += buf.length;
        },
        async close() {
          const all = new Uint8Array(total);
          let off = 0;
          for (const c of chunks) { all.set(c, off); off += c.length; }
          await ipcRenderer.invoke("dlg:write", { id: res.id, data: all });
        },
        async abort() { await ipcRenderer.invoke("dlg:abort", { id: res.id }); }
      };
    }
  };
}

/* ---- 2. 打印：走系统打印对话框，且打印背景色/边框 ---- */
function nativePrint() { ipcRenderer.send("app:print"); }

function install() {
  try {
    Object.defineProperty(window, "showSaveFilePicker", { value: showSaveFilePicker, writable: true, configurable: true, enumerable: false });
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined, writable: true, configurable: true, enumerable: false });
  } catch (e) {
    try { window.showSaveFilePicker = showSaveFilePicker; window.showOpenFilePicker = undefined; } catch (e2) {}
  }
  try {
    Object.defineProperty(window, "print", { value: nativePrint, writable: true, configurable: true, enumerable: false });
  } catch (e) {
    try { window.print = nativePrint; } catch (e2) {}
  }
  /* 供页面判断"我在桌面壳里"（页面本身不依赖它，仅调试与提示用） */
  try {
    window.gdDesktop = Object.freeze({ isDesktop: true, print: nativePrint, version: process.versions.electron, arch: process.arch });
  } catch (e) {}
}
install();
