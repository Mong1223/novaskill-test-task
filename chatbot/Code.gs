/**
 * Telegram-бот @iloyou###: принимает email и записывает его
 * в Google Таблицу на лист «Задача 2».
 *
 * Работает через опрос Telegram (getUpdates) по триггеру раз в минуту.
 * Вебхук не используется: веб-приложение Apps Script отвечает редиректом 302,
 * и Telegram считает такой ответ ошибкой.
 *
 * Токен бота хранится в свойствах скрипта (BOT_TOKEN), а не в коде.
 */

const SPREADSHEET_ID = '1wvPQ3mHngiV2nRUHcL3_6LWYHyBdr01uzQrhU9sOHi0';
const SHEET_NAME = 'Задача 2';
const HEADERS = ['Дата и время', 'Email', 'Username', 'Имя', 'Chat ID'];
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const OFFSET_KEY = 'LAST_UPDATE_ID';

/* ---------- Опрос Telegram ---------- */

/** Забирает новые сообщения и обрабатывает их. Запускается триггером раз в минуту. */
function poll() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const last = Number(props.getProperty(OFFSET_KEY) || 0);
    const res = telegram_('getUpdates', {
      offset: last + 1,
      timeout: 0,
      allowed_updates: ['message', 'edited_message'],
    });
    if (!res.ok) throw new Error(JSON.stringify(res));

    res.result.forEach((update) => {
      try {
        const msg = update.message || update.edited_message;
        if (msg && msg.chat) handleMessage_(msg);
      } catch (err) {
        console.error(err);
      }
      props.setProperty(OFFSET_KEY, String(update.update_id));
    });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('Бот работает');
}

function handleMessage_(msg) {
  const chatId = msg.chat.id;
  const text = (msg.text || msg.caption || '').trim();

  if (text.startsWith('/start') || text.startsWith('/help')) {
    sendMessage_(chatId, 'Привет! Отправь мне email — я сохраню его в таблицу.');
    return;
  }

  const emails = unique_((text.match(EMAIL_RE) || []).map((m) => m.toLowerCase()));
  if (!emails.length) {
    sendMessage_(chatId, 'Не нашёл email в сообщении. Пример: name@example.com');
    return;
  }

  const sheet = getSheet_();
  const known = getKnownEmails_(sheet);
  const user = msg.from || {};
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  const saved = [];
  const existed = [];
  const rows = [];

  emails.forEach((email) => {
    if (known.has(email)) {
      existed.push(email);
      return;
    }
    known.add(email);
    saved.push(email);
    rows.push([new Date(), email, user.username ? '@' + user.username : '', name, String(chatId)]);
  });

  if (rows.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
  }

  const parts = [];
  if (saved.length) parts.push('✅ Сохранил в таблицу: ' + saved.join(', '));
  if (existed.length) parts.push('ℹ️ Уже есть в таблице: ' + existed.join(', '));
  sendMessage_(chatId, parts.join('\n'));
}

/* ---------- Таблица ---------- */

function getSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('dd.mm.yyyy hh:mm:ss');
  }
  return sheet;
}

function getKnownEmails_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return new Set();
  const values = sheet.getRange(2, 2, last - 1, 1).getValues();
  return new Set(values.map((r) => String(r[0]).toLowerCase()).filter(Boolean));
}

/* ---------- Telegram ---------- */

function sendMessage_(chatId, text) {
  telegram_('sendMessage', { chat_id: chatId, text: text });
}

function telegram_(method, payload) {
  const token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  if (!token) throw new Error('Не задан BOT_TOKEN в свойствах скрипта');
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  return JSON.parse(res.getContentText());
}

function unique_(arr) {
  return Array.from(new Set(arr));
}

/* ---------- Настройка (запускать вручную из редактора) ---------- */

/** Создаёт лист «Задача 2» с заголовками. */
function setupSheet() {
  getSheet_();
  console.log('Лист «' + SHEET_NAME + '» готов');
}

/** Отключает вебхук, ставит триггер опроса раз в минуту и сразу обрабатывает очередь. */
function setupPolling() {
  console.log('deleteWebhook: ' + JSON.stringify(telegram_('deleteWebhook', {})));
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'poll')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('poll').timeBased().everyMinutes(1).create();
  console.log('Триггер poll: раз в минуту');
  poll();
  console.log('Очередь обработана');
}

/** Показывает состояние бота: вебхук, очередь, ошибки. */
function checkBot() {
  console.log(JSON.stringify(telegram_('getWebhookInfo', {}), null, 2));
  console.log('Триггеры: ' + ScriptApp.getProjectTriggers().map((t) => t.getHandlerFunction()).join(', '));
}
