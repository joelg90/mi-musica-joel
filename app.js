const elements = {
  releaseGrid: document.querySelector('#releaseGrid'),
  edition: document.querySelector('#edition'),
  cover: document.querySelector('#cover'),
  coverImage: document.querySelector('#coverImage'),
  coverGenerated: document.querySelector('#coverGenerated'),
  coverType: document.querySelector('#coverType'),
  coverTitle: document.querySelector('#coverTitle'),
  coverArtCredit: document.querySelector('#coverArtCredit'),
  coverArtButton: document.querySelector('#coverArtButton'),
  coverArtDialog: document.querySelector('#coverArtDialog'),
  coverArtClose: document.querySelector('#coverArtClose'),
  disc: document.querySelector('#disc'),
  discType: document.querySelector('#discType'),
  discTitle: document.querySelector('#discTitle'),
  releaseType: document.querySelector('#releaseType'),
  releaseTitle: document.querySelector('#releaseTitle'),
  releaseDescription: document.querySelector('#releaseDescription'),
  releaseMeta: document.querySelector('#releaseMeta'),
  trackList: document.querySelector('#trackList'),
  playReleaseButton: document.querySelector('#playReleaseButton'),
  sharePageButton: document.querySelector('#sharePageButton'),
  shareReleaseButton: document.querySelector('#shareReleaseButton'),
  player: document.querySelector('#player'),
  playerRelease: document.querySelector('#playerRelease'),
  playerTitle: document.querySelector('#playerTitle'),
  previousButton: document.querySelector('#previousButton'),
  playPauseButton: document.querySelector('#playPauseButton'),
  stopButton: document.querySelector('#stopButton'),
  nextButton: document.querySelector('#nextButton'),
  progressInput: document.querySelector('#progressInput'),
  currentTime: document.querySelector('#currentTime'),
  durationTime: document.querySelector('#durationTime'),
  shareTrackButton: document.querySelector('#shareTrackButton'),
  audio: document.querySelector('#audio'),
  toast: document.querySelector('#toast')
};

