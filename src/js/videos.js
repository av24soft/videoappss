console.log("VIDEOS JS LOADED");
// ===================== AUDIT CONFIG =====================
const AUDIT_API = "http://103.180.236.80:8087/api/audit/video";

let auditSessionId = null;
let auditHeartbeat = null;

// Get actual IP address (works with proxy headers)
async function getClientIP() {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip || "AUTO";
  } catch (error) { 
    return "AUTO"; // Fallback
  }
}

// Detect OS and Browser properly
function detectOSAndBrowser() {
  const userAgent = navigator.userAgent;
  let os = "Unknown";
  let browser = "Unknown";

  // Detect OS
  if (userAgent.indexOf("Win") !== -1) os = "Windows";
  else if (userAgent.indexOf("Mac") !== -1) os = "macOS";
  else if (userAgent.indexOf("Linux") !== -1) os = "Linux";
  else if (userAgent.indexOf("Android") !== -1) os = "Android";
  else if (userAgent.indexOf("iOS") !== -1) os = "iOS";

  // Detect Browser
  if (userAgent.indexOf("Chrome") !== -1 && !userAgent.indexOf("Edg")) browser = "Chrome";
  else if (userAgent.indexOf("Firefox") !== -1) browser = "Firefox";
  else if (userAgent.indexOf("Safari") !== -1 && userAgent.indexOf("Chrome") === -1) browser = "Safari";
  else if (userAgent.indexOf("Edg") !== -1) browser = "Edge";
  else if (userAgent.indexOf("Opera") !== -1 || userAgent.indexOf("OPR") !== -1) browser = "Opera";
  else if (window.electronAPI) browser = "Electron";

  return { os, browser };
}

function getAuditUser() {
  try {
    const token = sessionStorage.getItem("token");
    if (!token) return { 
      username: "UNKNOWN", 
      userId: "UNKNOWN", 
      batchId: "UNKNOWN" 
    };
    
    const payload = JSON.parse(atob(token.split(".")[1]));
    return {
      username: payload.sub || payload.username || payload.email || "UNKNOWN",
      userId: payload.id || payload.userId || payload.sub || "UNKNOWN",
      batchId: selectedBatch || "UNKNOWN"
    };
  } catch (error) {
    console.error("Error parsing token:", error);
    return { 
      username: "UNKNOWN", 
      userId: "UNKNOWN", 
      batchId: selectedBatch || "UNKNOWN" 
    };
  }
}

async function sendAudit(eventType, videoEl) {
  try {
    if (!selectedVideo) return;

    const { username, userId, batchId } = getAuditUser();
    const { os, browser } = detectOSAndBrowser();
    const ipAddress = await getClientIP();

    // Calculate watched percentage accurately
    let videoTimeSec = 0;
    let watchedPercent = 0;
    
    if (videoEl) {
      videoTimeSec = Math.floor(videoEl.currentTime || 0);
      if (videoEl.duration && videoEl.duration > 0) {
        watchedPercent = Math.min(100, Math.round((videoEl.currentTime / videoEl.duration) * 100));
      }
    }

    const payload = {
      username: username,
      userId: userId,
      batchId: batchId,
      videoId: selectedVideo.id || 0,
      videoTitle: selectedVideo.title || "Unknown Video",
      sessionId: auditSessionId,
      eventType: eventType,
      videoTimeSec: videoTimeSec,
      watchedPercent: watchedPercent,
      ipAddress: ipAddress,
      deviceId: navigator.userAgent,
      os: os,
      browser: browser,
      windowFocused: document.hasFocus()
    };

    console.log("Sending audit:", payload);

    fetch(AUDIT_API, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Authorization": `Bearer ${sessionStorage.getItem("token")}`
      },
      body: JSON.stringify(payload)
    }).then(response => {
      if (!response.ok) {
        console.error("Audit API failed:", response.status);
      }
    }).catch(error => {
      console.error("Audit network error:", error);
    });
  } catch (e) {
    console.error("Audit error:", e);
  }
}

