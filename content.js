const DEFAULT_SNIPPETS = {
  "1": "Nhờ Thành check giúp anh issue",
  "2": "anh check giúp em pr",
};

function getSnippets() {
  return new Promise((resolve) => {
    chrome.storage.sync.get({ snippets: DEFAULT_SNIPPETS }, (result) => {
      const s = result.snippets;
      // Migrate old array format
      if (Array.isArray(s)) {
        const migrated = {};
        s.forEach((text, i) => { migrated[String(i + 1)] = text; });
        chrome.storage.sync.set({ snippets: migrated });
        resolve(migrated);
      } else {
        resolve(s);
      }
    });
  });
}

function insertTextAtCursor(element, text) {
  if (element.tagName === "TEXTAREA" || element.tagName === "INPUT") {
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const value = element.value;
    element.value = value.slice(0, start) + text + value.slice(end);
    element.selectionStart = element.selectionEnd = start + text.length;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (element.isContentEditable) {
    document.execCommand("insertText", false, text);
  }
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.style.cssText = `
    position: fixed; bottom: 24px; right: 24px;
    background: #333; color: #fff; padding: 10px 18px;
    border-radius: 6px; font-size: 13px; font-family: sans-serif;
    z-index: 2147483647; opacity: 0; transition: opacity 0.2s;
    pointer-events: none;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = "1"; });
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 250);
  }, 2200);
}

function showCaptureDialog(selectedText) {
  const existing = document.getElementById("rqs-capture-overlay");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.id = "rqs-capture-overlay";
  overlay.style.cssText = `
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.45); z-index: 2147483646;
    display: flex; align-items: center; justify-content: center;
  `;

  const dialog = document.createElement("div");
  dialog.style.cssText = `
    background: #fff; border-radius: 8px; padding: 20px; width: 380px;
    box-shadow: 0 6px 24px rgba(0,0,0,0.3); font-family: sans-serif; font-size: 14px;
    color: #333;
  `;
  dialog.innerHTML = `
    <h3 style="margin:0 0 14px;font-size:15px">Thêm snippet mới</h3>
    <div style="margin-bottom:12px">
      <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">Nội dung</label>
      <textarea id="rqs-text" rows="3" style="width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #ccc;border-radius:4px;font-size:13px;font-family:inherit;resize:vertical">${selectedText.replace(/</g, "&lt;")}</textarea>
    </div>
    <div style="margin-bottom:16px">
      <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">Phím tắt &nbsp;<strong>Alt+</strong></label>
      <input id="rqs-key" type="text" maxlength="1" placeholder="vd: 3"
        style="width:56px;padding:6px;border:1px solid #ccc;border-radius:4px;font-size:15px;text-align:center;font-weight:bold" />
    </div>
    <div id="rqs-error" style="color:#d32f2f;font-size:12px;margin-bottom:10px;display:none"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button id="rqs-cancel" style="padding:7px 18px;border:1px solid #ccc;background:#fff;border-radius:4px;cursor:pointer;font-size:13px">Hủy</button>
      <button id="rqs-save" style="padding:7px 18px;background:#3b72b8;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:bold">Lưu</button>
    </div>
  `;

  overlay.appendChild(dialog);
  document.body.appendChild(overlay);

  const keyInput = dialog.querySelector("#rqs-key");
  const textInput = dialog.querySelector("#rqs-text");
  const errorEl = dialog.querySelector("#rqs-error");

  keyInput.focus();

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.style.display = "block";
  }

  async function save() {
    const key = keyInput.value.trim().toLowerCase();
    const text = textInput.value.trim();

    if (!key) return showError("Vui lòng nhập phím tắt (vd: 3, 4, b, c...)");
    if (key === "a") return showError("Alt+A đã được dùng để thêm snippet, hãy chọn phím khác.");
    if (!text) return showError("Nội dung không được để trống.");

    const snippets = await getSnippets();
    const isUpdate = !!snippets[key];
    snippets[key] = text;
    chrome.storage.sync.set({ snippets }, () => {
      overlay.remove();
      showToast(isUpdate ? `Đã cập nhật snippet Alt+${key.toUpperCase()}` : `Đã lưu snippet Alt+${key.toUpperCase()}`);
    });
  }

  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
  dialog.querySelector("#rqs-cancel").addEventListener("click", () => overlay.remove());
  dialog.querySelector("#rqs-save").addEventListener("click", save);

  keyInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); save(); }
    if (e.key === "Escape") overlay.remove();
  });

  // Prevent the keydown from bubbling and triggering snippet insert
  overlay.addEventListener("keydown", (e) => e.stopPropagation());
}

document.addEventListener("keydown", async (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

  const key = e.key.toLowerCase();

  if (key === "a") {
    const selected = window.getSelection().toString().trim();
    if (!selected) return;
    e.preventDefault();
    showCaptureDialog(selected);
    return;
  }

  const snippets = await getSnippets();
  if (!snippets[key]) return;

  const active = document.activeElement;
  if (
    active &&
    (active.tagName === "TEXTAREA" ||
      active.tagName === "INPUT" ||
      active.isContentEditable)
  ) {
    e.preventDefault();
    insertTextAtCursor(active, snippets[key]);
  }
});
