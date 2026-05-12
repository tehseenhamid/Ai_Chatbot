/* ═══════════════════════════════════════════════════════
   NOVA AI — script.js
   Complete Functional Version
═══════════════════════════════════════════════════════ */

'use strict';

/* ───────────────── CONFIG ───────────────── */

const CONFIG = {
  TYPING_SPEED: 20,
  MIN_THINK_MS: 800,
  MAX_THINK_MS: 1800,
  MAX_IMG_SIZE: 4 * 1024 * 1024,
  STORAGE_KEY: 'nova_sessions',
  THEME_KEY: 'nova_theme'
};

/* ───────────────── AI RESPONSES ───────────────── */

const AI_RESPONSES = [
  "That's a fascinating question. Let me think through it carefully.",
  "Interesting! There are several ways to approach this.",
  "Absolutely. Here's what I think about it.",
  "That's actually a really good observation.",
  "I’d love to explore this topic with you.",
  "Great question. Let’s break it down step by step.",
  "This is more nuanced than it first appears.",
  "You're asking something genuinely important here.",
  "There’s a very elegant explanation for this.",
  "I think the key insight is understanding the underlying principle."
];

const IMAGE_RESPONSES = [
  "That image looks really interesting. I can notice strong visual composition and atmosphere.",
  "Nice image! The lighting and details stand out clearly.",
  "Interesting visual. There’s a lot happening in this scene.",
  "This image has a very cinematic aesthetic."
];

/* ───────────────── STATE ───────────────── */

let state = {
  sessions: [],
  activeId: null,
  pendingImages: [],
  isThinking: false,
  theme: localStorage.getItem(CONFIG.THEME_KEY) || 'dark'
};

/* ───────────────── DOM ───────────────── */

const $ = id => document.getElementById(id);

const dom = {
  sidebar: $('sidebar'),
  sidebarOverlay: $('sidebarOverlay'),
  sidebarClose: $('sidebarClose'),
  hamburger: $('hamburger'),
  historyList: $('chatHistoryList'),
  newChatBtn: $('newChatBtn'),
  themeToggle: $('themeToggle'),
  themeLabel: $('themeLabel'),
  clearChatBtn: $('clearChatBtn'),

  welcomeScreen: $('welcomeScreen'),
  messages: $('messages'),
  chatWindow: $('chatWindow'),

  dragOverlay: $('dragOverlay'),

  imageUpload: $('imageUpload'),
  imagePreviewStrip: $('imagePreviewStrip'),

  chatInput: $('chatInput'),
  sendBtn: $('sendBtn')
};

/* ───────────────── INIT ───────────────── */

function init() {
  loadSessions();
  applyTheme(state.theme, false);

  if (!state.sessions.length) {
    createSession();
  } else {
    state.activeId = state.sessions[state.sessions.length - 1].id;
  }

  renderHistory();
  renderMessages();
  bindEvents();
}

document.addEventListener('DOMContentLoaded', init);

/* ───────────────── STORAGE ───────────────── */

function loadSessions() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    state.sessions = raw ? JSON.parse(raw) : [];
  } catch {
    state.sessions = [];
  }
}

function saveSessions() {
  localStorage.setItem(
    CONFIG.STORAGE_KEY,
    JSON.stringify(state.sessions)
  );
}

/* ───────────────── SESSION ───────────────── */

function createSession(title = 'New conversation') {

  const session = {
    id: 'sess_' + Date.now(),
    title,
    messages: [],
    createdAt: Date.now()
  };

  state.sessions.push(session);
  state.activeId = session.id;

  saveSessions();
  renderHistory();
  renderMessages();
}

function getActiveSession() {
  return state.sessions.find(
    s => s.id === state.activeId
  );
}

function switchSession(id) {
  state.activeId = id;

  renderHistory();
  renderMessages();

  closeSidebar();
}

function clearActiveChat() {

  const sess = getActiveSession();

  if (!sess) return;

  sess.messages = [];
  sess.title = 'New conversation';

  saveSessions();
  renderHistory();
  renderMessages();
}

/* ───────────────── HISTORY ───────────────── */

function renderHistory() {

  dom.historyList.innerHTML = '';

  [...state.sessions]
    .reverse()
    .forEach(sess => {

      const item = document.createElement('div');

      item.className =
        'history-item' +
        (sess.id === state.activeId ? ' active' : '');

      item.innerHTML = `
        <svg viewBox="0 0 24 24">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
        </svg>
        <span>${escapeHTML(sess.title)}</span>
      `;

      item.addEventListener('click', () => {
        switchSession(sess.id);
      });

      dom.historyList.appendChild(item);
    });
}

/* ───────────────── MESSAGES ───────────────── */

function renderMessages() {

  const sess = getActiveSession();

  dom.messages.innerHTML = '';

  if (!sess || !sess.messages.length) {
    dom.welcomeScreen.style.display = 'flex';
    return;
  }

  dom.welcomeScreen.style.display = 'none';

  sess.messages.forEach(msg => {
    appendMessage(msg);
  });

  scrollBottom();
}

