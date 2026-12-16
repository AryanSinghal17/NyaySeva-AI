import { Link } from 'react-router-dom';
import { formatAppointment, lawyerContactNotice } from '../services/consultations';
import DateTile from './DateTile';

function UpcomingConsultations({ upcoming, cases, onCancel, cancelling }) {
  return (
    <section className="panel upcoming" aria-labelledby="upcoming-title">
      <div className="panel-head">
        <div><h2 id="upcoming-title">Your upcoming consultations</h2>
          <p>All times are in India Standard Time (IST).</p>
        </div>
        <span className="badge">{upcoming.length} scheduled</span>
      </div>
      {!upcoming.length && <p className="panel-body">No upcoming consultations</p>}
      {upcoming.map(booking => {
        const relatedCase = booking.case || cases.find(item => String(item.id) === booking.caseId);
        return (
          <article className="appointment panel-body" key={booking._id}>
            <DateTile date={booking.scheduledAt} />
            <div>
              <h3>{booking.lawyer?.name ? 'Adv. ' + booking.lawyer.name : 'Lawyer unavailable'}</h3>
              <time dateTime={booking.scheduledAt}>{formatAppointment(booking.scheduledAt)}</time>
              <span> · {booking.durationMinutes} minutes</span>
              <p>{relatedCase ? <Link to={`/cases/${booking.caseId}`}>{relatedCase.title}</Link> : 'Case removed'}</p>
              {booking.lawyer && <p className="contact-note">{lawyerContactNotice}</p>}
            </div>
            <button className="btn danger" type="button" disabled={!!cancelling} onClick={() => onCancel(booking)}>
              {cancelling === booking._id ? 'Cancelling…' : 'Cancel consultation'}
            </button>
          </article>
        );
      })}
    </section>
  );
}

export default UpcomingConsultations;
