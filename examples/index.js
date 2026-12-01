function renderHome() {
  document.body.replaceChildren(el(
    '<div class="wrap">' +
      nav() +
      '<main>' +
        '<h1>' + config.name + '</h1>' +
        '<p>This page does not call storage. Database calls happen on <a href="/admin">/admin</a>.</p>' +
      '</main>' +
    '</div>'
  ));
}

function renderMissing() {
  document.body.replaceChildren(el(
    '<div class="wrap">' +
      nav() +
      '<main>' +
        '<h1>Not found</h1>' +
        '<p>No page at <code>' + path() + '</code>.</p>' +
      '</main>' +
    '</div>'
  ));
}
