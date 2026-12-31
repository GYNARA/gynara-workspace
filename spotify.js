(() => {
  const CLIENT_ID_KEY = 'gynara_spotify_client_id';
  const VERIFIER_KEY = 'gynara_spotify_code_verifier';
  const TOKENS_KEY = 'gynara_spotify_tokens';
  const SCOPES = [
    'streaming',
    'user-read-email',
    'user-read-private',
    'user-read-playback-state',
    'user-modify-playback-state',
  ].join(' ');

  const REDIRECT_URI = window.location.origin + window.location.pathname;

  // Elements
  const spotifyStatusDot = document.getElementById('spotifyStatusDot');
  const spotifyStatusText = document.getElementById('spotifyStatusText');
  const spotifyOriginWarning = document.getElementById('spotifyOriginWarning');
  const spotifyAuthView = document.getElementById('spotifyAuthView');
  const spotifyPlayerView = document.getElementById('spotifyPlayerView');
  const spotifyLogoutBtn = document.getElementById('spotifyLogoutBtn');
  const spotifyClientIdInput = document.getElementById('spotifyClientIdInput');
  const redirectUriDisplay = document.getElementById('redirectUriDisplay');
  const copyRedirectBtn = document.getElementById('copyRedirectBtn');
  const spotifyLoginBtn = document.getElementById('spotifyLoginBtn');
  const spotifyAlert = document.getElementById('spotifyAlert');

  const spotifySearchForm = document.getElementById('spotifySearchForm');
  const spotifySearchInput = document.getElementById('spotifySearchInput');
  const searchTypeBtns = document.querySelectorAll('[data-search-type]');
  const spotifyResults = document.getElementById('spotifyResults');

  const spotifyTabBtns = document.querySelectorAll('[data-spotify-tab]');
  const spotifySearchTab = document.getElementById('spotifySearchTab');
  const spotifyQueueTab = document.getElementById('spotifyQueueTab');
  const spotifyQueueList = document.getElementById('spotifyQueueList');
  const queueCountBadge = document.getElementById('queueCountBadge');
  const clearQueueBtn = document.getElementById('clearQueueBtn');
  const spotifyLyricsTab = document.getElementById('spotifyLyricsTab');
  const lyricsTrackBadge = document.getElementById('lyricsTrackBadge');
  const refreshLyricsBtn = document.getElementById('refreshLyricsBtn');
  const lyricsContainer = document.getElementById('lyricsContainer');
  const quickLyricsBtn = document.getElementById('quickLyricsBtn');

  const npCoverWrap = document.getElementById('npCoverWrap');
  const npCover = document.getElementById('npCover');
  const npTitle = document.getElementById('npTitle');
  const npArtist = document.getElementById('npArtist');
  const npDevice = document.getElementById('npDevice');
  const npCurrentTime = document.getElementById('npCurrentTime');
  const npDuration = document.getElementById('npDuration');
  const npProgressBar = document.getElementById('npProgressBar');

  const prevTrackBtn = document.getElementById('prevTrackBtn');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const nextTrackBtn = document.getElementById('nextTrackBtn');
  const muteBtn = document.getElementById('muteBtn');
  const volumeSlider = document.getElementById('volumeSlider');

  // State
  let searchType = 'track';
  let activeSpotifyTab = 'search';
  let player = null;
  let deviceId = null;
  let isPaused = true;
  let currentPositionMs = 0;
  let currentDurationMs = 0;
  let progressTimer = null;
  let lastVolume = 0.7;
  let isMuted = false;
  let currentTrackKey = '';
  let currentTrackMeta = null;
  let syncedLyrics = [];
  let activeLyricIndex = -1;
  const QUEUE_KEY = 'gynara_spotify_queue_v1';
  let spotifyQueue = (() => {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();
  let isAutoAdvancing = false;
  let lastAutoAdvanceAt = 0;

  // ==================== HELPERS ====================
  function showAlert(message, type = 'info') {
    spotifyAlert.textContent = message;
    spotifyAlert.className = 'alert-box';
    if (type === 'error') spotifyAlert.classList.add('alert-error');
    if (type === 'warning') spotifyAlert.classList.add('alert-warning');
    spotifyAlert.classList.remove('hidden');
  }

  function hideAlert() {
    spotifyAlert.classList.add('hidden');
  }

  function formatMs(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
  }

  function setConnectionUI(connected, label) {
    spotifyStatusDot.classList.toggle('connected', connected);
    spotifyStatusText.textContent = connected ? 'Connected' : label;
    const nowPlayingBadge = document.getElementById('nowPlayingBadge');
    const npBadgeText = document.getElementById('npBadgeText');
    if (nowPlayingBadge) nowPlayingBadge.classList.toggle('live', connected);
    if (npBadgeText) npBadgeText.textContent = connected ? 'Connected' : 'Offline';
    spotifyAuthView.classList.toggle('hidden', connected);
    spotifyPlayerView.classList.toggle('hidden', !connected);
    spotifyLogoutBtn.classList.toggle('hidden', !connected);
  }

  function checkOriginWarnings() {
    if (window.location.protocol === 'file:') {
      spotifyOriginWarning.textContent =
        'Anda membuka file langsung (file://). Untuk login & memutar Spotify, jalankan aplikasi melalui server lokal seperti http://127.0.0.1:5173/';
      spotifyOriginWarning.classList.remove('hidden');
    } else if (window.location.hostname === 'localhost') {
      spotifyOriginWarning.textContent =
        'Tips: Spotify kini mewajibkan 127.0.0.1 (bukan localhost) untuk Redirect URI. Buka lewat http://127.0.0.1:' +
        (window.location.port || '5173') +
        '/ agar login berjalan lancar.';
      spotifyOriginWarning.classList.remove('hidden');
    }
  }

  // ==================== PKCE AUTH ====================
  function generateRandomString(length) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const values = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(values, (v) => chars[v % chars.length]).join('');
  }

  async function sha256(plain) {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    return crypto.subtle.digest('SHA-256', data);
  }

  function base64urlencode(buffer) {
    return btoa(String.fromCharCode(...new Uint8Array(buffer)))
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  }

  function saveTokens(data) {
    const existing = getTokens() || {};
    const payload = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || existing.refresh_token,
      expires_at: Date.now() + (data.expires_in - 60) * 1000,
    };
    localStorage.setItem(TOKENS_KEY, JSON.stringify(payload));
    return payload;
  }

  function getTokens() {
    try {
      const raw = localStorage.getItem(TOKENS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearAuth() {
    localStorage.removeItem(TOKENS_KEY);
    localStorage.removeItem(VERIFIER_KEY);
    if (player) {
      player.disconnect();
      player = null;
    }
    deviceId = null;
    stopProgressTimer();
    setConnectionUI(false, 'Spotify Belum Terhubung');
  }

  async function startSpotifyLogin() {
    const clientId = spotifyClientIdInput.value.trim();
    if (!clientId) {
      alert('Silakan masukkan Spotify Client ID terlebih dahulu.');
      spotifyClientIdInput.focus();
      return;
    }
    if (window.location.protocol === 'file:') {
      alert('Jalankan aplikasi melalui server lokal (contoh: http://127.0.0.1:5173/) sebelum login Spotify.');
      return;
    }

    localStorage.setItem(CLIENT_ID_KEY, clientId);
    const verifier = generateRandomString(64);
    localStorage.setItem(VERIFIER_KEY, verifier);
    const challenge = base64urlencode(await sha256(verifier));

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: challenge,
      redirect_uri: REDIRECT_URI,
    });

    window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
  }

  async function exchangeCodeForToken(code) {
    const clientId = localStorage.getItem(CLIENT_ID_KEY);
    const verifier = localStorage.getItem(VERIFIER_KEY);
    if (!clientId || !verifier) {
      throw new Error('Client ID atau code verifier tidak ditemukan.');
    }

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: verifier,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error_description || data.error || 'Gagal menukar kode login Spotify.');
    }
    localStorage.removeItem(VERIFIER_KEY);
    return saveTokens(data);
  }

  async function refreshAccessToken() {
    const tokens = getTokens();
    const clientId = localStorage.getItem(CLIENT_ID_KEY);
    if (!tokens || !tokens.refresh_token || !clientId) {
      clearAuth();
      return null;
    }

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      clearAuth();
      return null;
    }
    return saveTokens(data).access_token;
  }

  async function getValidAccessToken() {
    const tokens = getTokens();
    if (!tokens) return null;
    if (Date.now() < tokens.expires_at) {
      return tokens.access_token;
    }
    return refreshAccessToken();
  }

  async function spotifyFetch(url, options = {}) {
    const token = await getValidAccessToken();
    if (!token) throw new Error('Sesi Spotify berakhir. Silakan login ulang.');

    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });

    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data.error && data.error.message) || `Spotify API error (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  // ==================== WEB PLAYBACK SDK ====================
  function loadSpotifySDK() {
    if (window.Spotify && window.Spotify.Player) {
      initPlayer();
      return;
    }

    window.onSpotifyWebPlaybackSDKReady = () => {
      initPlayer();
    };

    if (!document.getElementById('spotify-sdk-script')) {
      const script = document.createElement('script');
      script.id = 'spotify-sdk-script';
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }

  function initPlayer() {
    if (player) return;

    player = new window.Spotify.Player({
      name: 'GYNARA WORKSPACE',
      getOAuthToken: async (cb) => {
        const token = await getValidAccessToken();
        if (token) cb(token);
      },
      volume: lastVolume,
    });

    player.addListener('ready', ({ device_id }) => {
      deviceId = device_id;
      npDevice.textContent = 'Terhubung ke pemutar browser';
      hideAlert();
    });

    player.addListener('not_ready', () => {
      deviceId = null;
      npDevice.textContent = 'Pemutar sedang offline';
    });

    player.addListener('initialization_error', ({ message }) => {
      showAlert(`Gagal memuat pemutar Spotify: ${message}`, 'error');
    });

    player.addListener('authentication_error', () => {
      showAlert('Autentikasi Spotify gagal. Silakan keluar dan login ulang.', 'error');
    });

    player.addListener('account_error', () => {
      showAlert(
        'Pemutaran langsung di browser membutuhkan akun Spotify Premium. Anda tetap bisa mencari lagu, atau gunakan akun Premium untuk memutar di sini.',
        'warning'
      );
      npDevice.textContent = 'Membutuhkan Spotify Premium';
    });

    player.addListener('player_state_changed', (state) => {
      if (!state) return;
      const track = state.track_window.current_track;
      isPaused = state.paused;
      currentPositionMs = state.position;
      currentDurationMs = state.duration;

      if (track) {
        npTitle.textContent = track.name;
        npArtist.textContent = track.artists.map((a) => a.name).join(', ');
        if (track.album && track.album.images && track.album.images.length > 0) {
          npCover.src = track.album.images[0].url;
        }

        const primaryArtist = track.artists[0]?.name || '';
        const nextKey = `${track.name}::${primaryArtist}`;
        if (nextKey !== currentTrackKey) {
          currentTrackKey = nextKey;
          currentTrackMeta = {
            trackName: track.name,
            artistName: primaryArtist,
            albumName: track.album?.name || '',
            durationSec: Math.round((state.duration || 0) / 1000),
          };
          fetchLyrics(currentTrackMeta);
          setMotionTrack(track.name, primaryArtist);
        }
      }

      npCoverWrap.classList.toggle('is-playing', !isPaused);
      const eqBars = document.getElementById('eqBars');
      if (eqBars) eqBars.classList.toggle('active', !isPaused);
      const npBadgeText = document.getElementById('npBadgeText');
      if (npBadgeText) npBadgeText.textContent = isPaused ? 'Paused' : 'Now Playing';
      playPauseBtn.textContent = isPaused ? '▶' : '⏸';
      updateProgressUI();

      if (isPaused) {
        stopProgressTimer();
        // Detect natural track end and auto-advance to next queued track
        const endedNaturally =
          state.position === 0 &&
          state.duration > 0 &&
          state.track_window?.previous_tracks?.length > 0 &&
          spotifyQueue.length > 0;
        if (endedNaturally) {
          playNextFromQueue();
        }
      } else {
        startProgressTimer();
      }
    });

    player.connect();
  }

  function updateProgressUI() {
    npCurrentTime.textContent = formatMs(currentPositionMs);
    npDuration.textContent = formatMs(currentDurationMs);
    const pct = currentDurationMs > 0 ? Math.min(100, (currentPositionMs / currentDurationMs) * 100) : 0;
    npProgressBar.value = String(Math.round(pct));
    syncActiveLyricLine();
  }

  function startProgressTimer() {
    stopProgressTimer();
    progressTimer = setInterval(() => {
      if (!isPaused && currentDurationMs > 0) {
        currentPositionMs = Math.min(currentDurationMs, currentPositionMs + 500);
        updateProgressUI();
        if (spotifyQueue.length > 0 && currentDurationMs - currentPositionMs <= 1000) {
          playNextFromQueue();
        }
      }
    }, 500);
  }

  function stopProgressTimer() {
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
  }

  // ==================== SEARCH & PLAY ====================
  async function searchSpotify(query) {
    spotifyResults.innerHTML = '<div class="empty-state">Mencari di Spotify...</div>';
    hideAlert();

    try {
      const params = new URLSearchParams({
        q: query,
        type: searchType,
        limit: '10',
      });
      const data = await spotifyFetch(`https://api.spotify.com/v1/search?${params.toString()}`);
      renderResults(data);
    } catch (err) {
      spotifyResults.innerHTML = '<div class="empty-state">Pencarian gagal.</div>';
      showAlert(err.message, 'error');
    }
  }

  function renderResults(data) {
    spotifyResults.innerHTML = '';
    const items = searchType === 'track' ? data?.tracks?.items || [] : data?.playlists?.items || [];

    if (items.length === 0) {
      spotifyResults.innerHTML = '<div class="empty-state">Tidak ada hasil yang cocok. Coba kata kunci lain.</div>';
      return;
    }

    items.forEach((item) => {
      if (!item) return;
      const row = document.createElement('div');
      row.className = 'track-row';

      const img = document.createElement('img');
      img.className = 'track-thumb';
      const images = searchType === 'track' ? item.album?.images : item.images;
      img.src =
        images && images.length > 0
          ? images[images.length - 1].url || images[0].url
          : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44'%3E%3Crect width='44' height='44' rx='8' fill='%230f2854'/%3E%3C/svg%3E";
      img.alt = item.name || 'Sampul';

      const info = document.createElement('div');
      info.className = 'track-info';

      const name = document.createElement('div');
      name.className = 'track-name';
      name.textContent = item.name;

      const sub = document.createElement('div');
      sub.className = 'track-sub';
      sub.textContent =
        searchType === 'track'
          ? item.artists.map((a) => a.name).join(', ')
          : `Playlist • ${item.owner?.display_name || 'Spotify'}`;

      info.append(name, sub);

      const actions = document.createElement('div');
      actions.className = 'track-row-actions';

      if (searchType === 'track') {
        const qBtn = document.createElement('button');
        qBtn.type = 'button';
        qBtn.className = 'btn-queue-add';
        qBtn.title = 'Tambah ke Queue';
        qBtn.textContent = '+ Q';
        qBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          addToQueue({
            uri: item.uri,
            name: item.name,
            artist: item.artists.map((a) => a.name).join(', '),
            thumb:
              images && images.length > 0
                ? images[images.length - 1].url || images[0].url
                : '',
          });
          qBtn.textContent = '✓';
          qBtn.classList.add('added');
          setTimeout(() => {
            qBtn.textContent = '+ Q';
            qBtn.classList.remove('added');
          }, 1100);
        });
        actions.appendChild(qBtn);
      }

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'track-play-badge';
      playBtn.title = 'Putar';
      playBtn.setAttribute('aria-label', `Putar ${item.name}`);
      playBtn.textContent = '▶';

      const handlePlay = () => playItem(item.uri, searchType === 'playlist');
      row.addEventListener('click', handlePlay);
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handlePlay();
      });

      actions.appendChild(playBtn);
      row.append(img, info, actions);
      spotifyResults.appendChild(row);
    });

    if (window.gsap && spotifyResults.children.length) {
      window.gsap.fromTo(
        spotifyResults.children,
        { y: 10, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.3,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        }
      );
    }
  }

  // ==================== QUEUE & AUTO-NEXT ====================
  function saveQueue() {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(spotifyQueue));
    if (queueCountBadge) {
      queueCountBadge.textContent = String(spotifyQueue.length);
    }
  }

  function addToQueue(track) {
    spotifyQueue.push(track);
    saveQueue();
    renderQueue();
  }

  async function playNextFromQueue() {
    if (spotifyQueue.length === 0 || isAutoAdvancing) return;
    if (Date.now() - lastAutoAdvanceAt < 2500) return;

    isAutoAdvancing = true;
    lastAutoAdvanceAt = Date.now();
    const nextTrack = spotifyQueue.shift();
    saveQueue();
    renderQueue();

    try {
      await playItem(nextTrack.uri, false);
    } finally {
      setTimeout(() => {
        isAutoAdvancing = false;
      }, 1500);
    }
  }

  function renderQueue() {
    if (!spotifyQueueList) return;
    if (queueCountBadge) queueCountBadge.textContent = String(spotifyQueue.length);

    spotifyQueueList.innerHTML = '';
    if (spotifyQueue.length === 0) {
      spotifyQueueList.innerHTML =
        '<div class="empty-state">Queue masih kosong. Klik tombol <strong>+ Q</strong> pada hasil pencarian lagu untuk menambahkan ke antrean.</div>';
      return;
    }

    spotifyQueue.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'track-row';

      const img = document.createElement('img');
      img.className = 'track-thumb';
      img.src =
        item.thumb ||
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44'%3E%3Crect width='44' height='44' rx='8' fill='%230f2854'/%3E%3C/svg%3E";
      img.alt = item.name || 'Sampul';

      const info = document.createElement('div');
      info.className = 'track-info';

      const name = document.createElement('div');
      name.className = 'track-name';
      name.textContent = `${idx + 1}. ${item.name}`;

      const sub = document.createElement('div');
      sub.className = 'track-sub';
      sub.textContent = item.artist || 'Spotify';

      info.append(name, sub);

      const actions = document.createElement('div');
      actions.className = 'track-row-actions';

      if (idx > 0) {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'q-mini-btn';
        upBtn.title = 'Naikkan';
        upBtn.textContent = '↑';
        upBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          [spotifyQueue[idx - 1], spotifyQueue[idx]] = [spotifyQueue[idx], spotifyQueue[idx - 1]];
          saveQueue();
          renderQueue();
        });
        actions.appendChild(upBtn);
      }

      if (idx < spotifyQueue.length - 1) {
        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'q-mini-btn';
        downBtn.title = 'Turunkan';
        downBtn.textContent = '↓';
        downBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          [spotifyQueue[idx + 1], spotifyQueue[idx]] = [spotifyQueue[idx], spotifyQueue[idx + 1]];
          saveQueue();
          renderQueue();
        });
        actions.appendChild(downBtn);
      }

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'q-mini-btn danger';
      rmBtn.title = 'Hapus dari queue';
      rmBtn.textContent = '✕';
      rmBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        spotifyQueue.splice(idx, 1);
        saveQueue();
        renderQueue();
      });
      actions.appendChild(rmBtn);

      row.addEventListener('click', async () => {
        spotifyQueue.splice(idx, 1);
        saveQueue();
        renderQueue();
        await playItem(item.uri, false);
      });

      row.append(img, info, actions);
      spotifyQueueList.appendChild(row);
    });
  }

  // ==================== LYRICS (LRCLIB) ====================
  function switchSpotifyTab(tabName) {
    activeSpotifyTab = tabName;
    spotifyTabBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.spotifyTab === tabName);
    });
    spotifySearchTab.classList.toggle('hidden', tabName !== 'search');
    if (spotifyQueueTab) spotifyQueueTab.classList.toggle('hidden', tabName !== 'queue');
    spotifyLyricsTab.classList.toggle('hidden', tabName !== 'lyrics');
    quickLyricsBtn.classList.toggle('active', tabName === 'lyrics');
    if (tabName === 'lyrics') {
      requestAnimationFrame(() => updateLyricsTransform());
    }
  }

  function parseLrc(lrcText) {
    if (!lrcText) return [];
    const lines = [];
    const regex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\](.*)/;

    lrcText.split('\n').forEach((rawLine) => {
      const match = rawLine.match(regex);
      if (!match) return;
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const msRaw = match[3] || '0';
      const ms = msRaw.length === 2 ? Number(msRaw) * 10 : Number(msRaw);
      const timeMs = (min * 60 + sec) * 1000 + ms;
      const text = match[4].trim();
      if (text) {
        lines.push({ timeMs, text });
      }
    });

    return lines;
  }

  async function fetchLyrics(meta) {
    if (!meta || !meta.trackName) return;
    lyricsTrackBadge.textContent = `${meta.trackName} — ${meta.artistName}`;
    lyricsContainer.innerHTML = '<div class="empty-state">Mencari lirik lagu...</div>';
    syncedLyrics = [];
    activeLyricIndex = -1;

    try {
      let record = null;
      const getParams = new URLSearchParams({
        track_name: meta.trackName,
        artist_name: meta.artistName,
      });
      if (meta.albumName) getParams.set('album_name', meta.albumName);
      if (meta.durationSec > 0) getParams.set('duration', String(meta.durationSec));

      const res = await fetch(`https://lrclib.net/api/get?${getParams.toString()}`);
      if (res.ok) {
        record = await res.json();
      } else {
        const searchParams = new URLSearchParams({
          q: `${meta.trackName} ${meta.artistName}`.trim(),
        });
        const searchRes = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`);
        if (searchRes.ok) {
          const list = await searchRes.json();
          if (Array.isArray(list) && list.length > 0) {
            record = list.find((item) => item.syncedLyrics || item.plainLyrics) || list[0];
          }
        }
      }

      if (!record || (!record.syncedLyrics && !record.plainLyrics)) {
        lyricsContainer.innerHTML =
          '<div class="empty-state">Lirik untuk lagu ini belum tersedia di database publik.</div>';
        return;
      }

      if (record.syncedLyrics) {
        syncedLyrics = parseLrc(record.syncedLyrics);
        if (syncedLyrics.length > 0) {
          renderSyncedLyrics();
          return;
        }
      }

      const pre = document.createElement('pre');
      pre.className = 'lyrics-plain';
      pre.textContent = record.plainLyrics;
      lyricsContainer.classList.remove('is-synced');
      lyricsContainer.classList.add('is-plain');
      lyricsContainer.innerHTML = '';
      lyricsContainer.appendChild(pre);
    } catch {
      lyricsContainer.innerHTML =
        '<div class="empty-state">Gagal memuat lirik. Periksa koneksi internet lalu coba Muat Ulang.</div>';
    }
  }

  function renderSyncedLyrics() {
    lyricsContainer.classList.remove('is-plain');
    lyricsContainer.classList.add('is-synced');
    lyricsContainer.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'lyrics-lines';

    syncedLyrics.forEach((line, idx) => {
      const div = document.createElement('div');
      div.className = 'lyric-line';
      div.dataset.index = String(idx);
      div.textContent = line.text;
      div.title = 'Klik untuk lompat ke bagian ini';
      div.addEventListener('click', () => {
        if (player) player.seek(line.timeMs);
      });
      wrapper.appendChild(div);
    });

    lyricsContainer.appendChild(wrapper);
    activeLyricIndex = -1;
    syncActiveLyricLine(true);
  }

  function updateLyricsTransform() {
    const wrapper = lyricsContainer.querySelector('.lyrics-lines');
    if (!wrapper) return;
    const containerH = lyricsContainer.clientHeight;
    if (!containerH) return;

    const lineEls = wrapper.querySelectorAll('.lyric-line');
    const targetIdx = activeLyricIndex >= 0 ? activeLyricIndex : 0;
    const activeEl = lineEls[targetIdx];
    if (!activeEl) return;

    const offsetY = containerH / 2 - (activeEl.offsetTop + activeEl.offsetHeight / 2);
    wrapper.style.transform = `translate3d(0, ${offsetY}px, 0)`;
  }

  function syncActiveLyricLine(forceCenter = false) {
    if (!syncedLyrics.length) return;
    let nextIdx = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (currentPositionMs >= syncedLyrics[i].timeMs) {
        nextIdx = i;
      } else {
        break;
      }
    }

    if (!forceCenter && nextIdx === activeLyricIndex) return;
    activeLyricIndex = nextIdx;

    const lineEls = lyricsContainer.querySelectorAll('.lyric-line');
    lineEls.forEach((el, idx) => {
      const dist = Math.abs(idx - activeLyricIndex);
      el.classList.toggle('active', idx === activeLyricIndex);
      el.classList.toggle('near', dist === 1);
    });

    updateLyricsTransform();
  }

  async function playItem(uri, isContext) {
    if (!deviceId) {
      showAlert(
        'Pemutar browser belum siap atau akun tidak memiliki Spotify Premium. Tunggu sebentar jika baru login.',
        'warning'
      );
      return;
    }

    hideAlert();
    try {
      const body = isContext ? { context_uri: uri } : { uris: [uri] };
      await spotifyFetch(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (err) {
      showAlert(`Tidak dapat memutar: ${err.message}`, 'error');
    }
  }

  // ==================== EVENT LISTENERS ====================
  copyRedirectBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(REDIRECT_URI);
      copyRedirectBtn.textContent = 'Tersalin!';
      setTimeout(() => {
        copyRedirectBtn.textContent = 'Salin';
      }, 1800);
    } catch {
      alert(`Salin URI ini: ${REDIRECT_URI}`);
    }
  });

  spotifyLoginBtn.addEventListener('click', startSpotifyLogin);
  spotifyLogoutBtn.addEventListener('click', clearAuth);

  spotifySearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = spotifySearchInput.value.trim();
    if (!q) return;
    searchSpotify(q);
  });

  searchTypeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      searchType = btn.dataset.searchType;
      searchTypeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const q = spotifySearchInput.value.trim();
      if (q) searchSpotify(q);
    });
  });

  playPauseBtn.addEventListener('click', () => {
    if (player) player.togglePlay();
  });

  prevTrackBtn.addEventListener('click', () => {
    if (player) player.previousTrack();
  });

  nextTrackBtn.addEventListener('click', () => {
    if (spotifyQueue.length > 0) {
      playNextFromQueue();
    } else if (player) {
      player.nextTrack();
    }
  });

  if (clearQueueBtn) {
    clearQueueBtn.addEventListener('click', () => {
      spotifyQueue = [];
      saveQueue();
      renderQueue();
    });
  }

  volumeSlider.addEventListener('input', () => {
    const vol = Number(volumeSlider.value) / 100;
    lastVolume = vol;
    isMuted = vol === 0;
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
    if (player) player.setVolume(vol);
  });

  muteBtn.addEventListener('click', () => {
    if (!player) return;
    isMuted = !isMuted;
    if (isMuted) {
      player.setVolume(0);
      volumeSlider.value = '0';
      muteBtn.textContent = '🔇';
    } else {
      const restore = lastVolume > 0 ? lastVolume : 0.7;
      player.setVolume(restore);
      volumeSlider.value = String(Math.round(restore * 100));
      muteBtn.textContent = '🔊';
    }
  });

  spotifyTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchSpotifyTab(btn.dataset.spotifyTab);
    });
  });

  quickLyricsBtn.addEventListener('click', () => {
    switchSpotifyTab(activeSpotifyTab === 'lyrics' ? 'search' : 'lyrics');
  });

  refreshLyricsBtn.addEventListener('click', () => {
    if (currentTrackMeta) {
      fetchLyrics(currentTrackMeta);
    }
  });

  npProgressBar.addEventListener('change', () => {
    if (!player || !currentDurationMs) return;
    const targetMs = Math.round((Number(npProgressBar.value) / 100) * currentDurationMs);
    player.seek(targetMs);
  });

  // ==================== INIT ====================
  async function initSpotify() {
    redirectUriDisplay.textContent = REDIRECT_URI;
    const savedClientId = localStorage.getItem(CLIENT_ID_KEY);
    if (savedClientId) {
      spotifyClientIdInput.value = savedClientId;
    }

    checkOriginWarnings();

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const authError = params.get('error');

    if (authError) {
      window.history.replaceState({}, document.title, window.location.pathname);
      setConnectionUI(false, 'Login Dibatalkan');
      return;
    }

    if (code) {
      try {
        await exchangeCodeForToken(code);
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (err) {
        window.history.replaceState({}, document.title, window.location.pathname);
        setConnectionUI(false, 'Spotify Gagal Terhubung');
        alert(err.message);
        return;
      }
    }

    const token = await getValidAccessToken();
    if (token) {
      setConnectionUI(true, 'Spotify Terhubung');
      loadSpotifySDK();
    } else {
      setConnectionUI(false, 'Spotify Belum Terhubung');
    }
  }

  // ==================== PER-TRACK MOTION GRAPHIC ====================
  const motionPalettes = [
    ['#38bdf8', '#2563eb', '#1db954'],
    ['#60a5fa', '#818cf8', '#38bdf8'],
    ['#34d399', '#0ea5e9', '#6366f1'],
    ['#38bdf8', '#c084fc', '#2563eb'],
    ['#22d3ee', '#3b82f6', '#10b981'],
  ];
  let motionColors = motionPalettes[0];
  let motionSeed = 1.3;

  function setMotionTrack(trackName, artistName) {
    const str = `${trackName || ''}|${artistName || ''}`;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    motionColors = motionPalettes[hash % motionPalettes.length];
    motionSeed = 0.8 + (hash % 100) / 80;
  }

  function initMotionGraphic() {
    const canvas = document.getElementById('spotifyMotionCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 320;
    let height = 114;

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    if (window.ResizeObserver && canvas.parentElement) {
      new ResizeObserver(resize).observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', resize);
    }

    const particles = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.4 + (i % 3) * 0.9,
      speed: 0.0014 + Math.random() * 0.0022,
      drift: Math.random() * Math.PI * 2,
    }));

    let t = 0;
    let energy = 0.25;

    function draw() {
      const targetEnergy = !isPaused ? 1 : 0.2;
      energy += (targetEnergy - energy) * 0.06;
      t += 0.025 * (0.4 + energy * 1.15) * motionSeed;

      ctx.clearRect(0, 0, width, height);

      // Soft aurora wave ribbons
      const [c1, c2, c3] = motionColors;
      [
        { amp: 14 * energy + 3, freq: 0.014, phase: t, color: c1, alpha: 0.22 },
        { amp: 10 * energy + 2, freq: 0.021, phase: -t * 1.25 + 1.8, color: c2, alpha: 0.2 },
      ].forEach((wave, idx) => {
        ctx.save();
        ctx.beginPath();
        const baseY = height * (idx === 0 ? 0.66 : 0.78);
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 6) {
          const y =
            baseY +
            Math.sin(x * wave.freq + wave.phase) * wave.amp +
            Math.cos(x * wave.freq * 0.6 - wave.phase * 0.8) * (wave.amp * 0.45);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.globalAlpha = wave.alpha * (0.55 + energy * 0.6);
        const grad = ctx.createLinearGradient(0, baseY - 24, width, height);
        grad.addColorStop(0, wave.color);
        grad.addColorStop(1, 'rgba(5, 10, 24, 0)');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      });

      // Bottom spectrum equalizer bars
      const barCount = Math.max(16, Math.floor(width / 11));
      const gap = 3;
      const barW = (width - gap * (barCount - 1)) / barCount;
      for (let i = 0; i < barCount; i++) {
        const waveVal =
          Math.abs(Math.sin(t * 1.7 + i * 0.45)) * 0.65 +
          Math.abs(Math.cos(t * 1.15 - i * 0.28)) * 0.35;
        const barH = 3 + waveVal * (22 * energy + 2);
        const bx = i * (barW + gap);
        const by = height - barH;
        const grad = ctx.createLinearGradient(bx, by, bx, height);
        grad.addColorStop(0, i % 3 === 0 ? c3 : c1);
        grad.addColorStop(1, 'rgba(37, 99, 235, 0.12)');
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.22 + energy * 0.38;
        ctx.fillRect(bx, by, barW, barH);
      }

      // Drifting glowing particles
      particles.forEach((p) => {
        p.y -= p.speed * (0.35 + energy * 1.4);
        p.x += Math.sin(t * 0.8 + p.drift) * 0.0006;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, p.r, 0, Math.PI * 2);
        ctx.fillStyle = c1;
        ctx.globalAlpha = 0.18 + energy * 0.36;
        ctx.fill();
      });

      ctx.globalAlpha = 1;
      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  // Data untuk motion.js
  window.gynaraMotionState = () => ({
    lyrics: syncedLyrics,
    pos: currentPositionMs,
    playing: !isPaused,
    title: currentTrackMeta ? currentTrackMeta.trackName : '',
  });

  renderQueue();
  initMotionGraphic();
  initSpotify();
})();
