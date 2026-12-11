(function () {
  const syncedThisVisit = new Set();

  function getCurrentSlug() {
    const match = window.location.pathname.match(/^\/problems\/([^/]+)/);
    return match ? match[1].toLowerCase() : null;
  }

  function showToast(text, isError) {
    const existing = document.getElementById("preppulse-sync-toast");
    if (existing) existing.remove();
    const el = document.createElement("div");
    el.id = "preppulse-sync-toast";
    el.textContent = text;
    Object.assign(el.style, {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      zIndex: "999999",
      padding: "10px 14px",
      borderRadius: "10px",
      fontSize: "12px",
      fontWeight: "600",
      fontFamily: "system-ui, sans-serif",
      color: "#ffffff",
      background: isError ? "#e11d48" : "#059669",
      boxShadow: "0 10px 25px rgba(0,0,0,0.25)",
    });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  function checkAcceptedResult() {
    const slug = getCurrentSlug();
    if (!slug || syncedThisVisit.has(slug)) return;

    const resultNode = document.querySelector('[data-e2e-locator="submission-result"]');
    if (!resultNode) return;

    const resultText = (resultNode.textContent || "").trim();
    if (resultText === "Accepted") {
      syncedThisVisit.add(slug);
      chrome.runtime.sendMessage(
        { type: "SYNC_SLUGS", slugs: [slug], status: "solved" },
        (resp) => {
          if (chrome.runtime.lastError) return;
          if (resp?.ok) {
            showToast(`PrepPulse: "${slug}" synced as Solved`, false);
          } else if (resp?.error) {
            showToast(`PrepPulse Sync: ${resp.error}`, true);
          }
        }
      );
    }
  }

  const observer = new MutationObserver(() => checkAcceptedResult());
  observer.observe(document.body, { childList: true, subtree: true });
  setInterval(checkAcceptedResult, 2500);
})();