function appendMessage(msg) {

  const row = document.createElement('div');

  row.className = `msg ${msg.role}`;

  const avatar = msg.role === 'user'
    ? 'YOU'
    : 'AI';

  let imagesHTML = '';

  if (msg.images?.length) {
    imagesHTML = msg.images.map(src => `
      <img class="msg-image" src="${src}" alt="image">
    `).join('');
  }

  const bubbleContent = `
    ${imagesHTML}
    ${msg.text ? `<div class="msg-text">${escapeHTML(msg.text)}</div>` : ''}
  `;

  row.innerHTML = `
    <div class="msg-avatar">${avatar}</div>

    <div class="msg-content">

      <div class="msg-bubble">
        ${bubbleContent}
      </div>

      <div class="msg-meta">

        <span class="msg-time">
          ${formatTime(msg.ts)}
        </span>

        <button class="copy-btn">
          <svg viewBox="0 0 24 24">
            <rect x="9" y="9" width="13" height="13" rx="2"/>
            <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
          </svg>
        </button>

      </div>
    </div>
  `;

  /* Copy */

  row.querySelector('.copy-btn')
    .addEventListener('click', () => {

      navigator.clipboard.writeText(msg.text || '');

      const btn = row.querySelector('.copy-btn');

      btn.classList.add('copied');

      setTimeout(() => {
        btn.classList.remove('copied');
      }, 1500);
    });

  /* Zoom image */

  row.querySelectorAll('.msg-image')
    .forEach(img => {

      img.addEventListener('click', () => {
        openLightbox(img.src);
      });
    });

  dom.messages.appendChild(row);

  scrollBottom();

  return row;
}

/* ───────────────── SEND ───────────────── */

function sendMessage() {

  const text = dom.chatInput.value.trim();

  const images = [...state.pendingImages];

  if ((!text && !images.length) || state.isThinking) {
    return;
  }

  const userMsg = {
    id: 'msg_' + Date.now(),
    role: 'user',
    text,
    images: images.map(i => i.dataUrl),
    ts: Date.now()
  };

  const sess = getActiveSession();

  sess.messages.push(userMsg);

  if (sess.messages.length === 1) {

    sess.title =
      (text || 'Image')
      .slice(0, 35);
  }

  saveSessions();

  dom.chatInput.value = '';
  dom.chatInput.style.height = 'auto';

  clearPendingImages();

  updateSendButton();

  appendMessage(userMsg);

  simulateReply(userMsg);

  renderHistory();
}

/* ───────────────── AI REPLY ───────────────── */

function simulateReply(userMsg) {

  state.isThinking = true;

  updateSendButton();

  const typing = createTypingIndicator();

  dom.messages.appendChild(typing);

  scrollBottom();

  const delay =
    CONFIG.MIN_THINK_MS +
    Math.random() *
    (CONFIG.MAX_THINK_MS - CONFIG.MIN_THINK_MS);

  setTimeout(() => {

    typing.remove();

    const pool =
      userMsg.images.length && !userMsg.text
        ? IMAGE_RESPONSES
        : AI_RESPONSES;

    const reply =
      pool[Math.floor(Math.random() * pool.length)];

    const aiMsg = {
      id: 'msg_' + Date.now(),
      role: 'ai',
      text: '',
      images: [],
      ts: Date.now()
    };

    const sess = getActiveSession();

    sess.messages.push({
      ...aiMsg,
      text: reply
    });

    saveSessions();

    const row = appendMessage(aiMsg);

    const textEl = row.querySelector('.msg-text');

    typeWriter(textEl, reply, () => {
      state.isThinking = false;
      updateSendButton();
    });

  }, delay);
}

function createTypingIndicator() {

  const div = document.createElement('div');

  div.className = 'msg ai typing-indicator';

  div.innerHTML = `
    <div class="msg-avatar">AI</div>

    <div class="msg-content">
      <div class="msg-bubble">
        <div class="typing-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    </div>
  `;

  return div;
}

/* ───────────────── TYPEWRITER ───────────────── */

function typeWriter(el, text, done) {

  el.textContent = '';

  let i = 0;

  function type() {

    if (i < text.length) {

      el.textContent += text.charAt(i);

      i++;

      scrollBottom();

      setTimeout(type, CONFIG.TYPING_SPEED);

    } else {

      done?.();
    }
  }

  type();
}

/* ───────────────── IMAGE HANDLING ───────────────── */

function handleFiles(files) {

  [...files].forEach(file => {

    if (!file.type.startsWith('image/')) return;

    if (file.size > CONFIG.MAX_IMG_SIZE) {
      alert(`${file.name} exceeds 4MB limit.`);
      return;
    }

    const reader = new FileReader();

    reader.onload = e => {

      state.pendingImages.push({
        dataUrl: e.target.result,
        name: file.name
      });

      renderPreviews();
      updateSendButton();
    };

    reader.readAsDataURL(file);
  });
}

