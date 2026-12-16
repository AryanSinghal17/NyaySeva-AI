import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Info } from 'lucide-react';
import LawyerCard from '../components/LawyerCard';
import BookingForm from '../components/BookingForm';
import UpcomingConsultations from '../components/UpcomingConsultations';
import sampleLawyers, { specialtyNames } from '../data/sampleLawyers';
import { useAccount } from '../context/useAccount';
import { live } from '../services/session';
import useApi from '../services/useApi';
import { getMyCases } from '../services/cases';
import {
  bookConsultation, cancelConsultation, createBooking, formatAppointment,
  getLawyers, getMyConsultations, getUpcoming, lawyerContactNotice, matchesSpecialty,
} from '../services/consultations';

function Consultations({ cases, upcoming, setBookings, now }) {
  const { endSession } = useAccount();
  const [searchParams] = useSearchParams();
  const [specialty, setSpecialty] = useState('');
  const [selectedLawyer, setSelectedLawyer] = useState(null);
  const [message, setMessage] = useState('');
  const [cancelling, setCancelling] = useState('');
  const [error, setError] = useState('');

  const directory = useApi(getLawyers);
  const bookings = useApi(getMyConsultations);
  const caseList = useApi(getMyCases);
  const myCases = live ? caseList.data || [] : cases;
  const appointments = live ? getUpcoming(bookings.data || [], now) : upcoming;
  const profiles = live ? directory.data || [] : sampleLawyers;
  const lawyers = profiles.filter(lawyer => matchesSpecialty(lawyer, specialty));
  const caseId = searchParams.get('caseId');
  const initialCase = myCases.find(item => String(item.id) === caseId);

  async function handleBooking({ caseId, date, time, bookedAt }) {
    const lawyer = selectedLawyer;
    const booking = live
      ? await bookConsultation({ lawyerId: lawyer._id, caseId, date, time })
      : createBooking(lawyer, caseId, date, time, bookedAt);

    if (live) bookings.reload();
    else setBookings(previous => [...previous, booking]);
    setSelectedLawyer(null);
    document.documentElement.scrollTop = 0;
    setMessage(lawyerContactNotice);
  }

  async function handleCancel(booking) {
    const name = booking.lawyer?.name ? 'with Adv. ' + booking.lawyer.name + ' ' : '';
    const date = formatAppointment(booking.scheduledAt);
    if (cancelling || !window.confirm(`Cancel your consultation ${name}on ${date}?`)) return;

    setMessage('');
    setError('');
    setCancelling(booking._id);
    try {
      if (live) {
        await cancelConsultation(booking._id);
        bookings.reload();
      } else {
        const now = Date.now();
        if (Date.parse(booking.scheduledAt) <= now) {
          setError('This appointment has already started.');
          return;
        }
        setBookings(previous => previous.map(item =>
          item._id === booking._id
            ? { ...item, status: 'cancelled', cancelledAt: new Date(now).toISOString() }
            : item
        ));
      }
      setMessage(`Cancelled the consultation ${name}on ${date}.`);
    } catch (err) {
      if (err.status === 401) return endSession('Please log in again.');
      if (err.status === 404 || err.status === 409) bookings.reload();
      setError(err.message);
    } finally {
      setCancelling('');
    }
  }

  if (selectedLawyer) {
    return (
      <BookingForm
        lawyer={selectedLawyer}
        cases={myCases}
        initialCaseId={initialCase ? caseId : ''}
        upcoming={appointments}
        now={now}
        onBook={handleBooking}
        onCancel={() => {
          setSelectedLawyer(null);
          if (live) {
            caseList.reload();
            directory.reload();
          }
        }}
      />
    );
  }

  return (
    <div>
      <div className="page-title">
        <div>
          <p className="eyebrow">Your legal companion</p>
          <h1>Consultations</h1>
          <p>Find a time to talk things through.</p>
        </div>
        <Link className="btn primary" to="/cases?new=1"><Plus /> New case</Link>
      </div>
      {message && <p className="info" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {bookings.loading ? <p role="status">Loading appointments…</p> : bookings.error ? (
        <p className="error" role="alert">
          {bookings.error.message} <button onClick={bookings.reload}>Retry</button>
        </p>
      ) : (
        <UpcomingConsultations
          upcoming={appointments}
          cases={myCases}
          cancelling={cancelling}
          onCancel={handleCancel}
        />
      )}

      <div className="specialties">
        <div>
          <h2>Find the right person to talk to</h2>
          <p>{initialCase ? 'Booking for ' + initialCase.title : 'Explore sample profiles by specialty.'}</p>
        </div>
        <select id="specialty" aria-label="Specialty" value={specialty}
          onChange={event => setSpecialty(event.target.value)}>
          <option value="">All specialties</option>
          {Object.entries(specialtyNames).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {directory.loading || caseList.loading ? <p role="status">Loading profiles and cases…</p>
        : directory.error || caseList.error ? (
          <p className="error" role="alert">
            {(directory.error || caseList.error).message}
            <button onClick={() => { directory.reload(); caseList.reload(); }}>Retry</button>
          </p>
        ) : !lawyers.length ? <p>No profiles available for this selection.</p> : (
          <div className="lawyer-grid">
            {lawyers.map(lawyer => (
              <LawyerCard key={lawyer._id} lawyer={lawyer} disabled={!!cancelling} onChoose={profile => {
                setMessage('');
                setError('');
                setSelectedLawyer(profile);
                document.documentElement.scrollTop = 0;
              }} />
            ))}
          </div>
        )}
      <p className="info"><Info size={17} /> {lawyerContactNotice}</p>
    </div>
  );
}

export default Consultations;
