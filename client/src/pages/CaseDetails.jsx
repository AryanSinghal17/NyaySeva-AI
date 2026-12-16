import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import NewCaseForm from '../components/NewCaseForm';
import CaseProgress from '../components/CaseProgress';
import PreparationChecklist from '../components/PreparationChecklist';
import ActivityTimeline from '../components/ActivityTimeline';
import NextConsultation from '../components/NextConsultation';
import { useAccount } from '../context/useAccount';
import { live } from '../services/session';
import useApi from '../services/useApi';
import {
  categoryNames, changedCaseFields, deleteCase, getCaseActivity, getCaseById, updateCase,
} from '../services/cases';

export default function CaseDetails(props) {
  const { id } = useParams();
  return <CasePage key={id} id={id} {...props} />;
}

function CasePage({ id, cases, setCases }) {
  const navigate = useNavigate();
  const { endSession } = useAccount();
  const load = useCallback(signal => getCaseById(id, signal), [id]);
  const details = useApi(load);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);

  const item = live ? details.data : cases.find(entry => String(entry.id) === id);
  const back = <Link className="text-link" to="/cases"><ArrowLeft size={16} /> Back to My Cases</Link>;

  if (details.loading) return <p role="status" className="loading">Loading case details…</p>;

  if (!item) {
    return (
      <section className="panel panel-body stack">
        <h2 role="alert">{details.error?.message || 'Case not found'}</h2>
        <div className="actions">
          {back}
          {live && <button className="btn secondary" onClick={details.reload}>Try again</button>}
        </div>
      </section>
    );
  }

  const currentCategory = item.categoryCode || Object.keys(categoryNames).find(
    key => categoryNames[key] === item.category
  );

  async function run(action, task) {
    if (busy) return;
    setBusy(action);
    setError(null);
    try {
      await task();
    } catch (err) {
      if (err.status === 401) endSession('Your session expired. Please log in again.');
      else setError(err);
    } finally {
      setBusy('');
    }
  }

  function save(changes, message) {
    if (!Object.keys(changes).length) {
      setEditing(false);
      setError(null);
      return;
    }
    return run('save', async () => {
      if (live) {
        const saved = await updateCase(id, changes);
        details.replace(saved);
      } else {
        const event = { id: crypto.randomUUID(), date: new Date().toISOString(), message };
        setCases(previous => previous.map(entry => {
          if (entry.id !== item.id) return entry;
          const updated = { ...entry, ...changes };
          if (changes.category) updated.category = categoryNames[changes.category];
          if (changes.checklist) updated.checklist = { ...entry.checklist, ...changes.checklist };
          return { ...updated, activity: [event, ...(entry.activity || [])] };
        }));
      }
      setEditing(false);
    });
  }

  function handleUpdate(form) {
    const changes = changedCaseFields({ ...item, categoryCode: currentCategory }, form);
    return save(changes, 'Case details updated');
  }

  function handleDelete() {
    const warning = item.nextConsultation
      ? ' Your upcoming consultations will remain booked until you cancel them.'
      : '';
    if (!window.confirm(`Delete "${item.title}" permanently?${warning}`)) return;

    run('delete', async () => {
      if (live) await deleteCase(id);
      else setCases(previous => previous.filter(entry => entry.id !== item.id));
      navigate('/cases', { replace: true });
    });
  }

  function refreshActivity() {
    run('activity', async () => {
      const activity = await getCaseActivity(id);
      details.replace({ ...item, activity });
    });
  }

  function reload() {
    setEditing(false);
    setError(null);
    details.reload();
  }

  const notice = error && (
    <div role="alert" className="error">
      {error.message}
      {(error.status === 409 || error.status === 404) && (
        <button className="text-link" onClick={reload}>Reload latest case</button>
      )}
    </div>
  );

  if (editing) {
    return (
      <div className="stack">
        {notice}
        <NewCaseForm
          existingCase={item}
          initialCategory={currentCategory}
          saving={!!busy}
          onCreate={handleUpdate}
          onCancel={() => { setEditing(false); setError(null); }}
        />
      </div>
    );
  }

  return (
    <div className="case-details">
      {back}
      <div className="page-title">
        <div><h1>{item.title}</h1><p>{item.category} · {item.stage}</p></div>
        <div className="actions">
          <button className="btn secondary" disabled={!!busy} onClick={() => { setError(null); setEditing(true); }}>
            <Pencil /> Edit Case
          </button>
          <button className="btn danger" disabled={!!busy} onClick={handleDelete}>
            <Trash2 /> {busy === 'delete' ? 'Deleting…' : 'Delete Case'}
          </button>
        </div>
      </div>
      {notice}
      <div className="columns" aria-busy={!!busy}>
        <div className="stack">
          <section className="panel panel-body">
            <h2>Description</h2>
            <p className="description">{item.description || 'No description available'}</p>
            <p>City: {item.city || 'Not provided'} · Language: {item.language || 'Not provided'}</p>
          </section>
          <PreparationChecklist
            item={item}
            disabled={!!busy}
            onChecklistChange={(key, checked) =>
              save({ checklist: { [key]: checked } }, 'Preparation checklist updated')
            }
          />
          <ActivityTimeline
            item={item}
            onRefresh={live ? refreshActivity : undefined}
            busy={busy}
          />
        </div>
        <div className="stack">
          <CaseProgress
            item={item}
            disabled={!!busy}
            onStatusChange={status => save({ status }, 'Status changed to ' + status)}
          />
          <NextConsultation consultation={item.nextConsultation} caseId={item.id} />
        </div>
      </div>
    </div>
  );
}
