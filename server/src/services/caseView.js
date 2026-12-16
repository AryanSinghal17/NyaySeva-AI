const Consultation = require('../models/Consultation');
const { caseProgress, buildActivity } = require('./caseProgress');

// Fetch bookings in one query for a whole page, scoped to the case owner.
async function loadBookings(userId, caseIds, upcomingAfter) {
  if (!caseIds.length) return [];
  const filter = { user: userId, case: { $in: caseIds } };
  if (upcomingAfter) {
    filter.status = 'scheduled';
    filter.scheduledAt = { $gt: upcomingAfter };
  }
  return Consultation.find(filter)
    .select('case lawyer status scheduledAt durationMinutes createdAt updatedAt cancelledAt')
    .sort({ scheduledAt: 1, _id: 1 })
    .populate('lawyer', 'name specialty city')
    .lean();
}

function withProgress(item, booking) {
  const { changes, ...data } = item;
  return {
    ...data,
    progress: caseProgress(item, booking),
    lawyer: booking?.lawyer || null,
    nextConsultation: booking ? {
      _id: booking._id,
      scheduledAt: booking.scheduledAt,
      durationMinutes: booking.durationMinutes,
    } : null,
  };
}

async function listWithProgress(userId, cases, now = new Date()) {
  const bookings = await loadBookings(userId, cases.map(item => item._id), now);
  const upcoming = new Map();
  for (const booking of bookings) {
    const key = booking.case.toString();
    if (!upcoming.has(key)) upcoming.set(key, booking);
  }
  return cases.map(item => withProgress(item, upcoming.get(item._id.toString())));
}

async function caseDetail(item) {
  const bookings = await loadBookings(item.user, [item._id]);
  const now = new Date();
  const upcoming = bookings.find(b => b.status === 'scheduled' && b.scheduledAt > now);
  return { ...withProgress(item, upcoming), activity: buildActivity(item, bookings) };
}

module.exports = { withProgress, listWithProgress, caseDetail };
