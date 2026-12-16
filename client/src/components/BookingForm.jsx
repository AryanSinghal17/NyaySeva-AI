import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccount } from '../context/useAccount';
import { live } from '../services/session';
import useApi from '../services/useApi';
import { formatSlot, getAvailableSlots, getLawyerSlots, indiaDate, lawyerContactNotice, slotTimes } from '../services/consultations';

function BookingForm({ lawyer, cases, initialCaseId, upcoming, now, onBook, onCancel }) {
  const { endSession } = useAccount();
  const [caseId, setCaseId] = useState(initialCaseId);
  const [date, setDate] = useState(() => indiaDate(now, 1));
  const [time, setTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const today = indiaDate(now);
  const validDate = !!date && date >= today;
  const fetchSlots = useCallback(signal => getLawyerSlots(lawyer._id, date, signal), [lawyer._id, date]);
  const slots = useApi(fetchSlots, live && validDate && cases.length > 0);
  const available = live
    ? (slots.data || []).filter(slot => Date.parse(date + 'T' + slot + ':00+05:30') > now)
    : getAvailableSlots(date, upcoming, now);
  const selectedCase = cases.find(item => String(item.id) === caseId);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    if (!selectedCase || !available.includes(time)) {
      setError('Choose a case and an available future time.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onBook({ caseId, date, time, bookedAt: now });
    } catch (err) {
      if (err.status === 401) return endSession('Please log in again.');
      setError(err.message);
      if (err.status === 409 || err.status === 400) {
        setTime('');
        slots.reload();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel form-panel">
      <p className="eyebrow">Consultations</p>
      <h1>Book a consultation</h1>
      <p>Adv. {lawyer.name} · 30 minutes · India Standard Time (IST)</p>

      {cases.length === 0 ? (
        <p><Link className="text-link" to="/cases?new=1">Create a case</Link> before booking a consultation.</p>
      ) : (
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="relatedCase">Related case</label>
            <select id="relatedCase" value={caseId} required disabled={saving}
              onChange={event => { setCaseId(event.target.value); setError(''); }}>
              <option value="">Choose a case</option>
              {cases.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="bookingDate">Consultation date</label>
            <input id="bookingDate" type="date" min={today} value={date} disabled={saving} required
              onChange={event => {
                setDate(event.target.value);
                setTime('');
                setError('');
              }}
            />
          </div>

          {slots.loading ? <p role="status">Checking available times…</p> : slots.error ? (
            <p role="alert" className="error">{slots.error.message}
              <button type="button" onClick={slots.reload}>Retry</button>
            </p>
          ) : (
            <fieldset className="slots" disabled={saving}>
              <legend>Choose a time (IST)</legend>
              {slotTimes.map(slot => {
                const isAvailable = available.includes(slot);
                return (
                  <div key={slot}>
                    <label>
                      <input
                        type="radio"
                        name="time"
                        value={slot}
                        disabled={!isAvailable}
                        checked={isAvailable && time === slot}
                        onChange={() => { setTime(slot); setError(''); }}
                      />
                      {formatSlot(slot)}{!isAvailable && ' — unavailable'}
                    </label>
                  </div>
                );
              })}
            </fieldset>
          )}
          {!slots.loading && !slots.error && !available.length && (
            <p role="status">No available times. Choose another date.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <p>{lawyerContactNotice}</p>
          <button className="btn primary" type="submit" disabled={saving || !selectedCase || !available.includes(time)}>
            {saving ? 'Booking…' : 'Confirm booking'}
          </button>
        </form>
      )}
      <button className="btn secondary full" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
    </section>
  );
}

export default BookingForm;