function renderPreviews() {

  dom.imagePreviewStrip.innerHTML = '';

  state.pendingImages.forEach((img, index) => {

    const div = document.createElement('div');

    div.className = 'preview-thumb';

    div.innerHTML = `
      <img src="${img.dataUrl}" alt="${img.name}">
      <button class="remove-img">✕</button>
    `;

    div.querySelector('.remove-img')
      .addEventListener('click', () => {

        state.pendingImages.splice(index, 1);

        renderPreviews();
        updateSendButton();
      });

    dom.imagePreviewStrip.appendChild(div);
  });

  dom.imagePreviewStrip.classList.toggle(
    'has-images',
    state.pendingImages.length > 0
  );
}

function clearPendingImages() {
  state.pendingImages = [];
  renderPreviews();
}

/* ───────────────── LIGHTBOX ───────────────── */

function openLightbox(src) {

  const overlay = document.createElement('div');

  overlay.style.cssText = `
    position:fixed;
    inset:0;
    background:rgba(0,0,0,0.92);
    display:flex;
    align-items:center;
    justify-content:center;
    z-index:9999;
    cursor:zoom-out;
  `;

  const img = document.createElement('img');

  img.src = src;

  img.style.cssText = `
    max-width:90vw;
    max-height:90vh;
    border-radius:12px;
  `;

  overlay.appendChild(img);

  overlay.addEventListener('click', () => {
    overlay.remove();
  });

  document.body.appendChild(overlay);
}

/* ───────────────── THEME ───────────────── */

function applyTheme(theme, save = true) {

  state.theme = theme;

  document.documentElement.setAttribute(
    'data-theme',
    theme
  );

  dom.themeLabel.textContent =
    theme === 'dark'
      ? 'Light mode'
      : 'Dark mode';

  if (save) {
    localStorage.setItem(CONFIG.THEME_KEY, theme);
  }
}

function toggleTheme() {

  applyTheme(
    state.theme === 'dark'
      ? 'light'
      : 'dark'
  );
}

/* ───────────────── SIDEBAR ───────────────── */

function openSidebar() {

  dom.sidebar.classList.add('open');
  dom.sidebarOverlay.classList.add('active');
}

function closeSidebar() {

  dom.sidebar.classList.remove('open');
  dom.sidebarOverlay.classList.remove('active');
}

/* ───────────────── HELPERS ───────────────── */

function scrollBottom() {

  dom.chatWindow.scrollTop =
    dom.chatWindow.scrollHeight;
}

function updateSendButton() {

  const hasText =
    dom.chatInput.value.trim().length;

  const hasImages =
    state.pendingImages.length;

  dom.sendBtn.disabled =
    (!hasText && !hasImages) ||
    state.isThinking;
}

function formatTime(ts) {

  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function escapeHTML(str) {

  if (!str) return '';

  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

/* ───────────────── EVENTS ───────────────── */

function bindEvents() {

  /* Sidebar */

  dom.hamburger.addEventListener(
    'click',
    openSidebar
  );

  dom.sidebarClose.addEventListener(
    'click',
    closeSidebar
  );

  dom.sidebarOverlay.addEventListener(
    'click',
    closeSidebar
  );

  dom.newChatBtn.addEventListener(
    'click',
    () => {
      createSession();
      closeSidebar();
    }
  );

  dom.themeToggle.addEventListener(
    'click',
    toggleTheme
  );

  dom.clearChatBtn.addEventListener(
    'click',
    clearActiveChat
  );

  /* Input */

  dom.chatInput.addEventListener('input', () => {

    dom.chatInput.style.height = 'auto';

    dom.chatInput.style.height =
      Math.min(dom.chatInput.scrollHeight, 180)
      + 'px';

    updateSendButton();
  });

  dom.chatInput.addEventListener(
    'keydown',
    e => {

      if (e.key === 'Enter' && !e.shiftKey) {

        e.preventDefault();

        sendMessage();
      }
    }
  );

  dom.sendBtn.addEventListener(
    'click',
    sendMessage
  );

  /* Upload */

  dom.imageUpload.addEventListener(
    'change',
    e => {

      handleFiles(e.target.files);

      e.target.value = '';
    }
  );

  /* Drag & Drop */

  const main = document.querySelector('.main');

  let dragCounter = 0;

  main.addEventListener('dragenter', e => {

    e.preventDefault();

    dragCounter++;

    dom.dragOverlay.classList.add('active');
  });

  main.addEventListener('dragover', e => {
    e.preventDefault();
  });

  main.addEventListener('dragleave', () => {

    dragCounter--;

    if (dragCounter <= 0) {

      dom.dragOverlay.classList.remove('active');
    }
  });

  main.addEventListener('drop', e => {

    e.preventDefault();

    dragCounter = 0;

    dom.dragOverlay.classList.remove('active');

    handleFiles(e.dataTransfer.files);
  });

  /* Suggestion Chips */

  document.addEventListener('click', e => {

    if (e.target.classList.contains('chip')) {

      const text = e.target.dataset.text;

      dom.chatInput.value = text;

      dom.chatInput.dispatchEvent(
        new Event('input')
      );

      sendMessage();
    }
  });

  /* ESC */

  document.addEventListener('keydown', e => {

    if (e.key === 'Escape') {

      closeSidebar();
    }
  });
}