(function () {
  "use strict";

  var form = document.getElementById("diagnostic-form");
  var output = document.getElementById("diagnostic-output");
  var status = document.getElementById("diagnostic-status");
  var copy = document.getElementById("copy-diagnostics");
  if (!form || !output || !status || !copy) return;
  var release = window.AKALYNTH_ANDROID_RELEASE || {
    version_code: 2026120505,
    version_name: "0.1.31-prod-v25",
    apk_sha256: "2f178ec57db5f991dc0a4fbe7d3fe1f993868cdeac1aebd7a31c55526974a5af",
    size_bytes: 43762586,
    required: false,
    published_at: "2026-12-05T18:05:24Z",
    source_commit: "7ffc96f78bcd2117956eed0819f3f3081a492708",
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
