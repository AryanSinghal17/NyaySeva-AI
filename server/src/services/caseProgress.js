// Stored status and booking details have different lifetimes. Combine them on read.
const labels = {
  open: 'Submitted',
  draft_ready: 'Draft ready',
  in_progress: 'In review',
  needs_review: 'Needs your review',
  consultation_booked: 'Consultation booked',
  completed: 'Completed',
  closed: 'Closed',
};

const savedStatuses = Object.keys(labels).filter(key => key !== 'consultation_booked');
const resolvedStatuses = ['completed', 'closed'];
const checklistKeys = ['details', 'papers', 'questions'];

function nextStepFor(item, booking) {
  if (resolvedStatuses.includes(item.status)) return null;
  if (item.status === 'needs_review') return 'Review your case details and update anything that has changed.';
  if (booking) {
    if (!item.checklist?.papers) return 'Gather your papers for the consultation.';
    if (!item.checklist?.questions) return 'Write down your questions for the consultation.';
    return 'Check the time of your upcoming consultation.';
  }
  if (item.status === 'draft_ready') return 'Review your complaint draft.';
  if (!item.checklist?.details) return 'Check the details of your case.';
  if (!item.checklist?.papers) return 'Gather the papers and messages related to this case.';
  if (!item.checklist?.questions) return 'Write down your questions.';
  return 'Choose a consultation time if you need help.';
}

function caseProgress(item, booking) {
  const needsAttention = item.status === 'needs_review';
  const showBooking = booking && !needsAttention && !resolvedStatuses.includes(item.status);
  const stage = showBooking ? 'consultation_booked' : item.status;
  const steps = Object.keys(labels)
    .filter(key => key !== 'draft_ready' || item.category === 'fir')
    .map(key => ({ key, label: labels[key], current: key === stage }));

  return {
    stage,
    label: labels[stage],
    steps,
    needsAttention,
    nextStep: nextStepFor(item, booking),
  };
}

// Accept the UI names while preserving older API clients and stored records.
function normalizeStatus(status) {
  if (status === 'submitted') return 'open';
  if (status === 'in_review') return 'in_progress';
  if (status === 'needs_your_review') return 'needs_review';
  return status;
}

function buildActivity(item, bookings) {
  const events = [];
  if (item.createdAt) events.push({ type: 'created', at: item.createdAt, message: 'Case created' });
  for (const change of item.changes || []) {
    events.push({
      ...change,
      message: change.type === 'status_changed'
        ? 'Status changed from ' + labels[change.fromStatus] + ' to ' + labels[change.toStatus]
        : change.type === 'checklist_updated' ? 'Preparation checklist updated' : 'Case details updated',
    });
  }

  // A booking and a cancellation each have their own date. Reuse the booking
  // record so failed or duplicate requests can never add a case event.
  for (const booking of bookings) {
    const name = booking.lawyer?.name ? ' with ' + booking.lawyer.name : '';
    const info = { consultationId: booking._id, scheduledAt: booking.scheduledAt };
    if (booking.createdAt) {
      events.push({ ...info, type: 'consultation_booked', at: booking.createdAt,
        message: 'Consultation booked' + name });
    }
    const cancelledAt = booking.cancelledAt || booking.updatedAt;
    if (booking.status === 'cancelled' && cancelledAt) {
      events.push({ ...info, type: 'consultation_cancelled', at: cancelledAt,
        message: 'Consultation cancelled' + name });
    }
  }
  return events.sort((a, b) => b.at - a.at);
}

module.exports = {
  savedStatuses, resolvedStatuses, checklistKeys, normalizeStatus, caseProgress, buildActivity,
};
