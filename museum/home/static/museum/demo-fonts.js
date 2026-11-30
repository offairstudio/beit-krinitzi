const storageKey = "museum-demo-fonts";
const fonts = [
  { family: "Museum BarLev", weight: "400", name: "BarLevAAA", filename: "barlev-aaa-regular.otf" },
  { family: "Museum BarLev", weight: "700", name: "BarLevAAA-Bold", filename: "barlev-aaa-bold.otf" },
  { family: "Museum Atzofen", weight: "400", name: "FbAtzofen-Regular", filename: "fbatzofen-regular.otf" },
  { family: "Museum Atzofen", weight: "500", name: "FbAtzofen-Medium", filename: "fbatzofen-medium.otf" },
];

function storedFonts() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function rememberFonts(value) {
  try {
    if (value === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, value);
  } catch {
    // The current page can still use the fonts when the browser blocks tab storage.
  }
}

export function demoFontsRequested() {
  return new URLSearchParams(location.search).get("demo-fonts") === "1" || storedFonts() !== null;
}

function encode(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function loadFonts(saved) {
  const faces = await Promise.all(fonts.map(({ family, weight, name, filename }) => {
    const source = saved
      ? Uint8Array.from(atob(saved[filename]), character => character.charCodeAt(0))
      : `local("${name}")`;
    return new FontFace(family, source, { weight }).load();
  }));
  for (const face of faces) document.fonts.add(face);
  document.documentElement.classList.add("has-display-fonts");
}

export async function enableDemoFonts() {
  const saved = storedFonts();
  try {
    await loadFonts(saved ? JSON.parse(saved) : null);
    rememberFonts(saved || "");
    return;
  } catch {
    rememberFonts(null);
  }

  const dialog = document.querySelector("#demo-fonts");
  const input = dialog.querySelector('input[type="file"]');
  const status = dialog.querySelector('[role="status"]');
  dialog.addEventListener("close", () => {
    const url = new URL(location.href);
    url.searchParams.delete("demo-fonts");
    history.replaceState(history.state, "", url);
  }, { once: true });
  input.addEventListener("change", async () => {
    const files = new Map([...input.files].map(file => [file.name.toLowerCase(), file]));
    const selected = fonts.map(font => files.get(font.filename));
    if (selected.some(file => !file)) {
      status.textContent = "יש לבחור את ארבעת קובצי ה־OTF המקוריים.";
      return;
    }
    input.disabled = true;
    try {
      const encoded = Object.fromEntries(await Promise.all(selected.map(async file =>
        [file.name.toLowerCase(), await encode(file)]
      )));
      await loadFonts(encoded);
      rememberFonts(JSON.stringify(encoded));
      dialog.close();
    } catch {
      status.textContent = "הגופנים לא נטענו. אפשר לבחור שוב את קובצי המקור.";
    } finally {
      input.disabled = false;
      input.value = "";
    }
  });
  dialog.showModal();
}
