(() => {
  const TODO_STORAGE_KEY = 'gynara_todos_v1';
  const WISH_STORAGE_KEY = 'gynara_wishlist_v1';

  // State
  let todos = loadJSON(TODO_STORAGE_KEY, []);
  let wishes = loadJSON(WISH_STORAGE_KEY, []);
  let todoFilter = 'all';
  let wishFilter = 'all';
  let editingTodoId = null;
  let editingWishId = null;

  // Elements
  const currentDateText = document.getElementById('currentDateText');
  const greetingText = document.getElementById('greetingText');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const statTodo = document.getElementById('statTodo');
  const statWish = document.getElementById('statWish');

  // Navigation & Views
  const navItems = document.querySelectorAll('.nav-item');
  const mobileNavBtns = document.querySelectorAll('.mobile-nav-btn');
  const summaryJumpBtns = document.querySelectorAll('[data-jump]');
  const contentGrid = document.getElementById('contentGrid');
  const leftStack = document.querySelector('.left-stack');
  const todoSection = document.getElementById('todo-section');
  const wishlistSection = document.getElementById('wishlist-section');
  const spotifySection = document.getElementById('spotify-section');
  const youtubeSection = document.getElementById('youtube-section');

  // To-Do Elements
  const todoForm = document.getElementById('todoForm');
  const todoInput = document.getElementById('todoInput');
  const todoList = document.getElementById('todoList');
  const todoEmpty = document.getElementById('todoEmpty');
  const clearCompletedTodosBtn = document.getElementById('clearCompletedTodosBtn');
  const todoFilterBtns = document.querySelectorAll('[data-todo-filter]');

  // Wishlist Elements
  const wishlistForm = document.getElementById('wishlistForm');
  const wishTitleInput = document.getElementById('wishTitleInput');
  const wishNoteInput = document.getElementById('wishNoteInput');
  const wishList = document.getElementById('wishList');
  const wishEmpty = document.getElementById('wishEmpty');
  const wishFilterBtns = document.querySelectorAll('[data-wish-filter]');

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function initHeaderDate() {
    const now = new Date();
    const hour = now.getHours();
    let greet = 'Selamat malam, 👋';
    if (hour >= 5 && hour < 11) greet = 'Selamat pagi, 👋';
    else if (hour >= 11 && hour < 15) greet = 'Selamat siang, 👋';
    else if (hour >= 15 && hour < 18) greet = 'Selamat sore, 👋';
    if (greetingText) greetingText.textContent = greet;

    try {
      const formatted = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
      currentDateText.textContent = formatted;
    } catch {
      currentDateText.textContent = 'Ruang kerja pribadi Anda';
    }
  }

  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  function setActiveView(view) {
    navItems.forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
    mobileNavBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));

    const isOverview = view === 'overview';
    if (contentGrid) contentGrid.classList.toggle('focus-single', !isOverview);

    if (isOverview) {
      contentGrid?.classList.remove('hidden');
      leftStack?.classList.remove('hidden');
      todoSection?.classList.remove('hidden');
      wishlistSection?.classList.remove('hidden');
      spotifySection?.classList.remove('hidden');
      youtubeSection?.classList.remove('hidden');
    } else if (view === 'todo') {
      contentGrid?.classList.remove('hidden');
      leftStack?.classList.remove('hidden');
      todoSection?.classList.remove('hidden');
      wishlistSection?.classList.add('hidden');
      spotifySection?.classList.add('hidden');
      youtubeSection?.classList.add('hidden');
    } else if (view === 'wishlist') {
      contentGrid?.classList.remove('hidden');
      leftStack?.classList.remove('hidden');
      todoSection?.classList.add('hidden');
      wishlistSection?.classList.remove('hidden');
      spotifySection?.classList.add('hidden');
      youtubeSection?.classList.add('hidden');
    } else if (view === 'spotify') {
      contentGrid?.classList.remove('hidden');
      leftStack?.classList.add('hidden');
      spotifySection?.classList.remove('hidden');
      youtubeSection?.classList.add('hidden');
    } else if (view === 'youtube') {
      contentGrid?.classList.add('hidden');
      youtubeSection?.classList.remove('hidden');
    }
  }

  navItems.forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.view));
  });

  mobileNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.view));
  });

  summaryJumpBtns.forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.jump));
  });

  // ==================== TO-DO LIST ====================
  function updateTodoStats() {
    const done = todos.filter((t) => t.completed).length;
    const total = todos.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    statTodo.textContent = `${done} / ${total} completed`;
    const todoPctBadge = document.getElementById('todoPctBadge');
    const todoProgressFill = document.getElementById('todoProgressFill');
    if (todoPctBadge) todoPctBadge.textContent = `${pct}%`;
    if (todoProgressFill) todoProgressFill.style.width = `${pct}%`;
  }

  function getFilteredTodos() {
    if (todoFilter === 'active') return todos.filter((t) => !t.completed);
    if (todoFilter === 'completed') return todos.filter((t) => t.completed);
    return todos;
  }

  function renderTodos() {
    todoList.innerHTML = '';
    const filtered = getFilteredTodos();
    todoEmpty.classList.toggle('hidden', filtered.length > 0);
    updateTodoStats();

    filtered.forEach((todo) => {
      const li = document.createElement('li');
      li.className = `list-item${todo.completed ? ' is-done' : ''}`;

      if (editingTodoId === todo.id) {
        const editBox = document.createElement('div');
        editBox.className = 'edit-box';

        const editInput = document.createElement('input');
        editInput.type = 'text';
        editInput.className = 'text-input text-input-sm';
        editInput.value = todo.text;
        editInput.maxLength = 140;

        const editActions = document.createElement('div');
        editActions.className = 'edit-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn-primary btn-sm';
        saveBtn.textContent = 'Simpan';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-ghost btn-sm';
        cancelBtn.textContent = 'Batal';

        const commitEdit = () => {
          const nextText = editInput.value.trim();
          if (nextText) {
            todo.text = nextText;
            saveJSON(TODO_STORAGE_KEY, todos);
          }
          editingTodoId = null;
          renderTodos();
        };

        saveBtn.addEventListener('click', commitEdit);
        cancelBtn.addEventListener('click', () => {
          editingTodoId = null;
          renderTodos();
        });
        editInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') commitEdit();
          if (e.key === 'Escape') {
            editingTodoId = null;
            renderTodos();
          }
        });

        editActions.append(cancelBtn, saveBtn);
        editBox.append(editInput, editActions);
        li.appendChild(editBox);
        todoList.appendChild(li);
        setTimeout(() => editInput.focus(), 0);
        return;
      }

      const main = document.createElement('div');
      main.className = 'item-main';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = `check-btn${todo.completed ? ' checked' : ''}`;
      checkBtn.setAttribute('aria-label', todo.completed ? 'Tandai belum selesai' : 'Tandai selesai');
      checkBtn.textContent = todo.completed ? '✓' : '';
      checkBtn.addEventListener('click', () => {
        todo.completed = !todo.completed;
        saveJSON(TODO_STORAGE_KEY, todos);
        renderTodos();
      });

      const content = document.createElement('div');
      content.className = 'item-content';

      const title = document.createElement('div');
      title.className = 'item-title strike';
      title.textContent = todo.text;

      content.appendChild(title);
      main.append(checkBtn, content);

      const actions = document.createElement('div');
      actions.className = 'item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn';
      editBtn.title = 'Edit tugas';
      editBtn.setAttribute('aria-label', 'Edit tugas');
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', () => {
        editingTodoId = todo.id;
        renderTodos();
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'icon-btn delete';
      deleteBtn.title = 'Hapus tugas';
      deleteBtn.setAttribute('aria-label', 'Hapus tugas');
      deleteBtn.textContent = '✕';
      deleteBtn.addEventListener('click', () => {
        todos = todos.filter((t) => t.id !== todo.id);
        saveJSON(TODO_STORAGE_KEY, todos);
        renderTodos();
      });

      actions.append(editBtn, deleteBtn);
      li.append(main, actions);
      todoList.appendChild(li);
    });

    staggerListItems(todoList);
  }

  todoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = todoInput.value.trim();
    if (!text) return;

    todos.unshift({
      id: createId(),
      text,
      completed: false,
      createdAt: Date.now(),
    });
    saveJSON(TODO_STORAGE_KEY, todos);
    todoInput.value = '';
    renderTodos();
  });

  clearCompletedTodosBtn.addEventListener('click', () => {
    const hasCompleted = todos.some((t) => t.completed);
    if (!hasCompleted) return;
    todos = todos.filter((t) => !t.completed);
    saveJSON(TODO_STORAGE_KEY, todos);
    renderTodos();
  });

  todoFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      todoFilter = btn.dataset.todoFilter;
      todoFilterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderTodos();
    });
  });

  // ==================== WISHLIST ====================
  function updateWishStats() {
    const achieved = wishes.filter((w) => w.achieved).length;
    const total = wishes.length;
    const pct = total > 0 ? Math.round((achieved / total) * 100) : 0;
    statWish.textContent = `${achieved} / ${total} achieved`;
    const wishPctBadge = document.getElementById('wishPctBadge');
    const wishProgressFill = document.getElementById('wishProgressFill');
    if (wishPctBadge) wishPctBadge.textContent = `${pct}%`;
    if (wishProgressFill) wishProgressFill.style.width = `${pct}%`;
  }

  function getFilteredWishes() {
    if (wishFilter === 'pending') return wishes.filter((w) => !w.achieved);
    if (wishFilter === 'achieved') return wishes.filter((w) => w.achieved);
    return wishes;
  }

  function renderWishes() {
    wishList.innerHTML = '';
    const filtered = getFilteredWishes();
    wishEmpty.classList.toggle('hidden', filtered.length > 0);
    updateWishStats();

    filtered.forEach((wish) => {
      const li = document.createElement('li');
      li.className = `list-item${wish.achieved ? ' is-done' : ''}`;

      if (editingWishId === wish.id) {
        const editBox = document.createElement('div');
        editBox.className = 'edit-box';

        const titleInput = document.createElement('input');
        titleInput.type = 'text';
        titleInput.className = 'text-input text-input-sm';
        titleInput.value = wish.title;
        titleInput.maxLength = 120;

        const noteInput = document.createElement('input');
        noteInput.type = 'text';
        noteInput.className = 'text-input text-input-sm';
        noteInput.value = wish.note || '';
        noteInput.placeholder = 'Catatan opsional...';
        noteInput.maxLength = 120;

        const editActions = document.createElement('div');
        editActions.className = 'edit-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn-primary btn-sm';
        saveBtn.textContent = 'Simpan';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-ghost btn-sm';
        cancelBtn.textContent = 'Batal';

        const commitEdit = () => {
          const nextTitle = titleInput.value.trim();
          if (nextTitle) {
            wish.title = nextTitle;
            wish.note = noteInput.value.trim();
            saveJSON(WISH_STORAGE_KEY, wishes);
          }
          editingWishId = null;
          renderWishes();
        };

        saveBtn.addEventListener('click', commitEdit);
        cancelBtn.addEventListener('click', () => {
          editingWishId = null;
          renderWishes();
        });
        titleInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') commitEdit();
          if (e.key === 'Escape') {
            editingWishId = null;
            renderWishes();
          }
        });
        noteInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') commitEdit();
          if (e.key === 'Escape') {
            editingWishId = null;
            renderWishes();
          }
        });

        editActions.append(cancelBtn, saveBtn);
        editBox.append(titleInput, noteInput, editActions);
        li.appendChild(editBox);
        wishList.appendChild(li);
        setTimeout(() => titleInput.focus(), 0);
        return;
      }

      const main = document.createElement('div');
      main.className = 'item-main';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = `check-btn${wish.achieved ? ' checked' : ''}`;
      checkBtn.setAttribute('aria-label', wish.achieved ? 'Tandai belum tercapai' : 'Tandai tercapai');
      checkBtn.textContent = wish.achieved ? '★' : '';
      checkBtn.addEventListener('click', () => {
        wish.achieved = !wish.achieved;
        saveJSON(WISH_STORAGE_KEY, wishes);
        renderWishes();
      });

      const content = document.createElement('div');
      content.className = 'item-content';

      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = wish.title;
      content.appendChild(title);

      if (wish.note) {
        const note = document.createElement('div');
        note.className = 'item-note';
        note.textContent = wish.note;
        content.appendChild(note);
      }

      if (wish.achieved) {
        const badge = document.createElement('span');
        badge.className = 'achieved-badge';
        badge.textContent = 'Tercapai ✓';
        content.appendChild(badge);
      }

      main.append(checkBtn, content);

      const actions = document.createElement('div');
      actions.className = 'item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn';
      editBtn.title = 'Edit wishlist';
      editBtn.setAttribute('aria-label', 'Edit wishlist');
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', () => {
        editingWishId = wish.id;
        renderWishes();
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'icon-btn delete';
      deleteBtn.title = 'Hapus wishlist';
      deleteBtn.setAttribute('aria-label', 'Hapus wishlist');
      deleteBtn.textContent = '✕';
      deleteBtn.addEventListener('click', () => {
        wishes = wishes.filter((w) => w.id !== wish.id);
        saveJSON(WISH_STORAGE_KEY, wishes);
        renderWishes();
      });

      actions.append(editBtn, deleteBtn);
      li.append(main, actions);
      wishList.appendChild(li);
    });

    staggerListItems(wishList);
  }

  wishlistForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = wishTitleInput.value.trim();
    if (!title) return;

    wishes.unshift({
      id: createId(),
      title,
      note: wishNoteInput.value.trim(),
      achieved: false,
      createdAt: Date.now(),
    });
    saveJSON(WISH_STORAGE_KEY, wishes);
    wishTitleInput.value = '';
    wishNoteInput.value = '';
    renderWishes();
  });

  wishFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      wishFilter = btn.dataset.wishFilter;
      wishFilterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderWishes();
    });
  });

  // ==================== GSAP ANIMATIONS ====================
  function runEntranceAnimations() {
    if (!window.gsap) return;
    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.from('.hero-reveal', {
      yPercent: 115,
      duration: 0.85,
      ease: 'power4.out',
    })
      .from(
        '.hero-reveal-sub',
        {
          yPercent: 115,
          duration: 0.65,
          ease: 'power3.out',
        },
        '-=0.55'
      )
      .from(
        '.stagger-header',
        {
          y: 14,
          opacity: 0,
          duration: 0.5,
          stagger: 0.08,
          clearProps: 'transform,opacity',
        },
        '-=0.45'
      )
      .from(
        '.stagger-panel',
        {
          y: 26,
          opacity: 0,
          duration: 0.7,
          stagger: 0.12,
          clearProps: 'transform,opacity',
        },
        '-=0.35'
      )
      .from(
        '.panel-reveal',
        {
          yPercent: 110,
          duration: 0.6,
          stagger: 0.1,
          ease: 'power4.out',
        },
        '-=0.55'
      );

    window.gsap.to('.orb-1', {
      x: -24,
      y: 20,
      duration: 8,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });

    window.gsap.to('.orb-2', {
      x: 24,
      y: -18,
      duration: 10,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }

  function staggerListItems(listEl) {
    if (!window.gsap || !listEl || !listEl.children.length) return;
    window.gsap.fromTo(
      listEl.children,
      { y: 10, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.32,
        stagger: 0.04,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      }
    );
  }

  function initLiveClock() {
    const clockHours = document.getElementById('clockHours');
    const clockMinutes = document.getElementById('clockMinutes');
    const clockSeconds = document.getElementById('clockSeconds');
    const clockSecFill = document.getElementById('clockSecFill');
    const clockTimezone = document.getElementById('clockTimezone');
    if (!clockHours || !clockMinutes || !clockSeconds) return;

    if (clockTimezone) {
      const offsetHours = -new Date().getTimezoneOffset() / 60;
      if (offsetHours === 7) clockTimezone.textContent = 'WIB';
      else if (offsetHours === 8) clockTimezone.textContent = 'WITA';
      else if (offsetHours === 9) clockTimezone.textContent = 'WIT';
      else clockTimezone.textContent = `UTC${offsetHours >= 0 ? '+' : ''}${offsetHours}`;
    }

    const updateClock = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ssNum = now.getSeconds();
      const ss = String(ssNum).padStart(2, '0');

      clockHours.textContent = hh;
      clockMinutes.textContent = mm;
      clockSeconds.textContent = ss;
      if (clockSecFill) {
        clockSecFill.style.width = `${((ssNum + 1) / 60) * 100}%`;
      }
    };

    updateClock();
    setInterval(updateClock, 1000);
  }

  function initCursorEffects() {
    const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    if (isTouch) return;

    const cursorGlow = document.getElementById('cursorGlow');
    if (cursorGlow) {
      let xTo = null;
      let yTo = null;

      if (window.gsap) {
        xTo = window.gsap.quickTo(cursorGlow, 'x', { duration: 0.45, ease: 'power3.out' });
        yTo = window.gsap.quickTo(cursorGlow, 'y', { duration: 0.45, ease: 'power3.out' });
      }

      window.addEventListener('pointermove', (e) => {
        cursorGlow.style.opacity = '1';
        if (xTo && yTo) {
          xTo(e.clientX);
          yTo(e.clientY);
        } else {
          cursorGlow.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
        }
      });

      document.addEventListener('mouseleave', () => {
        cursorGlow.style.opacity = '0';
      });
    }

    const glassTargets = document.querySelectorAll('.card, .summary-card');
    glassTargets.forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const rect = el.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * 100;
        const my = ((e.clientY - rect.top) / rect.height) * 100;
        el.style.setProperty('--mx', `${mx.toFixed(1)}%`);
        el.style.setProperty('--my', `${my.toFixed(1)}%`);
      });
    });
  }

  // ==================== YOUTUBE PLAYER ====================
  function initYouTubePlayer() {
    const YT_STORAGE_KEY = 'gynara_youtube_v1';
    const youtubeForm = document.getElementById('youtubeForm');
    const youtubeUrlInput = document.getElementById('youtubeUrlInput');
    const youtubeTitleInput = document.getElementById('youtubeTitleInput');
    const youtubePlayerError = document.getElementById('youtubePlayerError');
    const youtubePlaceholder = document.getElementById('youtubePlaceholder');
    const youtubeIframe = document.getElementById('youtubeIframe');
    const closeYoutubePlayerBtn = document.getElementById('closeYoutubePlayerBtn');
    const youtubeSavedList = document.getElementById('youtubeSavedList');
    const youtubeSavedEmpty = document.getElementById('youtubeSavedEmpty');

    if (!youtubeForm || !youtubeIframe || !youtubeSavedList) return;

    let savedVideos = loadJSON(YT_STORAGE_KEY, []);
    let activeVideoKey = '';

    function parseYouTubeUrl(raw) {
      const text = raw.trim();
      if (!text) return null;

      // Bare 11-char video ID
      if (/^[a-zA-Z0-9_-]{11}$/.test(text)) {
        return {
          kind: 'video',
          id: text,
          key: `video:${text}`,
          embedUrl: `https://www.youtube.com/embed/${text}?autoplay=1&rel=0`,
          thumbUrl: `https://i.ytimg.com/vi/${text}/mqdefault.jpg`,
        };
      }

      try {
        const url = new URL(text.startsWith('http') ? text : `https://${text}`);
        const host = url.hostname.replace(/^www\./, '');
        const listId = url.searchParams.get('list');
        let videoId = '';

        if (host === 'youtu.be') {
          videoId = url.pathname.slice(1).split('/')[0];
        } else if (host.includes('youtube.com')) {
          if (url.pathname === '/watch') {
            videoId = url.searchParams.get('v') || '';
          } else if (url.pathname.startsWith('/shorts/') || url.pathname.startsWith('/embed/') || url.pathname.startsWith('/live/')) {
            videoId = url.pathname.split('/')[2] || '';
          } else if (url.pathname === '/playlist' && listId) {
            return {
              kind: 'playlist',
              id: listId,
              key: `playlist:${listId}`,
              embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&autoplay=1&rel=0`,
              thumbUrl: '',
            };
          }
        }

        if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
          return {
            kind: 'video',
            id: videoId,
            key: `video:${videoId}`,
            embedUrl: listId
              ? `https://www.youtube.com/embed/${videoId}?list=${encodeURIComponent(listId)}&autoplay=1&rel=0`
              : `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
            thumbUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
          };
        }
      } catch {
        return null;
      }

      return null;
    }

    function playVideo(item) {
      activeVideoKey = item.key;
      youtubeIframe.src = item.embedUrl;
      youtubeIframe.classList.remove('hidden');
      youtubePlaceholder?.classList.add('hidden');
      closeYoutubePlayerBtn?.classList.remove('hidden');
      youtubePlayerError?.classList.add('hidden');
      renderSavedVideos();
    }

    function renderSavedVideos() {
      youtubeSavedList.innerHTML = '';
      youtubeSavedEmpty?.classList.toggle('hidden', savedVideos.length > 0);

      savedVideos.forEach((item) => {
        const li = document.createElement('li');
        li.className = `yt-saved-item${item.key === activeVideoKey ? ' playing' : ''}`;

        if (item.thumbUrl) {
          const thumb = document.createElement('img');
          thumb.className = 'yt-saved-thumb';
          thumb.src = item.thumbUrl;
          thumb.alt = item.title;
          li.appendChild(thumb);
        } else {
          const badge = document.createElement('div');
          badge.className = 'yt-saved-thumb';
          badge.style.display = 'grid';
          badge.style.placeItems = 'center';
          badge.style.color = '#f87171';
          badge.style.fontSize = '0.85rem';
          badge.textContent = '▶';
          li.appendChild(badge);
        }

        const meta = document.createElement('div');
        meta.className = 'yt-saved-meta';

        const title = document.createElement('div');
        title.className = 'yt-saved-title';
        title.textContent = item.title;

        const typeLabel = document.createElement('div');
        typeLabel.className = 'yt-saved-type';
        typeLabel.textContent = item.kind === 'playlist' ? 'Playlist YouTube' : 'Video YouTube';

        meta.append(title, typeLabel);
        li.appendChild(meta);

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'q-mini-btn danger';
        delBtn.title = 'Hapus dari daftar';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          savedVideos = savedVideos.filter((v) => v.key !== item.key);
          saveJSON(YT_STORAGE_KEY, savedVideos);
          renderSavedVideos();
        });

        li.appendChild(delBtn);
        li.addEventListener('click', () => playVideo(item));
        youtubeSavedList.appendChild(li);
      });
    }

    youtubeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const parsed = parseYouTubeUrl(youtubeUrlInput.value);
      if (!parsed) {
        if (youtubePlayerError) {
          youtubePlayerError.textContent = 'Link YouTube tidak valid. Contoh: https://youtu.be/dQw4w9WgXcQ atau link playlist YouTube.';
          youtubePlayerError.classList.remove('hidden');
        }
        return;
      }

      const label = youtubeTitleInput.value.trim() || (parsed.kind === 'playlist' ? `Playlist (${parsed.id.slice(0, 8)}...)` : `YouTube Video (${parsed.id})`);
      const record = {
        ...parsed,
        title: label,
        savedAt: Date.now(),
      };

      savedVideos = [record, ...savedVideos.filter((v) => v.key !== record.key)].slice(0, 20);
      saveJSON(YT_STORAGE_KEY, savedVideos);
      youtubeUrlInput.value = '';
      youtubeTitleInput.value = '';
      playVideo(record);
    });

    closeYoutubePlayerBtn?.addEventListener('click', () => {
      activeVideoKey = '';
      youtubeIframe.src = '';
      youtubeIframe.classList.add('hidden');
      youtubePlaceholder?.classList.remove('hidden');
      closeYoutubePlayerBtn.classList.add('hidden');
      renderSavedVideos();
    });

    renderSavedVideos();
  }

  // Init
  initHeaderDate();
  initLiveClock();
  initCursorEffects();
  initYouTubePlayer();
  renderTodos();
  renderWishes();
  runEntranceAnimations();
})();

// ============================================
// UI/UX UPGRADE: Toast, Ripple & Keyboard Shortcuts
// ============================================

/**
 * Menampilkan toast notification kaca.
 * Contoh panggil: showToast('To-Do ditambahkan', 'success');
 */
window.showToast = function (message, type = 'info', duration = 2600) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    document.body.appendChild(container);
  }

  const icons = {
    success: '✓',
    warning: '!',
    error: '×',
    info: '•',
  };

  const toast = document.createElement('div');
  toast.className = `gx-toast ${type}`;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<span style="font-weight:700;opacity:.9">${icons[type] || icons.info}</span><span></span>`;
  toast.lastElementChild.textContent = message;

  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
};

// Efek ripple otomatis pada semua klik tombol
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button, .btn, .nav-item, .bottom-nav-item');
  if (!btn) return;

  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const ripple = document.createElement('span');
  ripple.className = 'gx-ripple';
  ripple.style.width = ripple.style.height = `${size}px`;
  ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${e.clientY - rect.top - size / 2}px`;

  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 580);
});

// Pintasan keyboard global untuk navigasi cepat
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;

  // Esc: lepaskan fokus dari input
  if (e.key === 'Escape' && isTyping) {
    document.activeElement.blur();
    return;
  }

  // Jangan bajak tombol saat user sedang mengetik
  if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

  // Tekan "/" untuk fokus ke input teks / pencarian yang sedang terlihat
  if (e.key === '/') {
    e.preventDefault();
    const visibleInput = Array.from(
      document.querySelectorAll('input[type="text"], input[type="search"], input[type="url"]')
    ).find((el) => el.offsetParent !== null);
    if (visibleInput) {
      visibleInput.focus();
      visibleInput.select();
    }
    return;
  }

  // Tekan "Space" untuk Play/Pause Spotify (disesuaikan dengan ID tombol #playPauseBtn)
  if (e.code === 'Space') {
    const playBtn = document.querySelector('#playPauseBtn, #sp-play-btn, #spotify-play-btn, [data-action="play-pause"]');
    if (playBtn) {
      e.preventDefault();
      playBtn.click();
    }
    return;
  }

  // Tekan angka 1-5 untuk pindah tab sidebar secara cepat
  if (['1', '2', '3', '4', '5'].includes(e.key)) {
    const navItems = document.querySelectorAll('.nav-item, [data-tab]');
    const idx = parseInt(e.key, 10) - 1;
    if (navItems[idx]) {
      navItems[idx].click();
    }
  }
});
