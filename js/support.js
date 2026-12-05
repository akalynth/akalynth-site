(function () {
  "use strict";

  var form = document.getElementById("diagnostic-form");
  var output = document.getElementById("diagnostic-output");
  var status = document.getElementById("diagnostic-status");
  var copy = document.getElementById("copy-diagnostics");
  if (!form || !output || !status || !copy) return;
  var release = window.AKALYNTH_ANDROID_RELEASE || {
    version_code: 2026120403,
    version_name: "0.1.26-prod-v20",
    apk_sha256: "eb3a603e5b847910fc562ff1b3919dd80e74791f86cc233ae2a7785ac9bb971b",
    size_bytes: 43091552,
    required: true,
    published_at: "2026-12-04T22:17:13Z",
    source_commit: "151e5fdd7b33e8c8831e3dab31fc8a7cb42aeb68",
  };

  function safeValue(name) {
    var field = form.elements.namedItem(name);
    return field && typeof field.value === "string" ? field.value.trim() : "";
  }

  function diagnostics() {
    return [
      "Akalynth safe diagnostics",
      "Version: " + release.version_name,
      "Build: " + release.version_code,
      "Supported Android: 8.0+ (API 26+)",
      "Page: " + location.pathname.split("/").pop(),
      "Device model: " + (safeValue("device") || "not provided"),
      "Android version: " + (safeValue("android") || "not provided"),
      "Issue category: " + safeValue("category"),
    ].join("\n");
  }

  function refresh() {
    output.value = diagnostics();
  }

  form.addEventListener("input", refresh);
  document.addEventListener("akalynth:android-release", function (event) {
    if (!event.detail || typeof event.detail.version_name !== "string") return;
    release = event.detail;
    refresh();
  });
  copy.addEventListener("click", function () {
    refresh();
    var write = navigator.clipboard && navigator.clipboard.writeText
      ? navigator.clipboard.writeText(output.value)
      : Promise.reject(new Error("clipboard_unavailable"));
    write.then(function () {
      status.textContent = "Safe diagnostics copied. No message was sent.";
    }).catch(function () {
      output.focus();
      output.select();
      status.textContent = "Clipboard access was unavailable. The safe text is selected for manual copy.";
    });
  });
  refresh();
})();