// ==== CONFIG ====
const API = "http://103.180.236.80:8087";
const API_VIDEO = "http://103.180.236.80:8088";
//const API_VIDEO = "https://amitit.com:8084";
// ==== DOM ====
const batchNavbar = document.getElementById("batchNavbar");
const videoList = document.getElementById("videoList");
const searchInput = document.getElementById("searchInput");
const playerContainer = document.getElementById("playerContainer");
const logoutBtn = document.getElementById("logoutBtn");

// ==== STATE ====
let batches = [];
let videos = [];
let selectedBatch = null;
let selectedVideo = null;
let controlsHideTimeout = null;
let currentIP = "AUTO";

// Initialize IP on load
getClientIP().then(ip => {
  currentIP = ip;
});

// ==== Toast helper ====
function showToast(msg, type = "success") {
  if (typeof Toastify === "undefined") {
    console.log(type.toUpperCase(), msg);
    return;
  }
  Toastify({
    text: msg,
    duration: 2000,
    gravity: "top",
    position: "right",
    close: true,
    style: { background: type === "success" ? "#2563eb" : "#ef4444" },
  }).showToast();
}

// ==== ICONS ====
function iconBack10() {
  return `
<svg viewBox="0 0 48 48">
  <circle cx="24" cy="24" r="19" fill="none" stroke="white" stroke-width="2"/>
  <path d="M23 11v5l-5-2.5L23 11z" fill="white"/>
  <path d="M18 14a14 14 0 1011 5" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/>
  <text x="17" y="30" fill="white" font-size="11" font-family="Arial" font-weight="bold">10</text>
</svg>`;
}

function iconForward10() {
  return `
<svg viewBox="0 0 48 48">
  <circle cx="24" cy="24" r="19" fill="none" stroke="white" stroke-width="2"/>
  <path d="M25 11v5l5-2.5L25 11z" fill="white"/>
  <path d="M30 14a14 14 0 11-11 5" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/>
  <text x="18" y="30" fill="white" font-size="11" font-family="Arial" font-weight="bold">10</text>
</svg>`;
}

function iconPlay() {
  return `
<svg viewBox="0 0 48 48">
  <circle cx="24" cy="24" r="18" fill="white"/>
  <path d="M21 18v12l9-6z" fill="#111827"/>
</svg>`;
}

function iconPause() {
  return `
<svg viewBox="0 0 48 48">
  <circle cx="24" cy="24" r="18" fill="white"/>
  <rect x="19" y="16" width="4" height="16" rx="1" fill="#111827"/>
  <rect x="25" y="16" width="4" height="16" rx="1" fill="#111827"/>
</svg>`;
}

function iconVolume(muted) {
  if (muted) {
    return `
<svg viewBox="0 0 24 24">
  <path fill="#ff0000" d="M5 9v6h4l5 5V4L9 9H5z"></path>
  <path d="M18 9l2 2m0 0l2 2m-2-2l-2 2m2-2l-2-2" stroke="#ff0000" stroke-width="2" stroke-linecap="round"/>
</svg>`;
  }
  return `
<svg viewBox="0 0 24 24">
  <path fill="#ff0000" d="M5 9v6h4l5 5V4L9 9H5z"></path>
  <path d="M16.5 12a3.5 3.5 0 00-1.5-2.9v5.8A3.5 3.5 0 0016.5 12z" fill="#ff0000"></path>
</svg>`;
}

function iconSpeed() {
  return `
<svg viewBox="0 0 24 24">
  <path d="M12 4a8 8 0 100 16 8 8 0 000-16zm1 4v4.3l3.1 3.1-1.4 1.4L11 13V8h2z" fill="white"/>
</svg>`;
}

function iconFullscreen() {
  return `
<svg viewBox="0 0 24 24">
  <path d="M7 7h4V5H5v6h2V7zm10 0v4h2V5h-6v2h4zm-6 10h-4v2h6v-6h-2v4zm6-4v4h-4v2h6v-6h-2z" fill="white"/>
</svg>`;
}

