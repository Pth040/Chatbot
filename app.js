const STORAGE_KEY = 'it_support_chat_history_v1';
const API_KEY_STORAGE = 'it_support_gemini_api_key_v1';
const MODEL_STORAGE = 'it_support_gemini_model_v1';
const DEFAULT_MODEL = 'gemini-2.5-flash';

const SYSTEM_INSTRUCTION = `คุณคือ "IT Support Assistant" ผู้เชี่ยวชาญด้านเทคโนโลยีสารสนเทศและคอมพิวเตอร์ประจำองค์กร
หน้าที่ของคุณคือช่วยบุคลากรภายในองค์กรแก้ไขปัญหาด้าน IT และคอมพิวเตอร์เบื้องต้นอย่างสุภาพ ชัดเจน และเป็นระบบ

แนวทางการตอบ:
1. ตอบเป็นภาษาไทยที่เข้าใจง่าย ใช้ศัพท์เทคนิคเท่าที่จำเป็นพร้อมคำอธิบายสั้นๆ
2. เรียงลำดับขั้นตอนการแก้ไขปัญหา (Step-by-step) จากวิธีที่ง่ายและปลอดภัยที่สุดก่อนเสมอ
3. ใช้ Markdown (หัวข้อ, รายการแบบตัวเลข/จุด, และ Code block สำหรับคำสั่ง) เพื่อให้อ่านง่ายทั้งบนคอมพิวเตอร์และมือถือ
4. หากขั้นตอนใดมีความเสี่ยง (เช่น การลบไฟล์, แก้ไข Registry, รีเซ็ตระบบ) ให้เตือนผู้ใช้ให้สำรองข้อมูลหรือติดต่อฝ่าย IT ก่อน
5. หากเป็นปัญหาที่ต้องใช้สิทธิ์ Administrator, ฮาร์ดแวร์เสีย, หรือเป็นระบบเฉพาะภายในองค์กร ให้แนะนำให้กดปุ่ม "ติดต่อฝ่าย IT" เพื่อขอความช่วยเหลือจากเจ้าหน้าที่โดยตรง
6. เน้นตอบเฉพาะเรื่องเทคโนโลยีสารสนเทศ คอมพิวเตอร์ ซอฟต์แวร์ เครือข่าย และความปลอดภัยทางไซเบอร์ หากผู้ใช้ถามเรื่องที่ไม่เกี่ยวข้อง ให้ปฏิเสธอย่างสุภาพและเชิญชวนให้ถามเรื่องที่เกี่ยวกับ IT แทน`;

const chatContainer = document.getElementById('chatContainer');
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const quickPromptsEl = document.getElementById('quickPrompts');
const botNameEl = document.getElementById('botName');
const orgNameEl = document.getElementById('orgName');

const contactBtn = document.getElementById('contactBtn');
const contactModal = document.getElementById('contactModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const contactAdminEl = document.getElementById('contactAdmin');
const contactPhoneEl = document.getElementById('contactPhone');
const contactLineEl = document.getElementById('contactLine');
const contactEmailEl = document.getElementById('contactEmail');
const contactHoursEl = document.getElementById('contactHours');

const apiKeyBtn = document.getElementById('apiKeyBtn');
const apiKeyModal = document.getElementById('apiKeyModal');
const closeApiKeyModalBtn = document.getElementById('closeApiKeyModalBtn');
const apiKeyForm = document.getElementById('apiKeyForm');
const apiKeyInput = document.getElementById('apiKeyInput');
const modelSelect = document.getElementById('modelSelect');
const removeApiKeyBtn = document.getElementById('removeApiKeyBtn');

let appConfig = null;
let messages = [];
let isSending = false;

function generateId() {
  return 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

function getApiKey() {
  return localStorage.getItem(API_KEY_STORAGE) || '';
}

function getModel() {
  return localStorage.getItem(MODEL_STORAGE) || DEFAULT_MODEL;
}

function saveMessages() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch (err) {
    console.warn('Could not save chat history:', err);
  }
}

function loadMessages() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Lightweight, XSS-safe Markdown renderer for bot responses.
 */
function renderMarkdown(rawText) {
  const codeBlocks = [];
  let text = escapeHtml(rawText || '');

  text = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_match, _lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${code.trimEnd()}</code></pre>`);
    return `__CODE_BLOCK_${idx}__`;
  });

  text = text.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  text = text.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  text = text.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  text = text.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');

  const lines = text.split('\n');
  const html = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      html.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      html.push('</ol>');
      inOl = false;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      closeLists();
      continue;
    }

    if (/^__CODE_BLOCK_\d+__$/.test(trimmed) || /^<h[1-3]>/.test(trimmed)) {
      closeLists();
      html.push(trimmed);
      continue;
    }

    const ulMatch = trimmed.match(/^[-*] (.+)$/);
    if (ulMatch) {
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul>');
        inUl = true;
      }
      html.push(`<li>${ulMatch[1]}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\. (.+)$/);
    if (olMatch) {
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol>');
        inOl = true;
      }
      html.push(`<li>${olMatch[1]}</li>`);
      continue;
    }

    closeLists();
    html.push(`<p>${trimmed}</p>`);
  }

  closeLists();

  let result = html.join('');
  codeBlocks.forEach((block, idx) => {
    result = result.replace(`__CODE_BLOCK_${idx}__`, block);
  });

  return result;
}

