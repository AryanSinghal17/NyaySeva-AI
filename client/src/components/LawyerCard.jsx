import { MapPin, BriefcaseBusiness, Languages } from 'lucide-react';
import { specialtyNames } from '../data/sampleLawyers';

function LawyerCard({ lawyer, onChoose, disabled }) {
  const initials = lawyer.name.split(' ').map(word => word[0]).join('');
  return (
    <article className="panel lawyer" aria-labelledby={`lawyer-${lawyer._id}`}>
      <span className="avatar">{initials}</span>
      <h3 id={`lawyer-${lawyer._id}`}>Adv. {lawyer.name}</h3>
      <p>{lawyer.specialty === 'general' ? 'General Practice · All case types' : specialtyNames[lawyer.specialty]}</p>
      <div><MapPin /> {lawyer.city}</div>
      <div><BriefcaseBusiness /> {lawyer.experienceYears} years of experience</div>
      <div><Languages /> {lawyer.languages.join(', ')}</div>
      <section>
        <span>Consultation<strong>30 minutes</strong></span>
        <button className="btn primary" type="button" disabled={disabled} onClick={() => onChoose(lawyer)}>Choose a time</button>
      </section>
    </article>
  );
}

export default LawyerCard;