function iconExitFullscreen() {
  return `
<svg viewBox="0 0 24 24">
  <path d="M5 9h2V7h4V5H5v4zm12-4h-4v2h4v2h2V5h-2zm-4 14h4v-2h-4v-2h-2v4h2zM7 15H5v4h6v-2H7v-2z" fill="white"/>
</svg>`;
}

function iconPip() {
  return `
<svg viewBox="0 0 24 24">
  <path d="M3 5h18v14H3z" fill="none" stroke="white" stroke-width="1.7"/>
  <rect x="13" y="10" width="7" height="5" fill="white"/>
</svg>`;
}

// ==== Helpers ====
function normalizeVideos(list) {
  if (!Array.isArray(list)) return [];
  return list.map((v) => ({
    title: v.title || v.videoTitle || v.name || v.fileName || v.video,
    id: v.id || v.videoId || v._id || 0,
  }));
}

function formatTime(seconds = 0) {
  if (!isFinite(seconds)) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ==== Fetch batches ====
async function fetchBatches() {
  try {
    const token = sessionStorage.getItem("token");
    if (!token) {
      showToast("Session expired. Please login again.", "error");
      window.location.href = "index.html";
      return;
    }

    const res = await fetch(`${API}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      showToast("Failed to load user", "error");
      return;
    }

    const data = await res.json();
    const roles = (data.role || "").split(",").map((r) => r.trim());
    batches = roles.filter(
      (r) => r.toLowerCase().startsWith("batch") || r.toLowerCase().startsWith("front")
    );

    if (!batches.length) {
      showToast("No batches assigned.", "error");
      return;
    }

    selectedBatch = batches[0];
    renderBatchNavbar();
    await fetchVideos(selectedBatch);
  } catch (err) {
    console.error("Error fetching batches:", err);
    showToast("Error loading batches", "error");
  }
}

// ==== Render batch navbar ====
function renderBatchNavbar() {
  batchNavbar.innerHTML = "";
  batches.forEach((b) => {
    const btn = document.createElement("button");
    btn.innerText = b;
    btn.className = selectedBatch === b ? "active-batch" : "";
    btn.onclick = () => {
      selectedBatch = b;
      selectedVideo = null; // reset highlight when batch changes
      renderBatchNavbar();
      fetchVideos(b);
    };
    batchNavbar.appendChild(btn);
  });
}

// ==== Fetch videos ====
async function fetchVideos(batch) {
  try {
    const token = sessionStorage.getItem("token");
    const res = await fetch(`${API}/users/get-video/${batch}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      showToast("Failed to load videos", "error");
      return;
    }

    const data = await res.json();
    videos = normalizeVideos(data);
    renderVideos();
  } catch (err) {
    console.error("Error fetching videos:", err);
    showToast("Error loading videos", "error");
  }
}

// ==== Render video list ====
function renderVideos() {
  videoList.innerHTML = "";

  const searchText = (searchInput.value || "").toLowerCase();

  videos
    .filter((v) => v.title.toLowerCase().includes(searchText))
    .forEach((video) => {
      const card = document.createElement("div");

      const isActive =
        selectedVideo && selectedVideo.title === video.title;

      card.className = "video-card " + (isActive ? "video-card-active" : "");

      card.innerHTML = `<h3 class="text-sm font-semibold">${video.title}</h3>`;

      card.onclick = () => {
        selectedVideo = video;      // store selected video
        openPlayer(video);          // load player
        renderVideos();             // re-render list → only this card active
      };

      videoList.appendChild(card);
    });

  if (!videos.length) {
    videoList.innerHTML =
      `<p class="col-span-2 text-gray-400 text-sm">No videos for this batch.</p>`;
  }
}

// ==== Open player ====
function openPlayer(video) {
  const src = `${API_VIDEO}/getBidiosa/${selectedBatch}/${encodeURIComponent(
    video.title
  )}`;

  // Stop previous heartbeat if exists
  if (auditHeartbeat) {
    clearInterval(auditHeartbeat);
    auditHeartbeat = null;
  }

  // Generate new session ID for new video
  auditSessionId = crypto.randomUUID();
  
  // Send VIDEO_START event for new video
  sendAudit("VIDEO_START");

  playerContainer.innerHTML = `
    <div class="player-box" id="playerBox">
      <video id="mainVideo" class="player-video" src="${src}"></video>

      <div id="videoControls" class="controls">

        <!-- TOP: time + volume -->
        <div class="flex justify-between items-center mb-1">
          <div class="time-display" id="timeDisplay">00:00 / 00:00</div>
          <div class="flex items-center gap-3">
            <div class="volume-container hidden sm:block">
              <input id="volumeSlider" class="volume-slider" type="range" min="0" max="1" step="0.05" />
            </div>
          </div>
        </div>

        <!-- TIMELINE -->
        <div class="seek-container">
          <div class="seek-bar" id="seekBar">
            <div class="seek-progress" id="seekProgress"></div>
            <div class="seek-thumb" id="seekThumb"></div>
          </div>
        </div>

        <!-- BOTTOM CONTROLS -->
        <div class="flex justify-between items-center mt-2">

          <!-- LEFT: play + skip -->
          <div class="flex items-center gap-3">
            <button class="ctrl-btn" id="playPauseBtn" aria-label="Play/Pause">
              ${iconPlay()}
            </button>

            <button class="ctrl-btn" id="back10Btn" aria-label="Back 10 seconds">
              ${iconBack10()}
            </button>

            <button class="ctrl-btn" id="forward10Btn" aria-label="Forward 10 seconds">
              ${iconForward10()}
            </button>
          </div>

          <!-- RIGHT: audio + speed + PiP + FS -->
          <div class="flex items-center gap-3">

            <button class="ctrl-btn" id="muteBtn" aria-label="Mute/Unmute">
              ${iconVolume(false)}
            </button>

            <div class="relative">
              <button class="ctrl-btn" id="speedBtn" aria-label="Speed">
                ${iconSpeed()}
              </button>
              <div id="speedMenu"
                class="absolute right-0 bottom-10 bg-black/90 text-xs rounded-lg py-1 px-2 space-y-1 hidden">
                <button data-speed="0.5" class="block px-2 py-1 rounded hover:bg-white/10 w-full text-left">0.5x</button>
                <button data-speed="1" class="block px-2 py-1 rounded hover:bg-white/10 w-full text-left">1x (Normal)</button>
                <button data-speed="1.25" class="block px-2 py-1 rounded hover:bg-white/10 w-full text-left">1.25x</button>
                <button data-speed="1.5" class="block px-2 py-1 rounded hover:bg-white/10 w-full text-left">1.5x</button>
                <button data-speed="2" class="block px-2 py-1 rounded hover:bg-white/10 w-full text-left">2x</button>
              </div>
            </div>

            <button class="ctrl-btn" id="pipBtn" aria-label="Picture in Picture">
              ${iconPip()}
            </button>

            <button class="ctrl-btn" id="fullscreenBtn" aria-label="Fullscreen">
              ${iconFullscreen()}
            </button>

          </div>

        </div>

      </div>
    </div>
  `;

  initPlayerLogic();
}

// ==== Player logic ====
function initPlayerLogic() {
  const playerBox = document.getElementById("playerBox");
  const videoEl = document.getElementById("mainVideo");
  const controls = document.getElementById("videoControls");

  const playPauseBtn = document.getElementById("playPauseBtn");
  const back10Btn = document.getElementById("back10Btn");
  const forward10Btn = document.getElementById("forward10Btn");
  const muteBtn = document.getElementById("muteBtn");
  const volumeSlider = document.getElementById("volumeSlider");
  const timeDisplay = document.getElementById("timeDisplay");
  const seekBar = document.getElementById("seekBar");
  const seekProgress = document.getElementById("seekProgress");
  const seekThumb = document.getElementById("seekThumb");
  const speedBtn = document.getElementById("speedBtn");
  const speedMenu = document.getElementById("speedMenu");
  const pipBtn = document.getElementById("pipBtn");
  const fullscreenBtn = document.getElementById("fullscreenBtn");

  // ================= AUDIT EVENTS =================
  // Only 3 important events:
  
  // 1. VIDEO_START - Already sent when opening player
  
  // 2. HEARTBEAT - Every 30 seconds to track progress
  auditHeartbeat = setInterval(() => {
    if (!videoEl.paused) {
      sendAudit("HEARTBEAT", videoEl);
    }
  }, 30000); // 30 seconds

  // 3. END - When video ends
  videoEl.addEventListener("ended", () => {
    sendAudit("END", videoEl);
    if (auditHeartbeat) {
      clearInterval(auditHeartbeat);
      auditHeartbeat = null;
    }
  });

  // === volume slider gradient ===
  function updateVolumeSliderBg(vol) {
    const percent = vol * 100;
    volumeSlider.style.background = `linear-gradient(to right, #ff0000 0%, #ff0000 ${percent}%, #444 ${percent}%, #444 100%)`;
  }

  // init volume
  const savedVol = parseFloat(localStorage.getItem("amitit_volume") || "0.8");
  const initVol = isNaN(savedVol) ? 0.8 : savedVol;
  videoEl.volume = initVol;
  videoEl.muted = initVol === 0;
  volumeSlider.value = initVol;
  updateVolumeSliderBg(initVol);
  muteBtn.innerHTML = iconVolume(videoEl.muted);

  // === PLAY / PAUSE ===
  function updatePlayIcon() {
    playPauseBtn.innerHTML = videoEl.paused ? iconPlay() : iconPause();
  }

  function togglePlayPause() {
    if (videoEl.paused) videoEl.play();
    else videoEl.pause();
    updatePlayIcon();
  }

  playPauseBtn.onclick = togglePlayPause;
  videoEl.onclick = togglePlayPause;

  videoEl.addEventListener("play", updatePlayIcon);
  videoEl.addEventListener("pause", updatePlayIcon);

  // === SKIP 10s ===
  back10Btn.onclick = () => {
    videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
  };
  forward10Btn.onclick = () => {
    if (isFinite(videoEl.duration)) {
      videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 10);
    }
  };

  // === MUTE / VOLUME ===
  muteBtn.onclick = () => {
    videoEl.muted = !videoEl.muted;
    if (videoEl.muted) {
      volumeSlider.value = 0;
    } else if (videoEl.volume === 0) {
      videoEl.volume = 0.5;
      volumeSlider.value = 0.5;
    }
    updateVolumeSliderBg(parseFloat(volumeSlider.value));
    muteBtn.innerHTML = iconVolume(videoEl.muted);
    localStorage.setItem("amitit_volume", videoEl.volume);
  };

  volumeSlider.oninput = (e) => {
    const vol = parseFloat(e.target.value);
    videoEl.volume = vol;
    videoEl.muted = vol === 0;
    updateVolumeSliderBg(vol);
    muteBtn.innerHTML = iconVolume(videoEl.muted);
    localStorage.setItem("amitit_volume", vol);
  };

  // === TIME + TIMELINE ===
  function updateTimeAndProgress() {
    const cur = videoEl.currentTime || 0;
    const dur = videoEl.duration || 0;
    timeDisplay.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;

    const percent = dur ? (cur / dur) * 100 : 0;
    seekProgress.style.width = `${percent}%`;
    seekThumb.style.left = `${percent}%`;
  }

  videoEl.addEventListener("timeupdate", updateTimeAndProgress);
  videoEl.addEventListener("loadedmetadata", updateTimeAndProgress);

  // click to seek
  seekBar.onclick = (e) => {
    const rect = seekBar.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const clamped = Math.max(0, Math.min(1, ratio));
    if (isFinite(videoEl.duration)) {
      videoEl.currentTime = clamped * videoEl.duration;
    }
  };

  // === SPEED MENU ===
  let speedOpen = false;
  speedBtn.onclick = () => {
    speedOpen = !speedOpen;
    speedMenu.classList.toggle("hidden", !speedOpen);
  };

  speedMenu.querySelectorAll("button[data-speed]").forEach((btn) => {
    btn.onclick = () => {
      const sp = parseFloat(btn.dataset.speed);
      videoEl.playbackRate = sp;
      speedMenu.classList.add("hidden");
      speedOpen = false;
      showToast(`Speed: ${sp}x`, "success");
    };
  });

  document.addEventListener(
    "click",
    (e) => {
      if (!speedMenu.contains(e.target) && !speedBtn.contains(e.target)) {
        speedMenu.classList.add("hidden");
        speedOpen = false;
      }
    },
    { capture: true }
  );

  // === FULLSCREEN ===
  function updateFsIcon() {
    const isFull = !!document.fullscreenElement;
    fullscreenBtn.innerHTML = isFull ? iconExitFullscreen() : iconFullscreen();
  }

  fullscreenBtn.onclick = () => {
    if (!document.fullscreenElement) {
      playerBox.requestFullscreen().then(() => {
        // No audit event for fullscreen
      }).catch((err) => {
        console.log("Fullscreen error:", err);
      });
    } else {
      document.exitFullscreen().then(() => {
        // No audit event for fullscreen
      }).catch((err) => {
        console.log("Exit fullscreen error:", err);
      });
    }
  };

  document.addEventListener("fullscreenchange", updateFsIcon);

  // === PICTURE IN PICTURE ===
  pipBtn.onclick = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await videoEl.requestPictureInPicture();
      }
    } catch (err) {
      console.error("PiP error:", err);
    }
  };

  // === AUTOHIDE CONTROLS ===
  function showControls() {
    controls.classList.remove("hide-controls");
    if (controlsHideTimeout) clearTimeout(controlsHideTimeout);
    controlsHideTimeout = setTimeout(() => {
      if (!videoEl.paused) {
        controls.classList.add("hide-controls");
      }
    }, 2000);
  }

  playerBox.addEventListener("mousemove", showControls);
  videoEl.addEventListener("play", showControls);
  videoEl.addEventListener("pause", () => {
    controls.classList.remove("hide-controls");
    if (controlsHideTimeout) clearTimeout(controlsHideTimeout);
  });

  showControls(); // initial

  // === KEYBOARD SHORTCUTS ===
  document.onkeydown = (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

    switch (e.key.toLowerCase()) {
      case " ":
        e.preventDefault();
        togglePlayPause();
        break;
      case "arrowleft":
        videoEl.currentTime = Math.max(0, videoEl.currentTime - 5);
        break;
      case "arrowright":
        if (isFinite(videoEl.duration)) {
          videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 5);
        }
        break;
      case "m":
        muteBtn.click();
        break;
      case "f":
        fullscreenBtn.click();
        break;
      case "p":
        pipBtn.click();
        break;
      default:
        break;
    }
  };

  // Autoplay (if allowed)
  videoEl.play().catch(() => {});
}

// ==== Logout ====
logoutBtn.onclick = () => {
  // Send END event if video is playing
  const videoEl = document.getElementById("mainVideo");
  if (videoEl) {
    sendAudit("END", videoEl);
  }
  
  if (auditHeartbeat) clearInterval(auditHeartbeat);
  sessionStorage.clear();
  window.location.href = "index.html";
};

// ==== Search listener ====
searchInput.addEventListener("input", renderVideos);

// ==== INIT ====
document.addEventListener("DOMContentLoaded", fetchBatches);

// ==== Before page unload ====
window.addEventListener("beforeunload", () => {
  // Send END event when user leaves page
  const videoEl = document.getElementById("mainVideo");
  if (videoEl) {
    sendAudit("END", videoEl);
  }
  if (auditHeartbeat) clearInterval(auditHeartbeat);
});