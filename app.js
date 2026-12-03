const DB_NAME = 'mi-musica-joel';
const DB_VERSION = 1;
const STORE_NAME = 'localTracks';
const ARTIST_KEY = 'mi-musica-artist';
const PLAY_COUNTS_KEY = 'mi-musica-play-counts';

const elements = {
  artistName: document.querySelector('#artistName'),
  artistTagline: document.querySelector('#artistTagline'),
  instagramLink: document.querySelector('#instagramLink'),
  playAllButton: document.querySelector('#playAllButton'),
  sharePageButton: document.querySelector('#sharePageButton'),
  toggleOwnerButton: document.querySelector('#toggleOwnerButton'),
  closeOwnerButton: document.querySelector('#closeOwnerButton'),
  ownerPanel: document.querySelector('#ownerPanel'),
  uploadForm: document.querySelector('#uploadForm'),
  uploadStatus: document.querySelector('#uploadStatus'),
  demoTrackButton: document.querySelector('#demoTrackButton'),
  artistForm: document.querySelector('#artistForm'),
  artistNameInput: document.querySelector('#artistNameInput'),
  artistTaglineInput: document.querySelector('#artistTaglineInput'),
  instagramInput: document.querySelector('#instagramInput'),
  exportButton: document.querySelector('#exportButton'),
  searchInput: document.querySelector('#searchInput'),
  trackList: document.querySelector('#trackList'),
  emptyState: document.querySelector('#emptyState'),
  emptyUploadButton: document.querySelector('#emptyUploadButton'),
  player: document.querySelector('#player'),
  playerCover: document.querySelector('#playerCover'),
  playerTitle: document.querySelector('#playerTitle'),
  playerArtist: document.querySelector('#playerArtist'),
  previousButton: document.querySelector('#previousButton'),
  playPauseButton: document.querySelector('#playPauseButton'),
  nextButton: document.querySelector('#nextButton'),
  progressInput: document.querySelector('#progressInput'),
  currentTime: document.querySelector('#currentTime'),
  durationTime: document.querySelector('#durationTime'),
  shareTrackButton: document.querySelector('#shareTrackButton'),
  audio: document.querySelector('#audio'),
  vinyl: document.querySelector('#vinyl'),
  toast: document.querySelector('#toast')
};

let artist = loadArtist();
let publishedTracks = [];
let localTracks = [];
let visibleTracks = [];
let currentTrackId = null;
let objectUrls = new Map();
let toastTimer = null;
let countedCurrentPlay = false;

function loadArtist() {
  try {
    return {
      name: 'Joel',
      tagline: 'Canciones propias para escuchar y compartir.',
      instagram: '',
      ...JSON.parse(localStorage.getItem(ARTIST_KEY) || '{}')
    };
  } catch {
    return { name: 'Joel', tagline: 'Canciones propias para escuchar y compartir.', instagram: '' };
  }
}

function saveArtist() {
  localStorage.setItem(ARTIST_KEY, JSON.stringify(artist));
  renderArtist();
}

function renderArtist() {
  elements.artistName.textContent = artist.name || 'Joel';
  elements.artistTagline.textContent = artist.tagline || '';
  elements.playerArtist.textContent = artist.name || 'Joel';
  elements.artistNameInput.value = artist.name || '';
  elements.artistTaglineInput.value = artist.tagline || '';
  elements.instagramInput.value = artist.instagram || '';
  document.title = `Mi música — ${artist.name || 'Joel'}`;

  if (artist.instagram) {
    elements.instagramLink.href = artist.instagram;
    elements.instagramLink.classList.remove('hidden');
  } else {
    elements.instagramLink.classList.add('hidden');
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = operation(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => reject(transaction.error);
  });
}

async function loadLocalTracks() {
  const tracks = await withStore('readonly', (store) => store.getAll());
  return tracks.sort((a, b) => b.createdAt - a.createdAt);
}

async function saveLocalTrack(track) {
  await withStore('readwrite', (store) => store.put(track));
}

async function deleteLocalTrack(id) {
  await withStore('readwrite', (store) => store.delete(id));
}

