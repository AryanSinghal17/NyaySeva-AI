const { randomUUID } = require('node:crypto');

const chats = new Map();

function findChat(req) {
  const chat = chats.get(req.get('X-Chat-Id'));

  if (!chat || chat.loginId !== req.loginId ||
      chat.userId !== req.user._id.toString()) {
    return null;
  }

  return chat;
}

function startChat(req) {
  const chat = {
    id: randomUUID(),
    loginId: req.loginId,
    userId: req.user._id.toString(),
    turns: [],
  };

  chats.set(chat.id, chat);
  const timeLeft = req.loginExpiresAt - Date.now();
  chat.timer = setTimeout(() => chats.delete(chat.id), timeLeft);
  chat.timer.unref();
  return chat;
}

function readChat(req, res) {
  const chat = findChat(req);
  res.set('Cache-Control', 'no-store');
  return res.json({
    success: true,
    turns: chat ? chat.turns : [],
    caseId: chat?.caseId || null,
    language: chat?.language || null,
    category: chat?.category || null,
  });
}

function remove(chat) {
  if (!chat) return;
  clearTimeout(chat.timer);
  chats.delete(chat.id);
}

function clearChat(req, res) {
  remove(findChat(req));
  return res.json({ success: true });
}

function clearLogin(loginId) {
  for (const chat of chats.values()) {
    if (chat.loginId === loginId) remove(chat);
  }
}

function clearCaseChats(userId, caseId) {
  for (const chat of chats.values()) {
    if (chat.userId === String(userId) && chat.caseId === String(caseId)) remove(chat);
  }
}

module.exports = { findChat, startChat, readChat, clearChat, clearLogin, clearCaseChats };
