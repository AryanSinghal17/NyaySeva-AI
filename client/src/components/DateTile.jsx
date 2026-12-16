const options = { timeZone: 'Asia/Kolkata' };

export default function DateTile({ date }) {
  const start = new Date(date);
  return (
    <div className="date-tile" aria-hidden="true">
      <b>{start.toLocaleDateString('en-IN', { ...options, day: '2-digit' })}</b>
      {start.toLocaleDateString('en-IN', { ...options, month: 'short' })}
    </div>
  );
}
