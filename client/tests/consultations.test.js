import test from 'node:test';
import assert from 'node:assert/strict';
import sampleLawyers from '../src/data/sampleLawyers.js';
import {
  createBooking,
  formatSlot,
  getAvailableSlots,
  getUpcoming,
  indiaDate,
  matchesSpecialty,
  slotTimes,
  withConsultations,
} from '../src/services/consultations.js';

const lawyer = sampleLawyers[0];
const now = Date.parse('2026-12-31T18:30:00Z');
const date = '2027-01-01';
const booking = createBooking(lawyer, 1, date, '10:00', now);
const cancelled = {
  ...booking,
  status: 'cancelled',
  cancelledAt: new Date(now + 1000).toISOString(),
};

test('Indian midnight and slot start are independent of the device time zone', () => {
  assert.equal(indiaDate(now - 1), '2026-12-31');
  assert.equal(indiaDate(now), date);
  assert.equal(booking.scheduledAt, '2027-01-01T04:30:00.000Z');
  const start = Date.parse(booking.scheduledAt);
  assert.deepEqual(getAvailableSlots(date, [], start), slotTimes.slice(1));
  assert.equal(formatSlot('14:00'), '2:00 PM');
  assert.equal(formatSlot('10:30'), '10:30 AM');
  assert.deepEqual(getUpcoming([booking], start), []);
});

test('invalid, past and fully booked days offer no slots', () => {
  const fullDay = slotTimes.map(time => createBooking(lawyer, 1, date, time, now));
  for (const day of ['', '2027-02-29', '2026-12-30', date]) {
    assert.deepEqual(getAvailableSlots(day, fullDay, now), []);
  }
});

test('the preview account cannot overlap appointments and cancellation frees the time', () => {
  const second = createBooking(sampleLawyers[1], 2, date, '14:00', now);
  assert.deepEqual(getAvailableSlots(date, [booking, second], now), ['10:30', '11:00', '11:30', '14:30']);
  assert.deepEqual(getAvailableSlots(date, [cancelled], now), slotTimes);
});

test('each filter offers one specialist and the generalist', () => {
  assert.equal(sampleLawyers.filter(item => matchesSpecialty(item, '')).length, 4);
  for (const category of ['court', 'consumer', 'fir']) {
    const matches = sampleLawyers.filter(item => matchesSpecialty(item, category));
    assert.deepEqual(matches.map(item => item.specialty), [category, 'general']);
  }
});

test('next booking changes without overwriting the saved case status', () => {
  const item = { id: 1, status: 'In Review' };
  const later = createBooking(lawyer, 1, date, '14:30', now);
  const bookings = [later, booking];
  const view = withConsultations(item, bookings, getUpcoming(bookings, now));
  assert.equal(view.nextConsultation, booking);
  assert.equal(view.stage, 'Consultation Booked');
  assert.equal(view.status, 'In Review');
  const afterCancel = withConsultations(item, [cancelled], getUpcoming([cancelled], now));
  assert.equal(afterCancel.stage, 'In Review');
  assert.equal(afterCancel.activity.length, 2);
  assert.match(afterCancel.activity[0].message, /cancelled/);
});

test('case progress prioritises review and resolved statuses, and separates cases', () => {
  for (const status of ['Needs Your Review', 'Closed', 'Completed']) {
    const view = withConsultations({ id: 1, status }, [booking], [booking]);
    assert.equal(view.stage, status);
  }
  const other = withConsultations({ id: 2, status: 'Submitted' }, [booking], [booking]);
  assert.equal(other.nextConsultation, undefined);
  assert.deepEqual(other.activity, []);
});
