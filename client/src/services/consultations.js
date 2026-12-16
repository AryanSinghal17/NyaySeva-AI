import { request } from './session.js';
import sampleLawyers from '../data/sampleLawyers.js';

export const slotTimes = ['10:00', '10:30', '11:00', '11:30', '14:00', '14:30'];
export const lawyerContactNotice = 'Your lawyer will contact you at the scheduled time.';

const dayInMs = 24 * 60 * 60 * 1000;
const istOffsetInMs = 330 * 60 * 1000;

export function matchesSpecialty(lawyer, category) {
  return !category || lawyer.specialty === 'general' || lawyer.specialty === category;
}

const appointmentFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function indiaDate(now, daysAhead = 0) {
  const localTime = now + istOffsetInMs + daysAhead * dayInMs;
  return new Date(localTime).toISOString().slice(0, 10);
}

export function formatAppointment(scheduledAt) {
  return appointmentFormat.format(new Date(scheduledAt)) + ' IST';
}

export function formatSlot(time) {
  const [hour, minutes] = time.split(':');
  return `${Number(hour) % 12 || 12}:${minutes} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
}

function slotStart(date, time) {
  return new Date(`${date}T${time}:00+05:30`);
}

// In the preview all appointments belong to the same demo account.
export function getAvailableSlots(date, bookings, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];

  const midnight = slotStart(date, '00:00').getTime();
  if (Number.isNaN(midnight) || indiaDate(midnight) !== date) return [];

  return slotTimes.filter((time) => {
    const start = slotStart(date, time);
    if (start.getTime() <= now) return false;

    const scheduledAt = start.toISOString();
    const taken = bookings.some((booking) =>
      booking.status === 'scheduled' &&
      booking.scheduledAt === scheduledAt
    );

    return !taken;
  });
}

export function createBooking(lawyer, caseId, date, time, now) {
  return {
    _id: crypto.randomUUID(),
    lawyer,
    caseId: String(caseId),
    scheduledAt: slotStart(date, time).toISOString(),
    durationMinutes: 30,
    status: 'scheduled',
    createdAt: new Date(now).toISOString(),
  };
}

export function initialBookings() {
  const now = Date.now();
  return [createBooking(sampleLawyers[0], '1', indiaDate(now, 5), '10:30', now)];
}

export function getUpcoming(bookings, now) {
  return bookings
    .filter((booking) =>
      booking.status === 'scheduled' && Date.parse(booking.scheduledAt) > now
    )
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
}

export function withConsultations(item, bookings, upcoming) {
  const caseId = String(item.id);
  const nextConsultation = upcoming.find((booking) => booking.caseId === caseId);
  const keepStatus = ['Needs Your Review', 'Completed', 'Closed'].includes(item.status);
  const stage = nextConsultation && !keepStatus ? 'Consultation Booked' : item.status;

  const activity = [...(item.activity || [])];
  for (const booking of bookings) {
    if (booking.caseId !== caseId) continue;

    activity.push({
      id: booking._id,
      date: booking.createdAt,
      message: `Consultation booked with Adv. ${booking.lawyer.name}`,
    });

    if (booking.cancelledAt) {
      activity.push({
        id: booking._id + '-cancelled',
        date: booking.cancelledAt,
        message: `Consultation cancelled with Adv. ${booking.lawyer.name}`,
      });
    }
  }

  activity.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return { ...item, stage, nextConsultation, activity };
}

export async function getLawyers(signal) {
  const result = await request('/lawyers', { signal });
  return result.lawyers;
}

export async function getMyConsultations(signal) {
  const result = await request('/consultations', { signal });
  return result.consultations.map(booking => ({
    ...booking,
    caseId: booking.case?._id ?? null,
  }));
}

export async function getLawyerSlots(lawyerId, date, signal) {
  const query = new URLSearchParams({ lawyerId, date });
  const result = await request('/consultations/available-slots?' + query, { signal });
  return result.availableSlots;
}

export async function bookConsultation({ lawyerId, caseId, date, time }) {
  const result = await request('/consultations', {
    method: 'POST',
    data: { lawyerId, caseId, date, time },
  });
  return result.consultation;
}

export async function cancelConsultation(id) {
  const result = await request(`/consultations/${encodeURIComponent(id)}/cancel`, {
    method: 'PATCH',
  });
  return result.consultation;
}
