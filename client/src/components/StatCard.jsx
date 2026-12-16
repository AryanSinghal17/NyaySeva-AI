function StatCard({ title, count, icon: Icon, note }) {
  return (
    <div className="panel stat">
      <div>
        <h3>{title}</h3>
        <strong>{String(count).padStart(2, '0')}</strong>
        <p>{note}</p>
      </div>
      <span className="icon-tile"><Icon /></span>
    </div>
  );
}

export default StatCard;
