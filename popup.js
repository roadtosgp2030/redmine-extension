const DEFAULT_SNIPPETS = {
  "1": "Nhờ Thành check giúp anh issue",
  "2": "anh check giúp em pr",
};

function migrateIfNeeded(snippets) {
  if (Array.isArray(snippets)) {
    const migrated = {};
    snippets.forEach((text, i) => { migrated[String(i + 1)] = text; });
    return migrated;
  }
  return snippets;
}

function loadSnippets(callback) {
  chrome.storage.sync.get({ snippets: DEFAULT_SNIPPETS }, (result) => {
    callback(migrateIfNeeded(result.snippets));
  });
}

function render(snippets) {
  const container = document.getElementById("snippets-container");
  container.innerHTML = "";

  const entries = Object.entries(snippets).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));

  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Chưa có snippet nào.";
    container.appendChild(empty);
    return;
  }

  entries.forEach(([key, text]) => {
    const row = document.createElement("div");
    row.className = "snippet";

    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = `Alt+${key.toUpperCase()}`;

    const ta = document.createElement("textarea");
    ta.rows = 2;
    ta.value = text;

    const delBtn = document.createElement("button");
    delBtn.className = "del-btn";
    delBtn.title = "Xóa snippet này";
    delBtn.textContent = "×";

    row.appendChild(badge);
    row.appendChild(ta);
    row.appendChild(delBtn);
    container.appendChild(row);

    // Auto-save on blur
    ta.addEventListener("blur", () => {
      const newText = ta.value.trim();
      if (newText === text) return;
      loadSnippets((s) => {
        s[key] = newText;
        chrome.storage.sync.set({ snippets: s });
      });
    });

    delBtn.addEventListener("click", () => {
      loadSnippets((s) => {
        delete s[key];
        chrome.storage.sync.set({ snippets: s }, () => loadSnippets(render));
      });
    });
  });
}

loadSnippets(render);

// Refresh when snippet is added via Alt+A on the page
chrome.storage.onChanged.addListener((changes) => {
  if (changes.snippets) loadSnippets(render);
});
