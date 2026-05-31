const { contextBridge, ipcRenderer } = require("electron");
const os = require("os");

// Safely expose APIs to renderer
contextBridge.exposeInMainWorld("electronAPI", {
  
  // Navigate to Google Meet inside the SAME Electron window
  navigateToMeeting: (meetingUrl) => {
    return ipcRenderer.invoke("navigate-to-meeting", meetingUrl);
  },

  // Listen for meeting load trigger
  onLoadMeeting: (callback) => {
    ipcRenderer.on("load-meeting", (_event, data) => callback(data));
  },

  // When new meeting is opened
  onNewMeeting: (callback) => {
    ipcRenderer.on("new-meeting", (_event, data) => callback(data));
  },

  // Remove listener to avoid memory leaks
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },

  // OS information
  platform: process.platform,

  // Device fingerprint
  getDeviceFingerprint: () => {
    const cpus = os.cpus();
    let cpuModel = cpus && cpus.length > 0 ? cpus[0].model.trim() : "Unknown";
    
    // Clean up CPU model to make it concise
    cpuModel = cpuModel
      .replace(/\s+/g, " ")
      .replace("(R)", "")
      .replace("(TM)", "")
      .replace("Processor", "")
      .trim();

    const hostname = os.hostname();
    const platform = os.platform();
    const arch = os.arch();
    const cores = cpus ? cpus.length : 0;
    const ram = Math.round(os.totalmem() / (1024 * 1024 * 1024)) + "GB";

    // Format: hostname|platform_arch|coresC_ram|cpuModel
    let fp = `${hostname}|${platform}_${arch}|${cores}C_${ram}|${cpuModel}`;
    
    // Ensure strict limit of 64 characters for the database column
    if (fp.length > 64) {
      fp = fp.substring(0, 64);
    }
    return fp;
  }
});
