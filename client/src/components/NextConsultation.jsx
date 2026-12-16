import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { formatAppointment, lawyerContactNotice } from '../services/consultations';
import DateTile from './DateTile';

function NextConsultation({ consultation, caseId }) {
  const destination = caseId ? `/consultations?caseId=${caseId}` : '/consultations';

  return (
    <section className="panel next">
      <div className="panel-head"><h2>Next Consultation</h2><CalendarDays size={19} /></div>
      <div className="panel-body">
        {consultation ? (
          <div className="appointment">
            <DateTile date={consultation.scheduledAt} />
            <div>
              <h3>{consultation.lawyer?.name ? 'Adv. ' + consultation.lawyer.name : 'Lawyer unavailable'}</h3>
              <time dateTime={consultation.scheduledAt}>{formatAppointment(consultation.scheduledAt)}</time>
              <p>{consultation.durationMinutes} minutes</p>
              {consultation.lawyer && <p className="contact-note">{lawyerContactNotice}</p>}
            </div>
          </div>
        ) : <p>No upcoming consultations</p>}
        <Link className="btn secondary full" to={destination}>
          {consultation ? 'View Appointment' : 'Book Consultation'} <ArrowRight />
        </Link>
      </div>
    </section>
  );
}

export default NextConsultation;