let releases = [];
let currentReleaseId = null;
let playingReleaseId = null;
let currentTrackIndex = -1;
let playbackStopped = false;
let toastTimer = null;

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${rest}`;
}

function currentRelease() {
  return releases.find((release) => release.id === currentReleaseId) || releases[0];
}

function playingRelease() {
  return releases.find((release) => release.id === playingReleaseId) || null;
}

function currentTrack() {
  const release = playingRelease();
  return release?.tracks[currentTrackIndex] || null;
}

function totalDuration(release) {
  if (!release.tracks.every((track) => Number.isFinite(track.duration))) return '';
  const total = release.tracks.reduce((sum, track) => sum + track.duration, 0);
  return ` · ${formatTime(total)}`;
}

function renderReleaseGrid() {
  elements.releaseGrid.innerHTML = releases.map((release) => `
    <button class="release-card ${escapeHtml(release.theme)} ${release.coverUrl ? 'has-cover' : ''} ${release.id === currentReleaseId ? 'active' : ''}" type="button" data-release="${escapeHtml(release.id)}" aria-label="${escapeHtml(release.title)}, ${escapeHtml(release.type.toLowerCase())}">
      ${release.coverUrl ? `<img class="card-cover" src="${escapeHtml(release.coverUrl)}" alt="">` : ''}
      <span class="card-type">${escapeHtml(release.type)}</span>
      <h3>${escapeHtml(release.title)}</h3>
    </button>
  `).join('');
}

function renderEdition() {
  const release = currentRelease();
  if (!release) return;

  const isPlayingEdition = release.id === playingReleaseId && !elements.audio.paused;
  const isStoppedEdition = release.id === playingReleaseId && playbackStopped;
  elements.cover.className = `cover ${release.theme}${release.coverUrl ? ' has-image' : ''}${isPlayingEdition ? ' playing' : ''}${isStoppedEdition ? ' reset' : ''}`;
  elements.coverImage.classList.toggle('hidden', !release.coverUrl);
  elements.coverGenerated.classList.toggle('hidden', Boolean(release.coverUrl));
  const showCoverArt = release.id === 'sombras-de-la-destruccion';
  elements.coverArtCredit.classList.toggle('hidden', !showCoverArt);
  elements.coverArtButton.classList.toggle('hidden', !showCoverArt);
  if (release.coverUrl) {
    elements.coverImage.src = release.coverUrl;
    elements.coverImage.alt = `Portada de ${release.title}`;
  } else {
    elements.coverImage.removeAttribute('src');
    elements.coverImage.alt = '';
  }
  elements.coverType.textContent = `(${release.type.toLowerCase()})`;
  elements.coverTitle.textContent = release.title;
  elements.discType.textContent = release.type;
  elements.discTitle.textContent = release.title;
  elements.releaseType.textContent = release.type;
  elements.releaseTitle.textContent = release.title;
  elements.releaseDescription.textContent = release.description;
  elements.releaseMeta.textContent = `${release.tracks.length} temas${totalDuration(release)}`;
  document.title = `${release.title} — Edición digital`;

  elements.trackList.innerHTML = release.tracks.map((track, index) => {
    const active = release.id === playingReleaseId && index === currentTrackIndex;
    const playing = active && !elements.audio.paused;
    return `
      <li class="track-row ${active ? 'active' : ''}">
        <span class="track-number">${String(track.number).padStart(2, '0')}</span>
        <span class="track-title">${escapeHtml(track.title)}</span>
        <span class="track-duration">${formatTime(track.duration)}</span>
        <button class="track-play" type="button" data-track-index="${index}" aria-label="${playing ? 'Pausar' : 'Reproducir'} ${escapeHtml(track.title)}">${playing ? '❚❚' : '▶'}</button>
      </li>
    `;
  }).join('');

  renderReleaseGrid();
}

function selectRelease(id, { scroll = false } = {}) {
  if (!releases.some((release) => release.id === id)) return;
  currentReleaseId = id;
  renderEdition();
  const url = new URL(window.location.href);
  url.searchParams.set('disco', id);
  url.searchParams.delete('tema');
  history.replaceState(null, '', url);
  if (scroll) elements.edition.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.add('hidden'), 4200);
}

function setMediaSession(release, track) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    album: release.title,
    artwork: [{ src: new URL(release.coverUrl || 'icon.svg', window.location.href).href, sizes: release.coverUrl ? '2112x1168' : '512x512', type: release.coverUrl ? 'image/webp' : 'image/svg+xml' }]
  });
  navigator.mediaSession.setActionHandler('play', () => elements.audio.play());
  navigator.mediaSession.setActionHandler('pause', () => elements.audio.pause());
  navigator.mediaSession.setActionHandler('stop', () => stopPlayback());
  navigator.mediaSession.setActionHandler('previoustrack', () => playRelative(-1));
  navigator.mediaSession.setActionHandler('nexttrack', () => playRelative(1));
  navigator.mediaSession.setActionHandler('seekbackward', () => {
    elements.audio.currentTime = Math.max(0, elements.audio.currentTime - 10);
  });
  navigator.mediaSession.setActionHandler('seekforward', () => {
    elements.audio.currentTime = Math.min(elements.audio.duration || 0, elements.audio.currentTime + 10);
  });
}

async function playTrack(index, { restart = false, releaseId = currentReleaseId } = {}) {
  const release = releases.find((item) => item.id === releaseId) || currentRelease();
  const track = release?.tracks[index];
  if (!release || !track) return;

  if (release.id === playingReleaseId && index === currentTrackIndex && elements.audio.src && !restart) {
    if (elements.audio.paused) await elements.audio.play();
    else elements.audio.pause();
    updatePlayerUi();
    return;
  }

  playbackStopped = false;
  playingReleaseId = release.id;
  currentTrackIndex = index;
  elements.player.classList.remove('hidden');
  elements.playerRelease.textContent = release.title;
  elements.playerTitle.textContent = `${String(track.number).padStart(2, '0')} · ${track.title}`;
  elements.audio.src = track.audioUrl;
  elements.progressInput.value = '0';
  elements.currentTime.textContent = '0:00';
  elements.durationTime.textContent = formatTime(track.duration);
  setMediaSession(release, track);

  const url = new URL(window.location.href);
  url.searchParams.set('disco', release.id);
  url.searchParams.set('tema', String(track.number));
  history.replaceState(null, '', url);

  try {
    await elements.audio.play();
  } catch (error) {
    console.error(error);
    showToast('No se pudo reproducir este tema. Probá de nuevo en unos segundos.');
  }
  updatePlayerUi();
}

function playRelative(direction) {
  const release = playingRelease() || currentRelease();
  if (!release?.tracks.length) return;
  const next = currentTrackIndex === -1 || release.id !== playingReleaseId
    ? 0
    : (currentTrackIndex + direction + release.tracks.length) % release.tracks.length;
  playTrack(next, { restart: true, releaseId: release.id });
}

function updatePlayerUi() {
  const playing = Boolean(currentTrack() && !elements.audio.paused);
  elements.playPauseButton.textContent = playing ? '❚❚' : '▶';
  elements.playPauseButton.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
  elements.playPauseButton.dataset.label = playing ? 'PAUSE' : 'PLAY';
  elements.stopButton.disabled = !currentTrack();
  renderEdition();
}

function stopPlayback() {
  if (!currentTrack()) return;
  playbackStopped = true;
  elements.audio.pause();
  elements.audio.currentTime = 0;
  elements.progressInput.value = '0';
  elements.currentTime.textContent = '0:00';
  updatePlayerUi();
}

function shareUrl({ releaseId = null, trackNumber = null } = {}) {
  const url = new URL(window.location.href);
  url.hash = '';
  if (releaseId) url.searchParams.set('disco', releaseId);
  else url.searchParams.delete('disco');
  if (trackNumber) url.searchParams.set('tema', String(trackNumber));
  else url.searchParams.delete('tema');
  return url.href;
}

async function share({ title, text, url }) {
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
    showToast('Enlace copiado. Ya lo podés compartir.');
  } catch {
    window.prompt('Copiá este enlace:', url);
  }
}

elements.releaseGrid.addEventListener('click', (event) => {
  const card = event.target.closest('[data-release]');
  if (card) selectRelease(card.dataset.release, { scroll: true });
});

elements.trackList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-track-index]');
  if (button) playTrack(Number(button.dataset.trackIndex));
});

elements.coverArtButton.addEventListener('click', () => {
  if (typeof elements.coverArtDialog.showModal === 'function') elements.coverArtDialog.showModal();
  else elements.coverArtDialog.setAttribute('open', '');
});
elements.coverArtClose.addEventListener('click', () => elements.coverArtDialog.close());
elements.coverArtDialog.addEventListener('click', (event) => {
  if (event.target === elements.coverArtDialog) elements.coverArtDialog.close();
});

elements.playReleaseButton.addEventListener('click', () => playTrack(0, { restart: true }));
elements.playPauseButton.addEventListener('click', () => {
  if (playingReleaseId && currentTrackIndex >= 0) {
    playTrack(currentTrackIndex, { releaseId: playingReleaseId });
  } else {
    playTrack(0, { restart: true });
  }
});
elements.stopButton.addEventListener('click', stopPlayback);
elements.previousButton.addEventListener('click', () => playRelative(-1));
elements.nextButton.addEventListener('click', () => playRelative(1));

elements.sharePageButton.addEventListener('click', () => share({
  title: 'Sombras de la destrucción — Discos',
  text: 'Escuchá Sombras de la destrucción y Núcleo.',
  url: shareUrl()
}));

elements.shareReleaseButton.addEventListener('click', () => {
  const release = currentRelease();
  share({
    title: release.title,
    text: `Escuchá ${release.title}.`,
    url: shareUrl({ releaseId: release.id })
  });
});

elements.shareTrackButton.addEventListener('click', () => {
  const release = playingRelease();
  const track = currentTrack();
  if (!release || !track) return;
  share({
    title: `${track.title} — ${release.title}`,
    text: `Escuchá “${track.title}” de ${release.title}.`,
    url: shareUrl({ releaseId: release.id, trackNumber: track.number })
  });
});

elements.audio.addEventListener('play', () => {
  playbackStopped = false;
  updatePlayerUi();
});
elements.audio.addEventListener('pause', updatePlayerUi);
elements.audio.addEventListener('ended', () => {
  const release = playingRelease();
  if (release && currentTrackIndex < release.tracks.length - 1) {
    playTrack(currentTrackIndex + 1, { restart: true, releaseId: release.id });
  } else {
    updatePlayerUi();
  }
});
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
  if (duration) elements.audio.currentTime = (Number(elements.progressInput.value) / 1000) * duration;
});

async function init() {
  try {
    const response = await fetch('data/releases.json?v=4', { cache: 'no-cache' });
    const data = await response.json();
    releases = data.releases || [];
  } catch (error) {
    console.error(error);
    showToast('No se pudo cargar la lista de discos.');
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const requestedRelease = params.get('disco');
  currentReleaseId = releases.some((release) => release.id === requestedRelease)
    ? requestedRelease
    : releases[0]?.id;
  renderEdition();

  const requestedTrack = Number(params.get('tema'));
  const release = currentRelease();
  const trackIndex = release?.tracks.findIndex((track) => track.number === requestedTrack);
  if (trackIndex >= 0) {
    playingReleaseId = release.id;
    currentTrackIndex = trackIndex;
    const track = release.tracks[trackIndex];
    elements.player.classList.remove('hidden');
    elements.playerRelease.textContent = release.title;
    elements.playerTitle.textContent = `${String(track.number).padStart(2, '0')} · ${track.title}`;
    elements.audio.src = track.audioUrl;
    elements.durationTime.textContent = formatTime(track.duration);
    setMediaSession(release, track);
    renderEdition();
  }

  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    } catch (error) {
      console.warn('No se pudo registrar el service worker.', error);
    }
  }
}

init();
