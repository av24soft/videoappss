console.log("LOGIN JS Loaded");

// ==========================================
// BASE URL (PRODUCTION)
// ==========================================
//window.BASE_URL = "https://amitit.com:8080";

window.BASE_URL = "http://103.180.236.80:8087";
// ==========================================
// TOAST helper
// ==========================================
function showToast(msg, type = "success") {
  Toastify({
    text: msg,
    duration: 2000,
    gravity: "top",
    position: "right",
    close: true,
    style: {
      background: type === "success" ? "#22c55e" : "#ef4444",
    },
  }).showToast();
}

const form = document.getElementById("loginForm");

// ==========================================
// GLOBAL VARIABLES
// ==========================================
let userDeviceIP = "";
let userInternetIP = "";
let loggedInUsername = "";

// ==========================================
// VERSION INFO
// ==========================================
const APP_NAME = "AmitITSecurePlayer";
const CURRENT_VERSION = "4.0.0";

// =====================================================
//  FIXED — GET DEVICE LOCAL IP (LAN IP)
// =====================================================
async function getLocalDeviceIP() {
  return new Promise((resolve) => {
    let foundIP = false;

    const pc = new RTCPeerConnection({ iceServers: [] });
    pc.createDataChannel("");
    pc.createOffer().then((offer) => pc.setLocalDescription(offer));

    pc.onicecandidate = (ice) => {
      if (!ice || !ice.candidate) return;

      const ipRegex = /([0-9]{1,3}(\.[0-9]{1,3}){3})/;
      const match = ice.candidate.candidate.match(ipRegex);

      if (match) {
        const ip = match[1];

        if (ip.startsWith("192.") || ip.startsWith("10.") || ip.startsWith("172.")) {
          foundIP = true;
          resolve(ip);
          pc.close();
        }
      }
    };

    setTimeout(() => {
      if (!foundIP) resolve("Local IP Not Found");
    }, 1500);
  });
}

// =====================================================
// NEW — GET PUBLIC INTERNET IP
// =====================================================
async function getInternetIP() {
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    const data = await res.json();
    return data.ip ?? "Unknown Internet IP";
  } catch (err) {
    console.error("Internet IP Fetch Error:", err);
    return "Unknown Internet IP";
  }
}

// =====================================================
// OVERWRITE FUNCTION — RETURNS BOTH IPS
// =====================================================
async function getUserIP() {
  try {
    const localIP = await getLocalDeviceIP();
    const publicIP = await getInternetIP();

    console.log("LOCAL DEVICE IP:", localIP);
    console.log("PUBLIC INTERNET IP:", publicIP);

    userDeviceIP = localIP;
    userInternetIP = publicIP;

    return { localIP, publicIP };
  } catch (err) {
    console.error("IP Fetch Error:", err);
    return { localIP: "Unknown", publicIP: "Unknown" };
  }
}

// ==========================================
// FORM SUBMIT HANDLER
// ==========================================
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  console.log("Login button pressed");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value.trim();

  // ===============================================
  // 1️⃣ VERSION CHECK
  // ===============================================
  try {
    const versionRes = await fetch(
      `${window.BASE_URL}/app/version/check?appName=${APP_NAME}&currentVersion=${CURRENT_VERSION}`
    );

    const versionData = await versionRes.json().catch(() => null);

    console.log("VERSION CHECK RESULT:", versionRes.status, versionData);

    if (versionRes.status === 200 && versionData?.status === "NO_UPDATE") {
      console.log("✔ App is up-to-date. Proceeding to login...");
    } else if (
      versionRes.status === 403 &&
      versionData?.status === "UPDATE_AVAILABLE"
    ) {
      alert(
        `🚀 New Update Available!\n\n` +
          `Title: ${versionData.title}\n` +
          `Latest Version: ${versionData.latestVersion}\n\n` +
          `You must install the new version to continue.\n` +
          `Click OK to open update website.`
      );

      window.open("https://www.amititt.com");
      return;
    } else if (versionRes.status === 404) {
      alert("⚠ No version configuration found for this app. Contact admin.");
      return;
    } else {
      alert("⚠ Version check failed. Please update the app.");
      return;
    }
  } catch (err) {
    console.error("Version Check Failed:", err);
    alert("⚠ Unable to verify app version.");
    return;
  }

  // ===============================================
  // 2️⃣ LOGIN API (ONLY IF VERSION OK)
  // ===============================================
  const result = await window.loginAPI(email, password);
  console.log("LOGIN RESULT:", result);

  if (result.token) {
    loggedInUsername = email;

    // 🔥 NEW: Fetch both IPs
    await getUserIP();

    // ===============================================
    // 3️⃣ DEVICE CHECK — SEND BOTH IPS TO BACKEND
    // ===============================================
    try {
      const deviceResponse = await fetch(`${window.BASE_URL}/device/check`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email,
          device_ip: userDeviceIP,     // Local IP
          internet_ip: userInternetIP, // Public IP
        }),
      });

      if (deviceResponse.status === 403) {
        showToast("Access Denied! Login already active on another device.", "error");
        return;
      }
    } catch (err) {
      console.error("Device Check Failed:", err);
      return;
    }

    // ===============================================
    // 4️⃣ SUCCESS FLOW
    // ===============================================
    showSuccessModal(loggedInUsername, userDeviceIP);
    showToast("Login successful!", "success");

    sessionStorage.setItem("token", result.token);
    sessionStorage.setItem("role", result.role);
    sessionStorage.setItem("email", email);

    setTimeout(() => {
      window.location.href = "./Homepage.html";
    }, 2000);
  } else {
    showToast(result.message || "Invalid credentials", "error");
  }
});

// ==========================================
// SUCCESS MODAL
// ==========================================
function showSuccessModal(username, ip) {
  const modalHTML = `
    <div id="successModal"
      class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center opacity-0 pointer-events-none transition duration-300">

      <div class="bg-white rounded-2xl p-6 w-[90%] max-w-sm text-center shadow-xl animate-pop">
        <img src="./assets/logo.png" class="w-24 h-24 mx-auto mb-3" />

        <h2 class="text-2xl font-bold text-green-600 mb-2">
          Login Successful 🎉
        </h2>

        <p class="text-gray-700 mb-1">
          <strong>User:</strong> ${username}
        </p>

        <p class="text-gray-700 mb-3">
          <strong>Device IP:</strong> ${ip}
        </p>

        <p class="text-gray-600 text-sm">
          Redirecting to your dashboard…
        </p>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHTML);

  setTimeout(() => {
    const modal = document.getElementById("successModal");
    modal.classList.remove("opacity-0", "pointer-events-none");
  }, 50);
}
