function renderAdmin() {
  document.body.replaceChildren(el(
    '<div class="wrap">' +
      nav() +
      '<main>' +
        '<h1>Admin</h1>' +
        '<p class="muted">' + (STORAGE || "(no storage host)") + '</p>' +
        '<form id="token-form" class="row">' +
          '<input id="token" type="password" placeholder="admin token" autocomplete="current-password" value="' + token() + '">' +
          '<button type="submit">Save token</button>' +
          '<button type="button" id="check">Check storage</button>' +
        '</form>' +
        '<p id="status" class="status"></p>' +
        '<h2>Note</h2>' +
        '<form id="note-form" class="stack">' +
          '<input id="note-text" placeholder="text" required>' +
          '<button type="submit">Insert</button>' +
        '</form>' +
        '<div id="notes"></div>' +
        '<h2>Statement</h2>' +
        '<form id="sql-form" class="stack">' +
          '<textarea id="sql" rows="4" spellcheck="false"></textarea>' +
          '<button type="submit">Run</button>' +
        '</form>' +
        '<pre id="sql-out"></pre>' +
      '</main>' +
    '</div>'
  ));

  const status = document.getElementById("status");
  const sql = document.getElementById("sql");
  let table = "";

  function say(message, bad) {
    status.textContent = message;
    status.className = bad ? "status bad" : "status";
  }

  function pkValue() {
    return config.notePk || "note";
  }

  document.getElementById("token-form").addEventListener("submit", function (event) {
    event.preventDefault();
    sessionStorage.setItem(TOKEN_KEY, document.getElementById("token").value.trim());
    say("Token saved in this tab only.");
  });

  document.getElementById("check").addEventListener("click", async function () {
    try {
      if (!STORAGE) throw new Error("Set config.storage or the storage-domain meta tag.");
      const health = await storage("/");
      table = health.defaultTable || "";
      say("Up. Default table: " + table);
      sql.value = 'SELECT * FROM "' + table + '" WHERE pk = ' + quote(pkValue());
      await loadNotes();
    } catch (err) {
      say(err.message, true);
    }
  });

  document.getElementById("note-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!table) {
      say("Check storage first.", true);
      return;
    }
    const text = document.getElementById("note-text").value;
    const statement =
      'INSERT INTO "' + table + '" VALUE {\'pk\':' + quote(pkValue()) +
      ',\'sk\':' + quote(Date.now()) + ',\'text\':' + quote(text) + '}';
    try {
      await storage("/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: statement })
      });
      document.getElementById("note-text").value = "";
      say("Inserted.");
      await loadNotes();
    } catch (err) {
      say(err.message, true);
    }
  });

  document.getElementById("sql-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const out = document.getElementById("sql-out");
    try {
      const result = await storage("/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statement: sql.value })
      });
      out.textContent = JSON.stringify(result, null, 2);
      if (table) await loadNotes();
    } catch (err) {
      out.textContent = err.message;
    }
  });

  async function loadNotes() {
    const box = document.getElementById("notes");
    if (!table || !token()) {
      box.replaceChildren();
      return;
    }
    const result = await storage("/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        statement: 'SELECT * FROM "' + table + '" WHERE pk = ' + quote(pkValue())
      })
    });
    const items = (result.Items || []).map(unwrapItem);
    items.sort(function (a, b) { return String(a.sk).localeCompare(String(b.sk)); });
    box.replaceChildren();
    if (!items.length) {
      box.append(el('<p class="muted">No notes yet.</p>'));
      return;
    }
    items.forEach(function (item) {
      const row = el(
        '<article class="note"><p></p><button type="button">Delete</button></article>'
      );
      row.querySelector("p").textContent = item.text || JSON.stringify(item);
      row.querySelector("button").addEventListener("click", async function () {
        try {
          await storage("/query", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              statement: 'DELETE FROM "' + table + '" WHERE pk = ' + quote(pkValue()) +
                ' AND sk = ' + quote(item.sk)
            })
          });
          await loadNotes();
        } catch (err) {
          say(err.message, true);
        }
      });
      box.append(row);
    });
  }
}
