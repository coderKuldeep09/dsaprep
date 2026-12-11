chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "SYNC_SLUGS") return false;

  (async () => {
    try {
      const cfg = await chrome.storage.sync.get(["appUrl", "bearerToken", "leetcodeUsername"]);
      const baseUrl = (cfg.appUrl || "http://localhost:3000").replace(/\/+$/, "");
      const token = (cfg.bearerToken || "").trim();

      if (!token) {
        sendResponse({ ok: false, error: "Set your PrepPulse Bearer Token in the extension popup first." });
        return;
      }

      const res = await fetch(`${baseUrl}/api/v1/leetcode/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slugs: message.slugs,
          status: message.status || "solved",
          leetcode_username: cfg.leetcodeUsername || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        sendResponse({ ok: false, error: data.error || `HTTP ${res.status}` });
        return;
      }
      sendResponse({ ok: true, data });
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || "Sync failed" });
    }
  })();

  return true;
});
