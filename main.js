const { app, BrowserWindow, session, ipcMain, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

let mainWindow;

function createWindow() {
  const index1 = path.join(__dirname, "renderer/index.html");
  const index2 = path.join(__dirname, "src/index.html");
  const index3 = path.join(__dirname, "index.html");
//  const index1 = path.join(__dirname, "renderer/Homepage.html");
//   const index2 = path.join(__dirname, "src/Homepage.html");
//   const index3 = path.join(__dirname, "Homepage.html");
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: "#000",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      webSecurity: false
    }
  });

  session.defaultSession.clearCache().then(() => {
    if (fs.existsSync(index1)) mainWindow.loadFile(index1);
    else if (fs.existsSync(index2)) mainWindow.loadFile(index2);
    else mainWindow.loadFile(index3);
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());

  mainWindow.webContents.on("devtools-opened", () => {
    mainWindow.webContents.closeDevTools();
  });

  mainWindow.webContents.on("context-menu", (e) => e.preventDefault());

  mainWindow.setContentProtection(true);

  mainWindow.webContents.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/120.0.6099.71 Safari/537.36"
  );

  setupPermissions();
  setupMenu();
}

function setupPermissions() {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = [
      "camera",
      "microphone",
      "display-capture",
      "desktopCapture",
      "videoCapture",
      "audioCapture",
      "media",
      "screen-wake-lock",
      "sharescreen",
      "fullscreen",
      "clipboard-read",
      "clipboard-sanitized-write"
    ];

    console.log(
      allowed.includes(permission)
        ? "ALLOW PERMISSION: " + permission
        : "DENY PERMISSION: " + permission
    );

    callback(allowed.includes(permission));
  });
}

function setupMenu() {
  const template = [
    {
      label: "Meeting",
      submenu: [
        {
          label: "New Meeting",
          click: () => {
            if (mainWindow) mainWindow.webContents.send("new-meeting");
          }
        },
        {
          label: "Quit",
          accelerator: "CmdOrCtrl+Q",
          click: () => app.quit()
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle("navigate-to-meeting", (event, meetingUrl) => {
  if (!mainWindow || !meetingUrl) return false;
  mainWindow.loadURL(meetingUrl);
  mainWindow.webContents.send("load-meeting", meetingUrl);
  return true;
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
