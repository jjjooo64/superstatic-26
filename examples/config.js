// Values a user of this example changes. Do not put admin_token here.
// These files are served from your own host (GitHub Pages or similar).
// ./deploy only needs config.js and loader.js in loader_urls, in that order,
// and style.css in style_urls. loader.js pulls in index.js and admin.js.
const config = {
  name: "example",
  base: "https://your-user.github.io/your-content-repo",
  // Leave "" to use the storage-domain meta tag that ./deploy writes.
  storage: "",
  // Value written in the pk attribute. The attribute name stays pk.
  notePk: "note"
};
