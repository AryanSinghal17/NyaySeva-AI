import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import CaseRow from '../components/CaseRow';
import NewCaseForm from '../components/NewCaseForm';

import { getMyCases, createCase, categoryNames } from '../services/cases';
import { live } from '../services/session';
import useApi from '../services/useApi';
import { useAccount } from '../context/useAccount';

function Cases({ cases, setCases }) {
  const caseList = useApi(getMyCases);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();

  const { endSession } = useAccount();

  const requestedCategory = searchParams.get('category');

  const category = Object.hasOwn(categoryNames, requestedCategory)
    ? requestedCategory
    : '';

  async function handleCreate(newCase) {
    if (saving) return;

    try {
      setSaving(true);
      setError('');

      if (live) {
        const caseData = {
          title: newCase.title,
          description: newCase.description,
          category: newCase.category,
          city: newCase.city,
          language: newCase.language,
        };

        const savedCase = await createCase(caseData);

        caseList.replace([savedCase, ...caseList.data]);
      } else {
        const updatedCase = {
          ...newCase,
          category: categoryNames[newCase.category],
          activity: [
            {
              id: crypto.randomUUID(),
              message: 'Case created',
              date: new Date().toISOString(),
            },
          ],
        };

        setCases((previous) => [
          updatedCase,
          ...previous,
        ]);
      }

      setSearch('');
      setSearchParams({}, { replace: true });
    } catch (err) {
      if (err.status === 401) {
        endSession('Please log in again.');
        return;
      }

      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const allCases = live ? caseList.data || [] : cases;

  const filteredCases = allCases.filter((item) => {
    const matchesSearch = item.title
      .toLowerCase()
      .includes(search.trim().toLowerCase());

    const matchesCategory =
      category === '' ||
      item.category === categoryNames[category];

    return matchesSearch && matchesCategory;
  });

  const filters = category ? { category } : {};

  if (caseList.loading) {
    return <p className="loading">Loading your cases...</p>;
  }

  if (caseList.error) {
    return (
      <p className="error" role="alert">
        {caseList.error.message} <button onClick={caseList.reload}>Retry</button>
      </p>
    );
  }

  if (searchParams.get('new') === '1') {
    return (
      <div>
        {error && <p role="alert" className="error">{error}</p>}

        <NewCaseForm
          onCreate={handleCreate}
          onCancel={() => {
            setError('');
            setSearchParams(filters);
          }}
          initialCategory={category || 'court'}
          saving={saving}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="page-title">
        <div>
          <p className="eyebrow">Your legal companion</p>
          <h1>My Cases</h1>
          <p>
            Check progress, update details and prepare
            for your next step.
          </p>
        </div>

        <button
          className="btn primary"
          aria-label="+ New Case"
          onClick={() => {
            setError('');
            setSearchParams({ ...filters, new: '1' });
          }}
        >
          <Plus /> New case
        </button>
      </div>

      <section className="panel">
        <div className="filters">
          <div>
            <Search size={18} />

            <input
              type="search"
              placeholder="Search cases..."
              aria-label="Search cases"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            aria-label="Filter cases by category"
            value={category}
            onChange={(e) =>
              setSearchParams(
                e.target.value
                  ? { category: e.target.value }
                  : {}
              )
            }
          >
            <option value="">All Categories</option>

            {Object.entries(categoryNames).map(
              ([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              )
            )}
          </select>
        </div>

        {filteredCases.length === 0 && (
          <p className="panel-body">No cases found</p>
        )}

        {filteredCases.map((item) => (
          <CaseRow
            key={item.id}
            item={item}
          />
        ))}
      </section>
    </div>
  );
}

export default Cases;
