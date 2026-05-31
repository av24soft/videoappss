// ===============================
//   CAMERA PREVIEW START
// ===============================
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });

    const video = document.getElementById("cameraPreview");
    if (video) video.srcObject = stream;

  } catch (err) {
    console.error("Camera error:", err);
    alert("Camera access denied. App may not work as intended.");
  }
}

// ===============================
//   MOVING WATERMARK
// ===============================
function moveWatermark() {
  const wm = document.getElementById("watermark");
  if (!wm) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const x = Math.random() * (vw - 200);
  const y = Math.random() * (vh - 50);

  wm.style.left = `${x}px`;
  wm.style.top = `${y}px`;
}

setInterval(moveWatermark, 2500);

// ===============================
//   HARD SECURITY BLOCKS
// ===============================

// Block right-click
window.addEventListener("contextmenu", (e) => e.preventDefault());

// Block text copy/cut/paste
["copy", "cut", "paste"].forEach((evt) =>
  document.addEventListener(evt, (e) => e.preventDefault())
);

// Disable selection & dragging
document.addEventListener("selectstart", (e) => e.preventDefault());
document.addEventListener("dragstart", (e) => e.preventDefault());

// Disable PrintScreen (best effort)
window.addEventListener("keyup", (e) => {
  if (e.key === "PrintScreen") {
    alert("⚠ Screenshot detected! Security alert sent.");
    sendSecurityEmailEvent("SCREENSHOT");
  }
});

// ===============================
//   IPC EMAIL SECURITY ALERT
// ===============================
function sendSecurityEmailEvent(eventType) {
  if (!window.secureAPI || !window.secureAPI.sendEmailAlert) {
    console.warn("IPC not ready");
    return;
  }

  const email = localStorage.getItem("userEmail") || "unknown@example.com";

  window.secureAPI.sendEmailAlert({
    email: email,
    event: eventType
  });
}

// ===============================
//   RECORDING DETECTION (OBS, etc.)
// ===============================
if (window.secureAPI && window.secureAPI.onRecorderDetected) {
  window.secureAPI.onRecorderDetected((processList) => {
    console.warn("Screen recorder detected:", processList);

    // Blur screen
    document.body.classList.add("blurred");

    // Full-screen block overlay
    const overlay = document.getElementById("blockOverlay");
    if (overlay) overlay.classList.remove("hidden");

    // Send alert to admin
    sendSecurityEmailEvent("RECORDING");
  });
}

// ===============================
//   FORCE CLOSE BUTTON
// ===============================
const closeAppBtn = document.getElementById("closeAppBtn");
if (closeAppBtn && window.secureAPI && window.secureAPI.forceClose) {
  closeAppBtn.addEventListener("click", () => {
    window.secureAPI.forceClose();
  });
}

// ===============================
//   INIT
// ===============================
window.addEventListener("DOMContentLoaded", () => {
  startCamera();
});