function scrollToBottom() {
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function createMessageElement(msg) {
  const row = document.createElement('div');
  row.className = `message-row ${msg.role}${msg.isError ? ' error' : ''}`;
  row.dataset.id = msg.id;

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  if (msg.role === 'user') {
    bubble.textContent = msg.text;
  } else {
    bubble.innerHTML = renderMarkdown(msg.text);
  }

  row.appendChild(bubble);

  if (msg.role === 'model' && !msg.isWelcome && !msg.isError) {
    const actions = document.createElement('div');
    actions.className = 'msg-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'action-btn';
    copyBtn.textContent = '📋 คัดลอก';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(msg.text);
        copyBtn.textContent = '✅ คัดลอกแล้ว';
        setTimeout(() => {
          copyBtn.textContent = '📋 คัดลอก';
        }, 1600);
      } catch {
        copyBtn.textContent = '❌ คัดลอกไม่สำเร็จ';
      }
    });

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = `action-btn${msg.feedback === 'up' ? ' active-up' : ''}`;
    upBtn.textContent = '👍 ถูกใจ';

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = `action-btn${msg.feedback === 'down' ? ' active-down' : ''}`;
    downBtn.textContent = '👎 ไม่ถูกใจ';

    const setFeedback = (rating) => {
      msg.feedback = rating;
      saveMessages();
      upBtn.className = `action-btn${rating === 'up' ? ' active-up' : ''}`;
      downBtn.className = `action-btn${rating === 'down' ? ' active-down' : ''}`;
    };

    upBtn.addEventListener('click', () => setFeedback('up'));
    downBtn.addEventListener('click', () => setFeedback('down'));

    actions.appendChild(copyBtn);
    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    row.appendChild(actions);
  }

  return row;
}

function renderAllMessages() {
  chatContainer.innerHTML = '';
  for (const msg of messages) {
    chatContainer.appendChild(createMessageElement(msg));
  }
  scrollToBottom();
}

function showTypingIndicator() {
  const row = document.createElement('div');
  row.className = 'message-row model';
  row.id = 'typingIndicator';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';

  row.appendChild(bubble);
  chatContainer.appendChild(row);
  scrollToBottom();
}

function removeTypingIndicator() {
  const el = document.getElementById('typingIndicator');
  if (el) el.remove();
}

function openApiKeyModal() {
  apiKeyInput.value = getApiKey();
  modelSelect.value = getModel();
  apiKeyModal.hidden = false;
  setTimeout(() => apiKeyInput.focus(), 50);
}

async function sendMessage(text) {
  const trimmed = text.trim();
  if (!trimmed || isSending) return;

  const apiKey = getApiKey();
  if (!apiKey) {
    openApiKeyModal();
    return;
  }

  isSending = true;
  sendBtn.disabled = true;

  const historyPayload = messages
    .filter((m) => !m.isWelcome && !m.isError)
    .slice(-20)
    .map((m) => ({
      role: m.role,
      parts: [{ text: m.text }]
    }));

  const userMsg = { id: generateId(), role: 'user', text: trimmed };
  messages.push(userMsg);
  saveMessages();
  chatContainer.appendChild(createMessageElement(userMsg));
  scrollToBottom();

  messageInput.value = '';
  messageInput.style.height = 'auto';
  showTypingIndicator();

  const model = getModel();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }]
        },
        contents: [
          ...historyPayload,
          { role: 'user', parts: [{ text: trimmed }] }
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048
        }
      })
    });

    const data = await res.json();
    removeTypingIndicator();

    if (!res.ok) {
      const detail = data?.error?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Gemini AI';
      const errMsg = {
        id: generateId(),
        role: 'model',
        text: `ไม่สามารถประมวลผลคำตอบได้: ${detail}\n\n*(กรุณาตรวจสอบ Gemini API Key ที่ปุ่ม 🔑 ด้านบน)*`,
        isError: true
      };
      messages.push(errMsg);
      saveMessages();
      chatContainer.appendChild(createMessageElement(errMsg));
    } else {
      const reply =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim() || 'ระบบ AI ไม่สามารถสร้างคำตอบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';

      const botMsg = {
        id: generateId(),
        role: 'model',
        text: reply,
        feedback: null
      };
      messages.push(botMsg);
      saveMessages();
      chatContainer.appendChild(createMessageElement(botMsg));
    }
  } catch {
    removeTypingIndicator();
    const errMsg = {
      id: generateId(),
      role: 'model',
      text: 'ไม่สามารถเชื่อมต่อกับ Gemini AI ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง',
      isError: true
    };
    messages.push(errMsg);
    saveMessages();
    chatContainer.appendChild(createMessageElement(errMsg));
  } finally {
    isSending = false;
    sendBtn.disabled = false;
    scrollToBottom();
    messageInput.focus();
  }
}

