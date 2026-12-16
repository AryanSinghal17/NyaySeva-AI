import { Link } from 'react-router-dom';
import { ChevronRight, Landmark, Shield, ShoppingBag } from 'lucide-react';

function CaseRow({ item }) {
  const category = item.category === 'Court Help' ? 'court' : item.category === 'Consumer Help' ? 'consumer' : 'fir';
  const Icon = { court: Landmark, consumer: ShoppingBag, fir: Shield }[category];
  const badge = item.stage === 'Needs Your Review' ? 'amber' : item.stage === 'Draft Ready' ? 'blue' : '';

  const updated = item.updatedAt && new Date(item.updatedAt).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', dateStyle: 'medium',
  });

  return (
    <Link className="case-row" to={`/cases/${item.id}`}>
      <span className={'icon-tile ' + category}><Icon /></span>
      <div>
        <h3>{item.title}</h3>
        <p>
          NS-{String(item.id).slice(-6).padStart(4, '0').toUpperCase()} · {item.category}
          {updated && <time dateTime={item.updatedAt}> · Updated {updated}</time>}
        </p>
      </div>
      <span className={'badge ' + badge}>{item.stage}</span>
      <ChevronRight size={17} />
    </Link>
  );
}

export default CaseRow;
