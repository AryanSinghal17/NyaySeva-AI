import { request } from './session.js';

export const categoryNames = {
  court: 'Court Help',
  consumer: 'Consumer Help',
  fir: 'FIR & Police Help',
};

export const stageNames = {
  open: 'Submitted',
  draft_ready: 'Draft Ready',
  in_progress: 'In Review',
  needs_review: 'Needs Your Review',
  consultation_booked: 'Consultation Booked',
  completed: 'Completed',
  closed: 'Closed',
};

export function toCaseRow(item) {
  const stage = item.progress?.stage ?? item.status;

  return {
    ...item,
    id: item._id,
    categoryCode: item.category,
    category: categoryNames[item.category] || item.category,
    stage: stageNames[stage] || stage,
  };
}

function toTimeline(events = []) {
  return events.map((event, index) => ({
    id: `${event.at}-${index}`,
    date: event.at,
    message: event.message,
  }));
}

function toCaseDetails(item) {
  return {
    ...toCaseRow(item),
    activity: toTimeline(item.activity),
    nextConsultation: item.nextConsultation
      ? { ...item.nextConsultation, lawyer: item.lawyer }
      : null,
  };
}

export async function getMyCases(signal) {
  const result = await request('/cases', { signal });

  return result.cases.map(toCaseRow);
}

export async function createCase(caseData) {
  const result = await request('/cases', {
    method: 'POST',
    data: caseData,
  });

  return toCaseRow(result.case);
}

export async function getCaseById(id, signal) {
  const result = await request(`/cases/${encodeURIComponent(id)}`, { signal });
  return toCaseDetails(result.case);
}

export async function updateCase(id, changes) {
  const result = await request(`/cases/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    data: changes,
  });
  return toCaseDetails(result.case);
}

export async function deleteCase(id) {
  return request(`/cases/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function getCaseActivity(id, signal) {
  const result = await request(`/cases/${encodeURIComponent(id)}/activity`, { signal });
  return toTimeline(result.activity);
}

export function changedCaseFields(item, form) {
  const changes = {};
  for (const field of ['title', 'description', 'city', 'language']) {
    if (form[field] !== item[field]) changes[field] = form[field];
  }
  if (form.category !== item.categoryCode) changes.category = form.category;
  return changes;
}