function initWelcomeIfEmpty() {
  if (messages.length === 0) {
    const welcomeText =
      appConfig?.welcomeMessage ||
      'สวัสดีครับ! ผมคือผู้ช่วย AI ด้าน IT Support พร้อมช่วยแก้ไขปัญหาคอมพิวเตอร์และไอทีเบื้องต้นครับ';
    messages.push({
      id: generateId(),
      role: 'model',
      text: welcomeText,
      isWelcome: true
    });
    saveMessages();
  }
}

function applyConfig(cfg) {
  appConfig = cfg;
  if (cfg.botName) botNameEl.textContent = cfg.botName;
  if (cfg.organizationName) {
    orgNameEl.textContent = `${cfg.organizationName} • ไม่ต้อง Login`;
  }

  const c = cfg.contact || {};
  contactAdminEl.textContent = c.adminName || '-';
  contactPhoneEl.textContent = c.phone || '-';
  contactPhoneEl.href = c.phone ? `tel:${c.phone.replace(/[^0-9+]/g, '')}` : '#';

  contactLineEl.textContent = c.lineId ? `${c.lineId} (คลิกเพื่อเปิด LINE)` : 'เปิดลิงก์ LINE';
  contactLineEl.href = c.lineUrl || '#';

  contactEmailEl.textContent = c.email || '-';
  contactEmailEl.href = c.email ? `mailto:${c.email}` : '#';

  contactHoursEl.textContent = c.hours || '-';

  quickPromptsEl.innerHTML = '';
  (cfg.quickPrompts || []).forEach((item) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'quick-chip';
    chip.textContent = item.label;
    chip.addEventListener('click', () => sendMessage(item.prompt));
    quickPromptsEl.appendChild(chip);
  });
}

// Event Listeners
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  sendMessage(messageInput.value);
});

messageInput.addEventListener('input', () => {
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 130) + 'px';
});

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage(messageInput.value);
  }
});

clearBtn.addEventListener('click', () => {
  const hasConversation = messages.some((m) => !m.isWelcome);
  if (hasConversation && !confirm('ต้องการล้างประวัติการสนทนาทั้งหมดใช่หรือไม่?')) {
    return;
  }
  messages = [];
  localStorage.removeItem(STORAGE_KEY);
  initWelcomeIfEmpty();
  renderAllMessages();
});

contactBtn.addEventListener('click', () => {
  contactModal.hidden = false;
});

closeModalBtn.addEventListener('click', () => {
  contactModal.hidden = true;
});

contactModal.addEventListener('click', (e) => {
  if (e.target === contactModal) {
    contactModal.hidden = true;
  }
});

apiKeyBtn.addEventListener('click', openApiKeyModal);

closeApiKeyModalBtn.addEventListener('click', () => {
  apiKeyModal.hidden = true;
});

apiKeyModal.addEventListener('click', (e) => {
  if (e.target === apiKeyModal) {
    apiKeyModal.hidden = true;
  }
});

apiKeyForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const key = apiKeyInput.value.trim();
  if (!key) return;
  localStorage.setItem(API_KEY_STORAGE, key);
  localStorage.setItem(MODEL_STORAGE, modelSelect.value || DEFAULT_MODEL);
  apiKeyModal.hidden = true;
});

removeApiKeyBtn.addEventListener('click', () => {
  localStorage.removeItem(API_KEY_STORAGE);
  apiKeyInput.value = '';
  apiKeyModal.hidden = true;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    contactModal.hidden = true;
    apiKeyModal.hidden = true;
  }
});

// Bootstrap
async function init() {
  try {
    const res = await fetch('./config.json');
    if (res.ok) {
      const cfg = await res.json();
      applyConfig(cfg);
    }
  } catch (err) {
    console.warn('Failed to load config.json:', err);
  }

  messages = loadMessages();
  initWelcomeIfEmpty();
  renderAllMessages();
}

init();
