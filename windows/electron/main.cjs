const { app, BrowserWindow, Menu, session, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
function plog(x){ if (process.env.ERZHONG_ELECTRON_DEBUG === "1") { try { fs.appendFileSync(path.join(app.getPath("temp"), "erzhong-electron-perm.log"), new Date().toISOString() + " " + x + " | "); } catch (_) {} } }

app.setName("二中枪战1.2.1");
app.setAppUserModelId("cn.erzhong.gunbattle");
if (!app.requestSingleInstanceLock()) app.quit();

app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700,
    useContentSize: true, show: false, autoHideMenuBar: true,
    backgroundColor: "#071814", title: "二中枪战1.2.1",
    icon: path.join(__dirname, "..", "build", "icon.ico"),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      spellcheck: false, backgroundThrottling: false, devTools: !app.isPackaged
    }
  });
  Menu.setApplicationMenu(null);
  win.once("ready-to-show", () => { win.show(); win.focus(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === "https://github.com/wangyizhuo86/erzhong-gunbattle") { shell.openExternal(url); return { action: "deny" }; }
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => { if (url !== win.webContents.getURL()) event.preventDefault(); });
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11") { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    else if (input.type === "keyDown" && input.key === "F12" && app.isPackaged) { event.preventDefault(); }
  });
  win.webContents.on("did-fail-load", (_event, code, description) => {
    dialog.showErrorBox("启动失败", "本地游戏资源加载失败。\n错误代码：" + code + "\n" + description);
  });
  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
}

app.whenReady().then(() => {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, callback) => { plog("request "+permission); callback(permission === "pointerLock" || permission === "fullscreen" || permission === "media"); });
  ses.setPermissionCheckHandler((_wc, permission, origin, details) => { plog("check "+permission+" origin="+origin+" details="+JSON.stringify(details)); return permission === "pointerLock" || permission === "fullscreen" || permission === "media"; });
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("second-instance", () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
