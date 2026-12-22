const STORAGE_STAFF_KEY = 'mazinha_staff_mode';
const MUSIC_STORAGE_KEY = 'mazinha_music_state';
const MUSIC_RESUME_WINDOW_MS = 30 * 60 * 1000;
const PAGE_SIZE = 12;

const MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const state = {
  profile: null,
  events: [],
  updatedAt: null,
  query: '',
  activeTag: 'Todos',
  visibleCount: PAGE_SIZE,
  staffMode: false,
};

const els = {
  staffBanner: document.getElementById('staff-banner'),
  copyHubBtn: document.getElementById('copy-hub-btn'),
  exitStaffBtn: document.getElementById('exit-staff-btn'),
  toggleStaffBtn: document.getElementById('toggle-staff-btn'),
  profileAvatar: document.getElementById('profile-avatar'),
  profileName: document.getElementById('profile-name'),
  linkWhatsapp: document.getElementById('link-whatsapp'),
  navWhatsapp: document.getElementById('nav-whatsapp'),
  footerWhatsapp: document.getElementById('footer-whatsapp'),
  floatWhatsapp: document.getElementById('float-whatsapp'),
  linkInstagram: document.getElementById('link-instagram'),
  linkBanlek: document.getElementById('link-banlek'),
  linkFacebook: document.getElementById('link-facebook'),
  navBar: document.getElementById('nav-bar'),
  navTrabalhos: document.getElementById('nav-trabalhos'),
  navEventos: document.getElementById('nav-eventos'),
  btnMobileNav: document.getElementById('btn-mobile-nav'),
  mobileNavIcon: document.getElementById('mobile-nav-icon'),
  btnScrollTop: document.getElementById('btn-scroll-top'),
  footerYear: document.getElementById('footer-year'),
  bgMusic: document.getElementById('background-music'),
  btnMusicToggle: document.getElementById('btn-music-toggle'),
  volumeSlider: document.getElementById('volume-slider'),
  iconMusicOff: document.getElementById('icon-music-off'),
  iconMusicOn: document.getElementById('icon-music-on'),
  searchInput: document.getElementById('search-input'),
  clearSearch: document.getElementById('clear-search'),
  filterChips: document.getElementById('filter-chips'),
  resultsCount: document.getElementById('results-count'),
  syncStatus: document.getElementById('sync-status'),
  featuredSection: document.getElementById('featured-section'),
  featuredSlot: document.getElementById('featured-slot'),
  eventsHeading: document.getElementById('events-heading'),
  eventsHeadingTitle: document.getElementById('events-heading-title'),
  eventsGrid: document.getElementById('events-grid'),
  loadMoreWrap: document.getElementById('load-more-wrap'),
  loadMoreBtn: document.getElementById('load-more-btn'),
  emptyState: document.getElementById('empty-state'),
  emptyStateText: document.getElementById('empty-state-text'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  emptyWaBtn: document.getElementById('empty-wa-btn'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2600);
}

function normalize(text = '') {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatDatePt(dateIso) {
  if (!dateIso) return 'Data não informada';
  const match = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateIso;
  const [, year, monthStr, dayStr] = match;
  const monthIdx = Number(monthStr) - 1;
  const day = Number(dayStr);
  const monthName = MONTHS_PT[monthIdx] || monthStr;
  return `${day} de ${monthName} de ${year}`;
}

function formatShortDate(dateIso) {
  if (!dateIso) return '';
  const match = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateIso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function isRecent(dateIso, days = 14) {
  if (!dateIso) return false;
  const eventTime = new Date(`${dateIso}T12:00:00`).getTime();
  if (Number.isNaN(eventTime)) return false;
  const diffDays = (Date.now() - eventTime) / (1000 * 60 * 60 * 24);
  return diffDays >= -2 && diffDays <= days;
}

function formatSyncTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `Atualizado em ${date.toLocaleDateString('pt-BR')} às ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function buildClientMessage(ev) {
  const selfiePart = ev.facial
    ? 'Você pode encontrar as suas rapidinho usando uma selfie (reconhecimento facial) aqui:'
    : 'Você pode ver e garantir as suas fotos aqui:';
  return `Olá! 😊 As fotos de *${ev.title}* já estão disponíveis na Mazinha Fotografias!\n\n${selfiePart}\n${ev.url}`;
}

function buildStoryCaption(ev) {
  return `📸 Fotos disponíveis!\n*${ev.title}* já está no ar na Mazinha Fotografias!\nEncontre suas fotos rapidinho por selfie 👇\n${ev.url}`;
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    showToast(successMsg);
  } catch {
    showToast('Não foi possível copiar automaticamente.');
  }
}

async function shareEvent(ev) {
  const text = `Veja as fotos de ${ev.title} — Mazinha Fotografias`;
  if (navigator.share) {
    try {
      await navigator.share({
        title: ev.title,
        text,
        url: ev.url,
      });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  await copyText(ev.url, 'Link do evento copiado!');
}

function setStaffMode(enabled, persist = true) {
  state.staffMode = Boolean(enabled);
  els.staffBanner.hidden = !state.staffMode;
  els.toggleStaffBtn.textContent = state.staffMode
    ? 'Desativar Modo Atendimento'
    : 'Modo Atendimento (Equipe)';

  if (persist) {
    try {
      if (state.staffMode) {
        localStorage.setItem(STORAGE_STAFF_KEY, '1');
      } else {
        localStorage.removeItem(STORAGE_STAFF_KEY);
        const url = new URL(window.location.href);
        if (url.searchParams.has('equipe') || url.searchParams.has('atendimento')) {
          url.searchParams.delete('equipe');
          url.searchParams.delete('atendimento');
          window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
        }
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }
  render();
}

function detectInitialStaffMode() {
  const params = new URLSearchParams(window.location.search);
  const queryParam = params.get('equipe') || params.get('atendimento');
  if (queryParam === '1' || queryParam === 'true') {
    return true;
  }
  if (queryParam === '0' || queryParam === 'false') {
    return false;
  }
  try {
    return localStorage.getItem(STORAGE_STAFF_KEY) === '1';
  } catch {
    return false;
  }
}

function applyProfile(profile) {
  if (!profile) return;
  if (profile.name && els.profileName) els.profileName.textContent = profile.name;
  if (profile.avatarUrl && els.profileAvatar) els.profileAvatar.src = profile.avatarUrl;
  if (profile.whatsappUrl) {
    if (els.linkWhatsapp) els.linkWhatsapp.href = profile.whatsappUrl;
    if (els.navWhatsapp) els.navWhatsapp.href = profile.whatsappUrl;
    if (els.footerWhatsapp) els.footerWhatsapp.href = profile.whatsappUrl;
    if (els.floatWhatsapp) els.floatWhatsapp.href = profile.whatsappUrl;
    if (els.emptyWaBtn) els.emptyWaBtn.href = profile.whatsappUrl;
  }
  if (profile.instagramUrl && els.linkInstagram) els.linkInstagram.href = profile.instagramUrl;
  if (profile.banlekUrl && els.linkBanlek) els.linkBanlek.href = profile.banlekUrl;
  if (profile.facebookUrl && els.linkFacebook) els.linkFacebook.href = profile.facebookUrl;
}

function getSearchableString(ev) {
  const parts = [
    ev.title,
    ev.tag,
    ev.category,
    ev.location,
    ev.dateIso,
    formatShortDate(ev.dateIso),
    formatDatePt(ev.dateIso),
  ];
  return normalize(parts.join(' '));
}

function getFilteredEvents() {
  const q = normalize(state.query);
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];

  return state.events.filter((ev) => {
    if (state.activeTag !== 'Todos' && ev.tag !== state.activeTag) {
      return false;
    }
    if (terms.length === 0) return true;
    const hay = ev._search;
    return terms.every((term) => hay.includes(term));
  });
}

function renderFilterChips() {
  const counts = new Map();
  for (const ev of state.events) {
    counts.set(ev.tag, (counts.get(ev.tag) || 0) + 1);
  }

  const orderedTags = ['Todos', 'Corridas & Esportes', 'Formaturas & ABC', 'Religiosos', 'Eventos Sociais'];
  const presentTags = orderedTags.filter((tag) => tag === 'Todos' || counts.has(tag));

  els.filterChips.innerHTML = '';
  for (const tag of presentTags) {
    const count = tag === 'Todos' ? state.events.length : counts.get(tag) || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${state.activeTag === tag ? ' is-active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(state.activeTag === tag));
    btn.innerHTML = `<span>${escapeHtml(tag)}</span><span class="chip__count">${count}</span>`;
    btn.addEventListener('click', () => {
      state.activeTag = tag;
      state.visibleCount = PAGE_SIZE;
      render();
    });
    els.filterChips.appendChild(btn);
  }
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createEventCard(ev, { featured = false } = {}) {
  const article = document.createElement('article');
  article.className = `event-card${featured ? ' event-card--featured' : ''}`;

  const recentBadge =
    featured || isRecent(ev.dateIso)
      ? `<span class="badge badge--new">${featured ? 'Mais recente' : 'Novo'}</span>`
      : `<span class="badge badge--tag">${escapeHtml(ev.tag)}</span>`;

  const selfieBadge = ev.facial
    ? '<span class="badge badge--selfie">Busca por selfie</span>'
    : '';

  const locationHtml = ev.location
    ? `<span class="event-card__meta-sep">•</span><span>${escapeHtml(ev.location)}</span>`
    : '';

  const coverSrc = featured ? ev.coverFull || ev.cover : ev.cover || ev.coverFull;

  article.innerHTML = `
    <a class="event-card__media" href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir álbum ${escapeHtml(ev.title)}">
      <img src="${escapeHtml(coverSrc)}" alt="Capa do evento ${escapeHtml(ev.title)}" loading="${featured ? 'eager' : 'lazy'}" />
      <div class="event-card__badges">
        ${recentBadge}
        ${selfieBadge}
      </div>
    </a>
    <div class="event-card__body">
      <div class="event-card__meta">
        <span>${escapeHtml(formatDatePt(ev.dateIso))}</span>
        ${locationHtml}
      </div>
      <h3 class="event-card__title">${escapeHtml(ev.title)}</h3>
      <div class="event-card__actions">
        <a class="btn-primary" href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer">
          <span>Ver minhas fotos</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>
        </a>
        <button type="button" class="btn-icon" data-action="share" title="Compartilhar link do evento" aria-label="Compartilhar link de ${escapeHtml(ev.title)}">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
        </button>
      </div>
    </div>
  `;

  article.querySelector('[data-action="share"]').addEventListener('click', () => shareEvent(ev));

  if (state.staffMode) {
    const body = article.querySelector('.event-card__body');
    const staffTools = document.createElement('div');
    staffTools.className = 'staff-tools';

    const msg = buildClientMessage(ev);
    const waShareUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`;

    staffTools.innerHTML = `
      <button type="button" class="staff-btn staff-btn--primary" data-staff="copy-msg">📋 Copiar msg + link</button>
      <a class="staff-btn staff-btn--wa" href="${waShareUrl}" target="_blank" rel="noopener noreferrer">💬 Enviar WhatsApp</a>
      <button type="button" class="staff-btn" data-staff="copy-link">🔗 Só o link</button>
      <button type="button" class="staff-btn" data-staff="copy-story">✨ Texto Story/Status</button>
    `;

    staffTools.querySelector('[data-staff="copy-msg"]').addEventListener('click', () => {
      copyText(msg, 'Mensagem pronta + link copiados!');
    });
    staffTools.querySelector('[data-staff="copy-link"]').addEventListener('click', () => {
      copyText(ev.url, 'Link direto do álbum copiado!');
    });
    staffTools.querySelector('[data-staff="copy-story"]').addEventListener('click', () => {
      copyText(buildStoryCaption(ev), 'Texto para Story/Status copiado!');
    });

    body.appendChild(staffTools);
  }

  return article;
}

function render() {
  renderFilterChips();

  const filtered = getFilteredEvents();
  const isDefaultView = !state.query.trim() && state.activeTag === 'Todos';

  els.clearSearch.hidden = !state.query.trim();

  if (filtered.length === 0) {
    els.featuredSection.hidden = true;
    els.eventsHeading.hidden = true;
    els.eventsGrid.innerHTML = '';
    els.loadMoreWrap.hidden = true;
    els.emptyState.hidden = false;

    const queryText = state.query.trim();
    els.resultsCount.textContent = 'Nenhum evento encontrado';
    if (queryText) {
      els.emptyStateText.textContent = `Não encontramos nenhum álbum para "${queryText}". Tente outra palavra ou peça o link direto para a Mazinha no WhatsApp.`;
      const waNumber = state.profile?.whatsappNumber || '5588999563800';
      els.emptyWaBtn.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(
        `Olá! Procurei as fotos de "${queryText}" na página da Mazinha Fotografias e não encontrei. Pode me ajudar?`
      )}`;
    } else {
      els.emptyStateText.textContent =
        'Nenhum evento encontrado nesta categoria no momento.';
      els.emptyWaBtn.href = state.profile?.whatsappUrl || 'https://wa.me/5588999563800';
    }
    return;
  }

  els.emptyState.hidden = true;
  els.resultsCount.textContent =
    filtered.length === 1
      ? '1 evento encontrado'
      : `${filtered.length} eventos encontrados`;

  let listEvents = filtered;

  if (isDefaultView && filtered.length > 0) {
    const [latest, ...rest] = filtered;
    els.featuredSection.hidden = false;
    els.featuredSlot.innerHTML = '';
    els.featuredSlot.appendChild(createEventCard(latest, { featured: true }));
    listEvents = rest;
    els.eventsHeading.hidden = rest.length === 0;
    els.eventsHeadingTitle.textContent = 'Outros eventos recentes';
  } else {
    els.featuredSection.hidden = true;
    els.eventsHeading.hidden = false;
    els.eventsHeadingTitle.textContent = state.query.trim()
      ? `Resultados para "${state.query.trim()}"`
      : state.activeTag;
  }

  const limit = state.query.trim() ? listEvents.length : state.visibleCount;
  const visibleSlice = listEvents.slice(0, limit);

  els.eventsGrid.innerHTML = '';
  const fragment = document.createDocumentFragment();
  for (const ev of visibleSlice) {
    fragment.appendChild(createEventCard(ev));
  }
  els.eventsGrid.appendChild(fragment);

  const remaining = listEvents.length - visibleSlice.length;
  if (remaining > 0) {
    els.loadMoreWrap.hidden = false;
    els.loadMoreBtn.textContent = `Mostrar mais eventos (faltam ${remaining})`;
  } else {
    els.loadMoreWrap.hidden = true;
  }
}

function initSiteChrome() {
  if (els.footerYear) {
    els.footerYear.textContent = String(new Date().getFullYear());
  }

  if (els.btnMobileNav && els.navBar) {
    const closeNav = () => {
      els.navBar.classList.remove('nav-mobile');
      els.btnMobileNav.setAttribute('aria-expanded', 'false');
      els.btnMobileNav.setAttribute('aria-label', 'Abrir menu');
      if (els.mobileNavIcon) els.mobileNavIcon.textContent = '☰';
    };

    els.btnMobileNav.addEventListener('click', () => {
      const open = els.navBar.classList.toggle('nav-mobile');
      els.btnMobileNav.setAttribute('aria-expanded', String(open));
      els.btnMobileNav.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      if (els.mobileNavIcon) els.mobileNavIcon.textContent = open ? '✕' : '☰';
    });

    els.navBar.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeNav);
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeNav();
    });
  }

  if (els.btnScrollTop) {
    const updateScrollBtn = () => {
      els.btnScrollTop.hidden = window.scrollY <= 200;
    };
    window.addEventListener('scroll', updateScrollBtn, { passive: true });
    els.btnScrollTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    updateScrollBtn();
  }

  const handleSamePageLinks = (event) => {
    event.preventDefault();
    if (state.staffMode) {
      setStaffMode(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (els.navEventos) {
    els.navEventos.addEventListener('click', handleSamePageLinks);
  }
  if (els.navTrabalhos) {
    els.navTrabalhos.addEventListener('click', handleSamePageLinks);
  }

  if (els.bgMusic && els.btnMusicToggle) {
    let lastSaveAt = 0;
    let pendingResumeHandler = null;

    const clearPendingResume = () => {
      if (!pendingResumeHandler) return;
      window.removeEventListener('pointerdown', pendingResumeHandler);
      window.removeEventListener('keydown', pendingResumeHandler);
      pendingResumeHandler = null;
    };

    const readMusicState = () => {
      try {
        const raw = localStorage.getItem(MUSIC_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    };

    const saveMusicState = (playingOverride = null) => {
      const playing = playingOverride !== null ? Boolean(playingOverride) : !els.bgMusic.paused;
      try {
        localStorage.setItem(
          MUSIC_STORAGE_KEY,
          JSON.stringify({
            playing,
            volume: Number(els.bgMusic.volume),
            currentTime: Number.isFinite(els.bgMusic.currentTime) ? els.bgMusic.currentTime : 0,
            updatedAt: Date.now(),
          })
        );
      } catch {
        // Ignora erro de storage em navegação privada
      }
    };

    const syncMusicUI = () => {
      const playing = !els.bgMusic.paused;
      if (els.volumeSlider) els.volumeSlider.hidden = !playing;
      if (els.iconMusicOff) els.iconMusicOff.classList.toggle('is-hidden', playing);
      if (els.iconMusicOn) els.iconMusicOn.classList.toggle('is-hidden', !playing);
      els.btnMusicToggle.setAttribute('aria-label', playing ? 'Pausar música' : 'Tocar música');
    };

    els.bgMusic.addEventListener('play', syncMusicUI);
    els.bgMusic.addEventListener('pause', syncMusicUI);
    els.bgMusic.addEventListener('timeupdate', () => {
      const now = Date.now();
      if (now - lastSaveAt >= 1000) {
        lastSaveAt = now;
        saveMusicState(true);
      }
    });

    window.addEventListener('pagehide', () => saveMusicState());
    window.addEventListener('beforeunload', () => saveMusicState());

    els.btnMusicToggle.addEventListener('click', () => {
      clearPendingResume();
      if (!els.bgMusic.paused) {
        els.bgMusic.pause();
        syncMusicUI();
        saveMusicState(false);
      } else {
        if (els.volumeSlider) {
          els.bgMusic.volume = Number(els.volumeSlider.value);
        }
        els.bgMusic.play().then(() => {
          syncMusicUI();
          saveMusicState(true);
        }).catch(() => {
          syncMusicUI();
          showToast('Não foi possível reproduzir a música.');
        });
      }
    });

    if (els.volumeSlider) {
      els.volumeSlider.addEventListener('input', () => {
        els.bgMusic.volume = Number(els.volumeSlider.value);
        saveMusicState();
      });
    }

    // Restaura volume e continua tocando do mesmo ponto ao navegar entre o site principal e /links
    const saved = readMusicState();
    const initialVolume =
      saved && typeof saved.volume === 'number' && !Number.isNaN(saved.volume)
        ? Math.min(1, Math.max(0, saved.volume))
        : 0.1;

    els.bgMusic.volume = initialVolume;
    if (els.volumeSlider) {
      els.volumeSlider.value = String(initialVolume);
    }

    const shouldResume =
      saved &&
      saved.playing === true &&
      typeof saved.updatedAt === 'number' &&
      Date.now() - saved.updatedAt < MUSIC_RESUME_WINDOW_MS;

    if (shouldResume) {
      const targetTime = typeof saved.currentTime === 'number' && saved.currentTime > 0 ? saved.currentTime : 0;
      if (targetTime > 0 && els.bgMusic.readyState < 1) {
        els.bgMusic.addEventListener(
          'loadedmetadata',
          () => {
            try {
              els.bgMusic.currentTime = Math.min(targetTime, Math.max(0, (els.bgMusic.duration || targetTime) - 0.5));
            } catch {
              // Ignora se ainda não disponível
            }
          },
          { once: true }
        );
      } else if (targetTime > 0) {
        try {
          els.bgMusic.currentTime = targetTime;
        } catch {
          // Ignora
        }
      }

      els.bgMusic.play().then(() => {
        syncMusicUI();
        saveMusicState(true);
      }).catch(() => {
        syncMusicUI();
        pendingResumeHandler = (event) => {
          if (event.target && event.target.closest && event.target.closest('#btn-music-toggle')) {
            clearPendingResume();
            return;
          }
          clearPendingResume();
          if (targetTime > 0 && els.bgMusic.currentTime < 1) {
            try {
              els.bgMusic.currentTime = targetTime;
            } catch {
              // Ignora
            }
          }
          els.bgMusic.play().then(() => {
            syncMusicUI();
            saveMusicState(true);
          }).catch(() => {});
        };
        window.addEventListener('pointerdown', pendingResumeHandler, { once: true });
        window.addEventListener('keydown', pendingResumeHandler, { once: true });
      });
    }

    syncMusicUI();
  }
}

async function init() {
  initSiteChrome();
  state.staffMode = detectInitialStaffMode();
  els.staffBanner.hidden = !state.staffMode;
  els.toggleStaffBtn.textContent = state.staffMode
    ? 'Desativar Modo Atendimento'
    : 'Modo Atendimento (Equipe)';

  els.searchInput.addEventListener('input', (e) => {
    state.query = e.target.value;
    state.visibleCount = PAGE_SIZE;
    render();
  });

  els.clearSearch.addEventListener('click', () => {
    state.query = '';
    els.searchInput.value = '';
    els.searchInput.focus();
    render();
  });

  els.resetFiltersBtn.addEventListener('click', () => {
    state.query = '';
    state.activeTag = 'Todos';
    state.visibleCount = PAGE_SIZE;
    els.searchInput.value = '';
    render();
  });

  els.loadMoreBtn.addEventListener('click', () => {
    state.visibleCount += PAGE_SIZE;
    render();
  });

  els.toggleStaffBtn.addEventListener('click', () => {
    setStaffMode(!state.staffMode);
    if (state.staffMode) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('Modo Atendimento ativado!');
    } else {
      showToast('Modo Atendimento desativado.');
    }
  });

  els.exitStaffBtn.addEventListener('click', () => {
    setStaffMode(false);
    showToast('Modo Atendimento desativado.');
  });

  els.copyHubBtn.addEventListener('click', () => {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    const msg = `Olá! 😊 Você pode encontrar as fotos de todos os eventos da Mazinha Fotografias buscando pelo nome do evento aqui:\n${cleanUrl}`;
    copyText(msg, 'Mensagem com link da página copiada!');
  });

  try {
    const cacheBust = Math.floor(Date.now() / 60000);
    const res = await fetch(`./data/events.json?t=${cacheBust}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    state.profile = data.profile || null;
    state.updatedAt = data.updatedAt || null;
    state.events = (data.events || []).map((ev) => ({
      ...ev,
      _search: getSearchableString(ev),
    }));

    applyProfile(state.profile);
    els.syncStatus.textContent = formatSyncTime(state.updatedAt);
    render();
  } catch (err) {
    console.error('Erro ao carregar eventos:', err);
    els.eventsGrid.innerHTML = '';
    els.resultsCount.textContent = 'Não foi possível carregar os eventos';
    els.emptyState.hidden = false;
    els.emptyStateText.textContent =
      'Ocorreu um problema temporário ao carregar a lista. Você pode abrir o Banlek diretamente ou chamar no WhatsApp.';
  }
}

init();
