console.log("API JS LOADED");

window.BASE_URL = "https://amitit.com:8080";

window.loginAPI = async function (email, password) {
  try {
    const deviceFingerprint = window.electronAPI && typeof window.electronAPI.getDeviceFingerprint === "function"
      ? window.electronAPI.getDeviceFingerprint()
      : "";

    const res = await fetch(`${BASE_URL}/auth/login1`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, deviceFingerprint }),
    });

    return await res.json();
  } catch (err) {
    console.error("Login API Error:", err);
    return { success: false, message: "Network error" };
  }
};
