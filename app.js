(function () {
  'use strict';

  var STORAGE_KEYS = {
    apiKey: 'rlg_api_key',
    saved: 'rlg_saved_places'
  };

  var PLACES_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';

  // ---------------------------------------------------------------------
  // Persistenz: localStorage mit In-Memory-Fallback fuer den Privatmodus.
  // Jeder Zugriff ist try/catch-gekapselt; scheitert das Speichern, laeuft
  // die App einfach mit dem In-Memory-Stand weiter (nur fuer die Sitzung).
  // ---------------------------------------------------------------------
  var apiKeyCache = null;
  var savedCache = [];

  function loadApiKey() {
    try {
      apiKeyCache = window.localStorage.getItem(STORAGE_KEYS.apiKey) || null;
    } catch (e) {
      apiKeyCache = null;
    }
  }

  function getApiKey() {
    return apiKeyCache;
  }

  function setApiKey(value) {
    apiKeyCache = value;
    try {
      window.localStorage.setItem(STORAGE_KEYS.apiKey, value);
    } catch (e) {
      /* Privatmodus o. Ae. — Key gilt nur fuer diese Sitzung */
    }
  }

  function removeApiKey() {
    apiKeyCache = null;
    try {
      window.localStorage.removeItem(STORAGE_KEYS.apiKey);
    } catch (e) {}
  }

  function loadSavedPlaces() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEYS.saved);
      savedCache = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(savedCache)) savedCache = [];
    } catch (e) {
      savedCache = [];
    }
  }

  function persistSavedPlaces() {
    try {
      window.localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(savedCache));
    } catch (e) {}
  }

  function isSaved(placeId) {
    return savedCache.some(function (p) { return p.id === placeId; });
  }

  function toggleSaved(place) {
    var idx = savedCache.findIndex(function (p) { return p.id === place.id; });
    if (idx >= 0) {
      savedCache.splice(idx, 1);
      persistSavedPlaces();
      return false;
    }
    savedCache.push({
      id: place.id,
      name: place.name,
      address: place.address,
      savedAt: Date.now()
    });
    persistSavedPlaces();
    return true;
  }

  // ---------------------------------------------------------------------
  // Tabs
  // ---------------------------------------------------------------------
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var panels = {
    search: document.getElementById('panel-search'),
    saved: document.getElementById('panel-saved'),
    key: document.getElementById('panel-key')
  };

  function switchTab(name) {
    tabButtons.forEach(function (btn) {
      var active = btn.dataset.tab === name;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });
    Object.keys(panels).forEach(function (key) {
      panels[key].hidden = key !== name;
    });
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchTab(btn.dataset.tab);
    });
  });

  document.querySelector('.tabs').addEventListener('keydown', function (e) {
    var keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (keys.indexOf(e.key) === -1) return;
    var currentIndex = tabButtons.findIndex(function (b) { return b === document.activeElement; });
    if (currentIndex === -1) return;
    var nextIndex = currentIndex;
    if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabButtons.length) % tabButtons.length;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabButtons.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = tabButtons.length - 1;
    e.preventDefault();
    tabButtons[nextIndex].focus();
    switchTab(tabButtons[nextIndex].dataset.tab);
  });

  // ---------------------------------------------------------------------
  // Status-Meldungen
  // ---------------------------------------------------------------------
  function showStatus(el, message, kind, detail) {
    el.textContent = '';
    el.className = 'status status--' + kind;
    var main = document.createElement('span');
    main.textContent = message;
    el.appendChild(main);
    if (detail) {
      var d = document.createElement('code');
      d.className = 'status__detail';
      d.textContent = detail;
      el.appendChild(d);
    }
  }

  function clearStatus(el) {
    el.textContent = '';
    el.className = 'status';
  }

  // ---------------------------------------------------------------------
  // Kopieren / Teilen
  // ---------------------------------------------------------------------
  function flashButton(btn, tempText) {
    var original = btn.textContent;
    btn.textContent = tempText;
    btn.disabled = true;
    window.setTimeout(function () {
      btn.textContent = original;
      btn.disabled = false;
    }, 1400);
  }

  function fallbackCopy(text) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(textarea);
  }

  function copyText(text, btn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        flashButton(btn, 'Kopiert');
      }).catch(function () {
        fallbackCopy(text);
        flashButton(btn, 'Kopiert');
      });
    } else {
      fallbackCopy(text);
      flashButton(btn, 'Kopiert');
    }
  }

  function shareLink(place, link, btn) {
    if (navigator.share) {
      navigator.share({
        title: place.name,
        text: 'Bewertungslink für ' + place.name,
        url: link
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        fallbackCopy(link);
        flashButton(btn, 'Kopiert');
      });
    } else {
      fallbackCopy(link);
      flashButton(btn, 'Kopiert');
    }
  }

  // ---------------------------------------------------------------------
  // Karten
  // ---------------------------------------------------------------------
  var cardTemplate = document.getElementById('card-template');

  function updateSaveButton(btn, saved) {
    btn.textContent = saved ? 'Entfernen' : 'Merken';
    btn.dataset.saved = saved ? 'true' : 'false';
    btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
  }

  function updateAllToggleButtons(placeId, saved) {
    document.querySelectorAll('[data-action="toggle-save"]').forEach(function (btn) {
      var card = btn.closest('.card');
      if (card && card.dataset.placeId === placeId) updateSaveButton(btn, saved);
    });
  }

  function buildReviewLink(placeId) {
    return 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(placeId);
  }

  function buildCard(place) {
    var node = cardTemplate.content.firstElementChild.cloneNode(true);
    var reviewLink = buildReviewLink(place.id);

    node.dataset.placeId = place.id;
    node.querySelector('[data-field="name"]').textContent = place.name;
    node.querySelector('[data-field="address"]').textContent = place.address || '(keine Adresse verfügbar)';
    node.querySelector('[data-field="placeId"]').textContent = place.id;
    node.querySelector('[data-field="reviewLink"]').textContent = reviewLink;

    var qrHost = node.querySelector('[data-role="qr"]');
    try {
      new QRCode(qrHost, {
        text: reviewLink,
        width: 128,
        height: 128,
        colorDark: '#172533',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch (e) {
      qrHost.remove();
    }

    node.querySelector('[data-action="copy-id"]').addEventListener('click', function (e) {
      copyText(place.id, e.currentTarget);
    });
    node.querySelector('[data-action="copy-link"]').addEventListener('click', function (e) {
      copyText(reviewLink, e.currentTarget);
    });
    node.querySelector('[data-action="share"]').addEventListener('click', function (e) {
      shareLink(place, reviewLink, e.currentTarget);
    });

    var saveBtn = node.querySelector('[data-action="toggle-save"]');
    updateSaveButton(saveBtn, isSaved(place.id));
    saveBtn.addEventListener('click', function () {
      var nowSaved = toggleSaved(place);
      updateAllToggleButtons(place.id, nowSaved);
      renderSavedList();
    });

    return node;
  }

  // ---------------------------------------------------------------------
  // Gemerkt-Tab
  // ---------------------------------------------------------------------
  var savedResultsEl = document.getElementById('saved-results');
  var savedEmptyHint = document.querySelector('[data-role="saved-empty"]');
  var savedCountEls = document.querySelectorAll('[data-role="saved-count"]');

  function renderSavedList() {
    savedResultsEl.textContent = '';
    savedCountEls.forEach(function (el) { el.textContent = String(savedCache.length); });
    savedEmptyHint.hidden = savedCache.length > 0;
    savedCache.slice().reverse().forEach(function (entry) {
      savedResultsEl.appendChild(buildCard({
        id: entry.id,
        name: entry.name,
        address: entry.address
      }));
    });
  }

  // ---------------------------------------------------------------------
  // Suche
  // ---------------------------------------------------------------------
  var searchForm = document.getElementById('search-form');
  var searchInput = document.getElementById('search-input');
  var searchStatus = document.getElementById('search-status');
  var searchResults = document.getElementById('search-results');
  var searchButton = searchForm.querySelector('button[type="submit"]');
  var keyStatus = document.getElementById('key-status');

  function friendlyErrorForStatus(status) {
    if (status === 403) {
      return 'Zugriff verweigert (HTTP 403). Prüfe im Google-Cloud-Projekt, ob die „Places API (New)“ aktiviert ist und ob die Schlüssel-Beschränkung diese Website erlaubt.';
    }
    if (status === 400) {
      return 'Ungültige Anfrage (HTTP 400). Das deutet meist auf einen falschen oder abgelaufenen API-Key hin — im Key-Tab prüfen.';
    }
    return 'Unerwarteter Fehler von der Google-API (HTTP ' + status + ').';
  }

  function extractApiErrorMessage(body) {
    try {
      var json = JSON.parse(body);
      if (json && json.error && json.error.message) return json.error.message;
    } catch (e) {}
    return '';
  }

  searchForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var query = searchInput.value.trim();
    if (!query) return;

    var apiKey = getApiKey();
    if (!apiKey) {
      switchTab('key');
      showStatus(keyStatus, 'Bitte zuerst einen Google-API-Key hinterlegen, um suchen zu können.', 'info');
      document.getElementById('key-input').focus();
      return;
    }

    clearStatus(searchStatus);
    searchResults.textContent = '';
    searchButton.disabled = true;
    searchButton.textContent = 'Sucht…';

    fetch(PLACES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress'
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 5,
        languageCode: 'de'
      })
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (bodyText) {
          var detail = extractApiErrorMessage(bodyText);
          showStatus(searchStatus, friendlyErrorForStatus(res.status), 'error', detail);
        });
      }
      return res.json().then(function (data) {
        var places = data.places || [];
        if (places.length === 0) {
          showStatus(searchStatus, 'Keine Treffer. Ergänze Ort oder Adresse, z. B. „Café Sonne Zürich“ statt nur „Sonne“.', 'info');
          return;
        }
        places.slice(0, 5).forEach(function (p) {
          var place = {
            id: p.id,
            name: (p.displayName && p.displayName.text) || '(ohne Namen)',
            address: p.formattedAddress || ''
          };
          searchResults.appendChild(buildCard(place));
        });
      });
    }).catch(function () {
      showStatus(searchStatus, 'Keine Verbindung zur Google-API. Die Suche braucht Internetzugang — Verbindung prüfen und erneut versuchen.', 'error');
    }).finally(function () {
      searchButton.disabled = false;
      searchButton.textContent = 'Suchen';
    });
  });

  // ---------------------------------------------------------------------
  // Key-Tab
  // ---------------------------------------------------------------------
  var keyForm = document.getElementById('key-form');
  var keyInput = document.getElementById('key-input');
  var keyToggleVisibility = document.getElementById('key-toggle-visibility');
  var keyDelete = document.getElementById('key-delete');

  keyToggleVisibility.addEventListener('click', function () {
    var showing = keyInput.type === 'text';
    keyInput.type = showing ? 'password' : 'text';
    keyToggleVisibility.textContent = showing ? 'Zeigen' : 'Verbergen';
    keyToggleVisibility.setAttribute('aria-pressed', showing ? 'false' : 'true');
  });

  keyForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = keyInput.value.trim();
    if (!value) {
      showStatus(keyStatus, 'Bitte einen Key eingeben.', 'error');
      return;
    }
    setApiKey(value);
    showStatus(keyStatus, 'Key gespeichert.', 'info');
  });

  keyDelete.addEventListener('click', function () {
    removeApiKey();
    keyInput.value = '';
    showStatus(keyStatus, 'Key gelöscht.', 'info');
  });

  // ---------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------
  loadApiKey();
  loadSavedPlaces();
  keyInput.value = getApiKey() || '';
  renderSavedList();

  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
