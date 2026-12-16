const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

function ActivityTimeline({ item, onRefresh, busy }) {
  const activities = item.activity || [];

  return (
    <section className="panel panel-body timeline" aria-labelledby="activity-title">
      <div className="activity-head">
        <h2 id="activity-title">Case Activity</h2>
        {onRefresh && (
          <button className="text-link" disabled={!!busy} onClick={onRefresh}>
            {busy === 'activity' ? 'Refreshing…' : 'Refresh activity'}
          </button>
        )}
      </div>

      {activities.length === 0 ? (
        <p>No activity yet</p>
      ) : (
        <ol aria-live="polite">
          {activities.map((activity) => (
            <li key={activity.id}>
              <strong>{activity.message}</strong>
              <br />
              <time dateTime={activity.date}>
                {dateFormat.format(new Date(activity.date))} IST
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default ActivityTimeline;