async function loadPublishedTracks() {
  try {
    const response = await fetch('data/tracks.json', { cache: 'no-cache' });
    if (!response.ok) return [];
    const data = await response.json();
    if (!localStorage.getItem(ARTIST_KEY) && data.artist) {
      artist = { ...artist, ...data.artist };
      renderArtist();
    }
    const tracks = Array.isArray(data) ? data : data.tracks;
    if (!Array.isArray(tracks)) return [];
    return tracks
      .filter((track) => track && track.id && track.title && track.audioUrl)
      .map((track) => ({ ...track, source: 'published' }));
  } catch {
    return [];
  }
}

function allTracks() {
  return [...localTracks.map((track) => ({ ...track, source: 'local' })), ...publishedTracks];
}

function getTrack(id) {
  return allTracks().find((track) => track.id === id);
}

function playCounts() {
  try {
    return JSON.parse(localStorage.getItem(PLAY_COUNTS_KEY) || '{}');
  } catch {
    return {};
  }
}

function incrementPlayCount(id) {
  const counts = playCounts();
  counts[id] = (counts[id] || 0) + 1;
  localStorage.setItem(PLAY_COUNTS_KEY, JSON.stringify(counts));
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${rest}`;
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function initials(title = '♪') {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '♪';
  return words.slice(0, 2).map((word) => word[0].toUpperCase()).join('');
}

function coverMarkup(track) {
  const cover = track.coverUrl || track.coverObjectUrl;
  if (cover) return `<img src="${escapeHtml(cover)}" alt="">`;
  return escapeHtml(initials(track.title));
}

function prepareLocalObjectUrls() {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url);
  objectUrls = new Map();

  for (const track of localTracks) {
    if (track.audioBlob) {
      const url = URL.createObjectURL(track.audioBlob);
      objectUrls.set(`${track.id}:audio`, url);
      track.audioObjectUrl = url;
    }
    if (track.coverBlob) {
      const url = URL.createObjectURL(track.coverBlob);
      objectUrls.set(`${track.id}:cover`, url);
      track.coverObjectUrl = url;
    }
  }
}

function renderTracks() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const counts = playCounts();
  visibleTracks = allTracks().filter((track) => {
    const haystack = `${track.title} ${track.genre || ''} ${track.description || ''}`.toLowerCase();
    return !query || haystack.includes(query);
  });

  elements.emptyState.classList.toggle('hidden', visibleTracks.length > 0);
  elements.trackList.innerHTML = visibleTracks.map((track) => {
    const isActive = track.id === currentTrackId;
    const isPlaying = isActive && !elements.audio.paused;
    const sourceBadge = track.source === 'local'
      ? '<span class="badge local">En este navegador</span>'
      : '<span class="badge">Publicado</span>';
    const genre = track.genre ? `<span>${escapeHtml(track.genre)}</span>` : '';
    const plays = counts[track.id] ? `<span>${counts[track.id]} reproducción${counts[track.id] === 1 ? '' : 'es'} acá</span>` : '';
    const meta = [genre, plays].filter(Boolean).join('<span aria-hidden="true"> · </span>');
    const deleteButton = track.source === 'local'
      ? `<button class="icon-button" type="button" data-action="delete" data-id="${escapeHtml(track.id)}" aria-label="Borrar ${escapeHtml(track.title)}">⌫</button>`
      : '';

    return `
      <article class="track-card ${isActive ? 'active' : ''}" data-track-card="${escapeHtml(track.id)}">
        <div class="track-cover">${coverMarkup(track)}</div>
        <div class="track-main">
          <div class="track-title-row">
            <h3 class="track-title">${escapeHtml(track.title)}</h3>
            ${sourceBadge}
          </div>
          ${meta ? `<p class="track-meta">${meta}</p>` : ''}
          ${track.description ? `<p class="track-description">${escapeHtml(track.description)}</p>` : ''}
        </div>
        <div class="track-actions">
          <button class="ghost-button small" type="button" data-action="share" data-id="${escapeHtml(track.id)}">Compartir</button>
          ${deleteButton}
          <button class="track-play" type="button" data-action="play" data-id="${escapeHtml(track.id)}" aria-label="${isPlaying ? 'Pausar' : 'Reproducir'} ${escapeHtml(track.title)}">${isPlaying ? '❚❚' : '▶'}</button>
        </div>
      </article>
    `;
  }).join('');
}

async function refreshTracks() {
  [publishedTracks, localTracks] = await Promise.all([loadPublishedTracks(), loadLocalTracks()]);
  prepareLocalObjectUrls();
  renderTracks();
}

function trackAudioUrl(track) {
  return track.audioObjectUrl || track.audioUrl;
}

function updatePlayerUi() {
  const track = getTrack(currentTrackId);
  const playing = Boolean(track && !elements.audio.paused);
  elements.playPauseButton.textContent = playing ? '❚❚' : '▶';
  elements.playPauseButton.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
  elements.vinyl.classList.toggle('playing', playing);
  renderTracks();
}

function setMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  const artwork = [];
  const cover = track.coverObjectUrl || track.coverUrl;
  if (cover) artwork.push({ src: new URL(cover, window.location.href).href, sizes: '512x512', type: 'image/png' });

  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: artist.name || 'Joel',
    album: 'Mi música',
    artwork
  });

  navigator.mediaSession.setActionHandler('play', () => elements.audio.play());
  navigator.mediaSession.setActionHandler('pause', () => elements.audio.pause());
  navigator.mediaSession.setActionHandler('previoustrack', () => playRelative(-1));
  navigator.mediaSession.setActionHandler('nexttrack', () => playRelative(1));
  navigator.mediaSession.setActionHandler('seekbackward', () => {
    elements.audio.currentTime = Math.max(0, elements.audio.currentTime - 10);
  });
  navigator.mediaSession.setActionHandler('seekforward', () => {
    elements.audio.currentTime = Math.min(elements.audio.duration || 0, elements.audio.currentTime + 10);
  });
}

async function playTrack(id, { restart = false } = {}) {
  const track = getTrack(id);
  if (!track) return;

  if (currentTrackId === id && !restart) {
    if (elements.audio.paused) await elements.audio.play();
    else elements.audio.pause();
    updatePlayerUi();
    return;
  }

  currentTrackId = id;
  countedCurrentPlay = false;
  elements.player.classList.remove('hidden');
  elements.playerTitle.textContent = track.title;
  elements.playerArtist.textContent = artist.name || 'Joel';
  elements.playerCover.innerHTML = coverMarkup(track);
  elements.audio.src = trackAudioUrl(track);
  elements.progressInput.value = '0';
  elements.currentTime.textContent = '0:00';
  elements.durationTime.textContent = '0:00';
  setMediaSession(track);

  try {
    await elements.audio.play();
  } catch (error) {
    showToast('El navegador no pudo reproducir ese archivo. Probá con MP3 o M4A.');
    console.error(error);
  }
  updatePlayerUi();
}

function playRelative(direction) {
  const tracks = visibleTracks.length ? visibleTracks : allTracks();
  if (!tracks.length) return;
  const currentIndex = tracks.findIndex((track) => track.id === currentTrackId);
  const nextIndex = currentIndex === -1
    ? 0
    : (currentIndex + direction + tracks.length) % tracks.length;
  playTrack(tracks[nextIndex].id, { restart: true });
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.add('hidden'), 4200);
}

async function shareUrl({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    showToast('Enlace copiado. Ya lo podés pegar donde quieras.');
  } catch {
    window.prompt('Copiá este enlace:', url);
  }
}

function pageUrl(trackId = null) {
  const url = new URL(window.location.href);
  url.hash = '';
  if (trackId) url.searchParams.set('track', trackId);
  else url.searchParams.delete('track');
  return url.href;
}

async function shareTrack(track) {
  if (!track) return;
  if (track.source === 'local') {
    showToast('Este tema todavía vive solo en tu navegador. Primero hay que publicarlo para compartirlo.');
    openOwnerPanel();
    return;
  }

  await shareUrl({
    title: `${track.title} — ${artist.name}`,
    text: `Escuchá “${track.title}” de ${artist.name}.`,
    url: pageUrl(track.id)
  });
}

function openOwnerPanel() {
  elements.ownerPanel.classList.remove('hidden');
  elements.toggleOwnerButton.setAttribute('aria-expanded', 'true');
  elements.ownerPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeOwnerPanel() {
  elements.ownerPanel.classList.add('hidden');
  elements.toggleOwnerButton.setAttribute('aria-expanded', 'false');
}

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'tema';
}

function extensionFor(file, fallback) {
  const match = file?.name?.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : fallback;
}

async function handleUpload(event) {
  event.preventDefault();
  const form = new FormData(elements.uploadForm);
  const title = String(form.get('title') || '').trim();
  const audioFile = form.get('audio');
  const coverFile = form.get('cover');

  if (!title || !(audioFile instanceof File) || !audioFile.size) {
    elements.uploadStatus.textContent = 'Completá el título y elegí un archivo de audio.';
    return;
  }

  const maxBytes = 80 * 1024 * 1024;
  if (audioFile.size > maxBytes) {
    elements.uploadStatus.textContent = 'El archivo supera 80 MB. Para esta prueba conviene un MP3 o M4A más liviano.';
    return;
  }

  elements.uploadStatus.textContent = 'Guardando el tema en este navegador…';
  const id = `${slugify(title)}-${Date.now().toString(36)}`;
  const track = {
    id,
    title,
    genre: String(form.get('genre') || '').trim(),
    description: String(form.get('description') || '').trim(),
    createdAt: Date.now(),
    audioBlob: audioFile,
    audioFileName: `${slugify(title)}.${extensionFor(audioFile, 'mp3')}`,
    coverBlob: coverFile instanceof File && coverFile.size ? coverFile : null,
    coverFileName: coverFile instanceof File && coverFile.size
      ? `${slugify(title)}.${extensionFor(coverFile, 'jpg')}`
      : ''
  };

  try {
    await saveLocalTrack(track);
    elements.uploadForm.reset();
    elements.uploadStatus.textContent = 'Listo. El tema quedó guardado y ya se puede escuchar acá.';
    await refreshTracks();
    await playTrack(id, { restart: true });
  } catch (error) {
    console.error(error);
    elements.uploadStatus.textContent = 'No se pudo guardar. Puede faltar espacio en el navegador.';
  }
}

function createDemoWavBlob() {
  const sampleRate = 44100;
  const duration = 14;
  const samples = sampleRate * duration;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const writeString = (offset, value) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples * 2, true);

  const notes = [110, 130.81, 146.83, 164.81, 196, 164.81, 146.83, 130.81];
  for (let i = 0; i < samples; i += 1) {
    const time = i / sampleRate;
    const note = notes[Math.floor(time / 1.75) % notes.length];
    const envelope = Math.min(1, time / 0.4, (duration - time) / 0.8);
    const value = (
      Math.sin(2 * Math.PI * note * time) * 0.42 +
      Math.sin(2 * Math.PI * note * 2 * time) * 0.16 +
      Math.sin(2 * Math.PI * note / 2 * time) * 0.22
    ) * envelope;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 32767, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

async function createDemoTrack() {
  const id = `tema-de-prueba-${Date.now().toString(36)}`;
  const track = {
    id,
    title: 'Tema de prueba',
    genre: 'Demo',
    description: 'Audio generado por la app para probar reproducción, pausa y segundo plano.',
    createdAt: Date.now(),
    audioBlob: createDemoWavBlob(),
    audioFileName: 'tema-de-prueba.wav',
    coverBlob: null,
    coverFileName: ''
  };
  await saveLocalTrack(track);
  await refreshTracks();
  elements.uploadStatus.textContent = 'Tema de prueba creado.';
  await playTrack(id, { restart: true });
}

function exportIndex() {
  if (!localTracks.length) {
    showToast('Todavía no hay temas locales para exportar.');
    return;
  }

  const exported = {
    artist: {
      name: artist.name,
      tagline: artist.tagline,
      instagram: artist.instagram
    },
    tracks: localTracks.map((track) => ({
      id: slugify(track.title),
      title: track.title,
      genre: track.genre || '',
      description: track.description || '',
      audioUrl: `music/${track.audioFileName}`,
      coverUrl: track.coverFileName ? `covers/${track.coverFileName}` : ''
    }))
  };

  const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tracks.json';
  link.click();
  URL.revokeObjectURL(url);
  showToast('Índice descargado. Guardalo como data/tracks.json al publicar.');
}

elements.toggleOwnerButton.addEventListener('click', () => {
  if (elements.ownerPanel.classList.contains('hidden')) openOwnerPanel();
  else closeOwnerPanel();
});
elements.closeOwnerButton.addEventListener('click', closeOwnerPanel);
elements.emptyUploadButton.addEventListener('click', openOwnerPanel);
elements.uploadForm.addEventListener('submit', handleUpload);
elements.demoTrackButton.addEventListener('click', createDemoTrack);
elements.exportButton.addEventListener('click', exportIndex);
elements.searchInput.addEventListener('input', renderTracks);

elements.artistForm.addEventListener('submit', (event) => {
  event.preventDefault();
  artist = {
    name: elements.artistNameInput.value.trim() || 'Joel',
    tagline: elements.artistTaglineInput.value.trim(),
    instagram: elements.instagramInput.value.trim()
  };
  saveArtist();
  showToast('Datos del artista guardados en este navegador.');
});

elements.playAllButton.addEventListener('click', () => {
  const tracks = allTracks();
  if (!tracks.length) {
    openOwnerPanel();
    showToast('Subí un tema o creá el de prueba para empezar.');
    return;
  }
  playTrack(tracks[0].id, { restart: true });
});

elements.sharePageButton.addEventListener('click', () => shareUrl({
  title: `Mi música — ${artist.name}`,
  text: `Escuchá la música de ${artist.name}.`,
  url: pageUrl()
}));

elements.trackList.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const track = getTrack(button.dataset.id);
  if (!track) return;

  if (button.dataset.action === 'play') await playTrack(track.id);
  if (button.dataset.action === 'share') await shareTrack(track);
  if (button.dataset.action === 'delete') {
    const confirmed = window.confirm(`¿Borrar “${track.title}” de este navegador?`);
    if (!confirmed) return;
    if (currentTrackId === track.id) {
      elements.audio.pause();
      elements.audio.removeAttribute('src');
      currentTrackId = null;
      elements.player.classList.add('hidden');
    }
    await deleteLocalTrack(track.id);
    await refreshTracks();
    showToast('Tema borrado de este navegador.');
  }
});

elements.playPauseButton.addEventListener('click', () => {
  if (currentTrackId) playTrack(currentTrackId);
});
elements.previousButton.addEventListener('click', () => playRelative(-1));
elements.nextButton.addEventListener('click', () => playRelative(1));
elements.shareTrackButton.addEventListener('click', () => shareTrack(getTrack(currentTrackId)));

elements.audio.addEventListener('play', () => {
  if (currentTrackId && !countedCurrentPlay) {
    incrementPlayCount(currentTrackId);
    countedCurrentPlay = true;
  }
  updatePlayerUi();
});
elements.audio.addEventListener('pause', updatePlayerUi);
elements.audio.addEventListener('ended', () => playRelative(1));
elements.audio.addEventListener('loadedmetadata', () => {
  elements.durationTime.textContent = formatTime(elements.audio.duration);
});
elements.audio.addEventListener('timeupdate', () => {
  const duration = elements.audio.duration || 0;
  elements.currentTime.textContent = formatTime(elements.audio.currentTime);
  elements.durationTime.textContent = formatTime(duration);
  if (duration > 0 && document.activeElement !== elements.progressInput) {
    elements.progressInput.value = String(Math.round((elements.audio.currentTime / duration) * 1000));
  }
});

elements.progressInput.addEventListener('input', () => {
  const duration = elements.audio.duration || 0;
  if (!duration) return;
  elements.audio.currentTime = (Number(elements.progressInput.value) / 1000) * duration;
});

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
  if (event.code === 'Space' && !typing && currentTrackId) {
    event.preventDefault();
    playTrack(currentTrackId);
  }
});

async function init() {
  renderArtist();
  await refreshTracks();

  const requestedTrack = new URLSearchParams(window.location.search).get('track');
  if (requestedTrack && getTrack(requestedTrack)) {
    const track = getTrack(requestedTrack);
    currentTrackId = track.id;
    elements.player.classList.remove('hidden');
    elements.playerTitle.textContent = track.title;
    elements.playerCover.innerHTML = coverMarkup(track);
    elements.audio.src = trackAudioUrl(track);
    setMediaSession(track);
    renderTracks();
    document.querySelector(`[data-track-card="${CSS.escape(track.id)}"]`)?.scrollIntoView({ block: 'center' });
  }

  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('sw.js');
    } catch (error) {
      console.warn('No se pudo registrar el service worker.', error);
    }
  }
}

init();
