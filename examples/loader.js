// Loaded by index.html after config.js. Fetches index.js and admin.js from config.base.

var STORAGE = (
  config.storage ||
  (document.querySelector('meta[name="storage-domain"]') || {}).content ||
  ""
).replace(/\/$/, "");

var TOKEN_KEY = "storage-admin-token";

function path() {
  const p = location.pathname.replace(/\/+$/, "");
  return p || "/";
}

function token() {
  return sessionStorage.getItem(TOKEN_KEY) || "";
}

async function storage(urlPath, options) {
  const headers = Object.assign({}, options && options.headers);
  const tok = token();
  if (tok) headers.Authorization = "Bearer " + tok;
  const res = await fetch(STORAGE + urlPath, Object.assign({}, options, { headers: headers }));
  const text = await res.text();
  let body = text;
  try { body = JSON.parse(text); } catch (e) {}
  if (!res.ok) {
    const msg = body && body.error ? body.error : (text || res.statusText);
    throw new Error(msg);
  }
  return body;
}

function unwrap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const keys = Object.keys(value);
  if (keys.length !== 1) return value;
  if (keys[0] === "S" || keys[0] === "N" || keys[0] === "BOOL") return value[keys[0]];
  if (keys[0] === "NULL") return null;
  return value;
}

function unwrapItem(item) {
  const out = {};
  Object.keys(item || {}).forEach(function (key) { out[key] = unwrap(item[key]); });
  return out;
}

function quote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function el(html) {
  const node = document.createElement("template");
  node.innerHTML = html.trim();
  return node.content.firstChild;
}

function nav() {
  const here = path();
  return (
    '<header>' +
      '<a class="brand" href="/">' + config.name + '</a>' +
      '<nav>' +
        '<a href="/" class="' + (here === "/" ? "on" : "") + '">Home</a>' +
        '<a href="/admin" class="' + (here === "/admin" ? "on" : "") + '">Admin</a>' +
      '</nav>' +
    '</header>'
  );
}

function render() {
  const here = path();
  if (here === "/") renderHome();
  else if (here === "/admin") renderAdmin();
  else renderMissing();
}

function start() {
  document.addEventListener("click", function (event) {
    const link = event.target.closest && event.target.closest("a");
    if (!link || link.origin !== location.origin) return;
    event.preventDefault();
    history.pushState(null, "", link.pathname);
    render();
  });
  window.addEventListener("popstate", render);
  render();
}

function loadSequential(list, index) {
  if (index >= list.length) {
    start();
    return;
  }
  const s = document.createElement("script");
  s.src = config.base.replace(/\/$/, "") + "/" + list[index] + "?v=" + loadSequential.v;
  s.onload = function () { loadSequential(list, index + 1); };
  s.onerror = function () { console.error("Failed to load", list[index]); };
  document.head.appendChild(s);
}
loadSequential.v = Date.now();
loadSequential(["index.js", "admin.js"], 0);
