import { stageNames } from '../services/cases';

function CaseProgress({ item, onStatusChange, disabled }) {
  const steps = item.progress?.steps || Object.values(stageNames)
    .filter(label => label !== 'Draft Ready' || item.category === 'FIR & Police Help' || item.status === label)
    .map(label => ({ key: label, label, current: item.stage === label }));

  return (
    <div className="panel panel-body progress">
      <h2>Case Progress</h2>
      <ul>
        {steps.map(step => (
          <li key={step.key}>
            {step.current ? <strong>{step.label} (Current)</strong> : <span>{step.label}</span>}
          </li>
        ))}
      </ul>
      {item.stage === 'Consultation Booked' && (
        <p>Your saved status is {stageNames[item.status] || item.status}. Booking a consultation keeps it unchanged.</p>
      )}
      {item.progress?.nextStep && <p>{item.progress.nextStep}</p>}
      <label htmlFor="caseStatus">Update Status</label>
      <select
        id="caseStatus"
        value={item.status}
        disabled={disabled}
        onChange={event => onStatusChange(event.target.value)}
      >
        {steps.map(step => (
          <option
            key={step.key}
            value={step.key}
            disabled={step.key === 'consultation_booked' || step.key === 'Consultation Booked'}
          >
            {step.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default CaseProgress;
