const aiService = require('../services/aiService');
const { findChat, startChat } = require('../services/chatMemory');
const Case = require('../models/case');
const RevokedLogin = require('../models/RevokedLogin');
const mongoose = require('mongoose');

const redirect = 'Please ask a question related to law.';
const languages = new Map([['en', 'English'], ['English', 'English'], ['hi', 'Hindi'], ['Hindi', 'Hindi']]);

async function chatWithAI(req, res) {
  try {
    res.set('Cache-Control', 'no-store');

    if (!req.loginId || !Number.isFinite(req.loginExpiresAt)) {
      return res.status(401).json({ success: false, message: 'Please log in again.' });
    }

    const photo = req.file;
    const message = req.body?.message ?? '';

    if (typeof message !== 'string' || message.length > 2000 ||
        (!photo && !message.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Send a question of up to 2,000 characters or a photo.',
      });
    }

    const question = message.trim() || 'Explain this photo if it is a legal document.';
    const chat = findChat(req);
    const { caseId, language, category } = req.body || {};
    if (caseId !== undefined && !mongoose.isObjectIdOrHexString(caseId)) {
      return res.status(400).json({ success: false, message: 'Invalid case ID.' });
    }
    if (language !== undefined && !languages.has(language)) {
      return res.status(400).json({ success: false, message: 'Choose English or Hindi.' });
    }
    if (category !== undefined && !['court', 'consumer', 'fir'].includes(category)) {
      return res.status(400).json({ success: false, message: 'Choose a valid help category.' });
    }
    if (chat && caseId && chat.caseId !== caseId.toLowerCase()) {
      return res.status(409).json({ success: false, message: 'Start a new chat to change cases.' });
    }

    // Only include case information after the user selects a case. Read it again
    // on follow-ups so the owner and the latest details are always checked.
    const selectedId = caseId?.toLowerCase() || chat?.caseId;
    let caseContext;
    if (selectedId) {
      caseContext = await Case.findOne({ _id: selectedId, user: req.user._id })
        .select('title description category city status language -_id')
        .lean();
      if (!caseContext) {
        return res.status(404).json({ success: false, message: 'Case not found.' });
      }
    }

    const replyLanguage = languages.get(language) || chat?.language || caseContext?.language;
    const helpCategory = caseContext?.category || category || chat?.category;
    const history = chat ? chat.turns : [];
    const input = JSON.stringify({ history, question, category: helpCategory, caseContext });

    let result;
    if (photo) {
      result = await aiService.askGemini(input, photo, replyLanguage);
    } else {
      result = await aiService.askGroq(input, replyLanguage);
    }

    if (res.destroyed) return;
    if (Date.now() >= req.loginExpiresAt || await RevokedLogin.exists({ _id: req.loginId })) {
      return res.status(401).json({ success: false, message: 'Please log in again.' });
    }
    if (typeof result?.isLegal !== 'boolean') throw new Error('Invalid AI response');
    if (!result.isLegal) {
      const reply = replyLanguage === 'Hindi' ? 'कृपया कानून से जुड़ा सवाल पूछें।' : redirect;
      return res.json({ success: true, chatId: chat?.id || null, reply });
    }

    if (typeof result.answer !== 'string' || !result.answer.trim()) {
      throw new Error('Empty answer');
    }

    const current = chat || startChat(req);
    current.caseId = selectedId;
    current.language = replyLanguage;
    current.category = helpCategory;
    const reply = result.answer.trim();
    current.turns.push({ question, reply });
    if (current.turns.length > 8) current.turns.shift();

    return res.json({
      success: true, chatId: current.id, reply,
      caseId: current.caseId || null, language: current.language || null,
      category: current.category || null,
    });
  } catch (error) {
    console.error('AI request failed', error.name, error.status);
    if (error.status === 429) {
      return res.status(503).json({ success: false, message: 'AI is busy. Please try again later.' });
    }
    if (error.name === 'APIConnectionTimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({ success: false, message: 'AI took too long. Please try again.' });
    }
    return res.status(502).json({
      success: false,
      message: 'Could not get an AI reply. Please try again.',
    });
  }
}

module.exports = { chatWithAI };
