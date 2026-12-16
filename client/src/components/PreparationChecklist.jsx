function PreparationChecklist({ item, onChecklistChange, disabled }) {
  const checklist = item.checklist || {};

  const tasks = [
    {
      key: 'details',
      label: 'Review case details',
    },
    {
      key: 'papers',
      label: 'Gather relevant papers',
    },
    {
      key: 'questions',
      label: 'Prepare questions',
    },
  ];

  const completed = tasks.filter(
    (task) => checklist[task.key]
  ).length;

  const percentage = Math.round(
    (completed / tasks.length) * 100
  );

  return (
    <div className="panel panel-body checklist">
      <h2>Preparation Checklist</h2>

      {tasks.map((task) => (
        <div key={task.key}>
          <label>
            <input
              type="checkbox"
              disabled={disabled}
              checked={checklist[task.key] || false}
              onChange={(e) =>
                onChecklistChange(task.key, e.target.checked)
              }
            />

            {task.label}
          </label>
        </div>
      ))}

      <p>
        {completed} of {tasks.length} completed
      </p>

      <progress
        value={percentage}
        max="100"
        aria-label="Preparation progress"
      />

      <span>{percentage}%</span>
    </div>
  );
}

export default PreparationChecklist;
