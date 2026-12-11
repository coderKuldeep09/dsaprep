const appUrlInput = document.getElementById("appUrl");
const lcUserInput = document.getElementById("leetcodeUsername");
const tokenInput = document.getElementById("bearerToken");
const statusEl = document.getElementById("status");

chrome.storage.sync.get(["appUrl", "leetcodeUsername", "bearerToken"], (cfg) => {
  appUrlInput.value = cfg.appUrl || "http://localhost:3000";
  lcUserInput.value = cfg.leetcodeUsername || "";
  tokenInput.value = cfg.bearerToken || "";
});

document.getElementById("saveBtn").addEventListener("click", () => {
  chrome.storage.sync.set(
    {
      appUrl: appUrlInput.value.trim() || "http://localhost:3000",
      leetcodeUsername: lcUserInput.value.trim(),
      bearerToken: tokenInput.value.trim(),
    },
    () => {
      statusEl.textContent = "Saved! Open any leetcode.com problem and solve it.";
    }
  );
});

document.getElementById("syncAllBtn").addEventListener("click", async () => {
  statusEl.textContent = "Reading your solved problems from LeetCode session...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || !tab.url.startsWith("https://leetcode.com")) {
      statusEl.textContent = "Open https://leetcode.com in the active tab first, then click Sync.";
      return;
    }

    const res = await fetch("https://leetcode.com/api/problems/all/", {
      credentials: "include",
    });
    if (!res.ok) {
      statusEl.textContent = `LeetCode returned HTTP ${res.status}. Sign in on leetcode.com first.`;
      return;
    }

    const payload = await res.json();
    const solvedSlugs = (payload.stat_status_pairs || [])
      .filter((item) => item.status === "ac" && item.stat?.question__title_slug)
      .map((item) => item.stat.question__title_slug);

    if (solvedSlugs.length === 0) {
      statusEl.textContent = "No solved problems found in your active LeetCode session.";
      return;
    }

    chrome.runtime.sendMessage(
      { type: "SYNC_SLUGS", slugs: solvedSlugs, status: "solved" },
      (resp) => {
        if (resp?.ok) {
          statusEl.textContent = `Synced ${resp.data?.syncedCount ?? solvedSlugs.length} solved questions to PrepPulse!`;
        } else {
          statusEl.textContent = resp?.error || "Sync failed.";
        }
      }
    );
  } catch (err) {
    statusEl.textContent = err?.message || "Failed to read LeetCode solved list.";
  }
});
