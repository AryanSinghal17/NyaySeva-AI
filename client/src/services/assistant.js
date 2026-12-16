import { request } from './session.js';

export function sendQuestion(question, photo, chatId, signal, caseId) {
  let data = { message: question };
  if (photo) {
    data = new FormData();
    data.append('photo', photo);
    data.append('message', question);
    if (caseId) data.append('caseId', caseId);
  } else if (caseId) {
    data.caseId = caseId;
  }
  return request('/ai/chat', { method: 'POST', data, chatId, signal });
}

export function photoError(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return 'Choose one JPEG, PNG or WebP photo.';
  }
  if (file.size > 10 * 1024 * 1024) return 'Choose a photo up to 10 MB.';
  if (!file.size) return 'This file is empty. Choose a different photo.';
  return '';
}

const topics = [
  {
    pattern: /court|hearing|notice|summons|judg(e|ment)|tribunal/i,
    text: 'Start by finding the court name, case number and hearing date on the notice.\n\n1. Write down the date, time and location exactly as printed.\n2. Mark any instructions about what to bring.\n3. List anything unclear to ask a lawyer about.',
  },
  {
    pattern: /consumer|refund|seller|warranty|purchase|product|damaged|invoice|online order/i,
    text: 'Organise your refund request around what you bought, what went wrong and what you want the seller to do.\n\n1. Note the purchase date, amount and order number.\n2. Keep your receipt and any replies from the seller.\n3. Write a short timeline and the outcome you want.',
  },
  {
    pattern: /police|\bfir\b|lost (my )?phone|theft|stolen|fraud/i,
    text: 'A short incident summary can help you prepare for a conversation with the police.\n\n1. Describe when and where it happened.\n2. Separate facts you witnessed from anything you are unsure about.\n3. Keep a copy of the summary and any reference number.',
  },
];

export function sampleReply(question, photo, turns, selectedCase) {
  if (photo) {
    return 'Your photo is attached for this preview. Image analysis is available with the connected assistant. In this demo you can type a fictional excerpt or describe a legal issue.';
  }
  const last = turns.filter(turn => !turn.offTopic).slice(-8);
  const context = last.map(turn => turn.question).join(' ');
  const followUp = /\b(earlier|mentioned|what next|what should i do|amount|how much|my case|follow up|documents|the date|explain (it|this|that)|what (about|happens) (that|it|next))\b/i.test(question);
  const topic = topics.find(entry => entry.pattern.test(question));
  const related = /\b(laws?|lawyers?|legal|complaints?|rights?|bail|tenant|landlord|rent|divorce|contracts?|advocate|disputes?|property|agreements?|appeal|custody|petition)\b/i.test(question);
  if (!topic && !related && !(followUp && (last.length || selectedCase))) return null;

  if (followUp && !topic && /amount|how much|money|price/i.test(question)) {
    const amounts = context.match(/(?:₹|Rs\.?|INR)\s*\d[\d,]*(?:\.\d+)?|\d[\d,]*\s*rupees|(?<=paid |refund of )\d[\d,]*/gi);
    return amounts?.length ? 'You mentioned ' + amounts.at(-1) + ' in this conversation.' : 'I don’t see an earlier amount in this conversation.';
  }
  const previous = topics.find(entry => entry.pattern.test(context + ' ' + (selectedCase?.category || '')));
  const response = topic || (followUp ? previous : null);
  const intro = selectedCase ? 'For “' + selectedCase.title + '”\n\n' : '';
  return intro + (response?.text || 'For a first conversation with a lawyer, summarise what happened, when it happened and the outcome you want. Keep any notices or written agreements nearby. This sample assistant can also help organise a court notice, refund issue or police complaint.');
}
