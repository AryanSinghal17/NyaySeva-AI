import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

function HelpCard({ item }) {
  const Icon = item.icon;
  return (
    <Link className="panel help-card" to={`/cases?category=${item.category}`}>
      <span className={'icon-tile ' + item.category}><Icon /></span>
      <ArrowUpRight size={18} />
      <h3>{item.title}</h3>
      <p>{item.description}</p>
    </Link>
  );
}

export default HelpCard;
