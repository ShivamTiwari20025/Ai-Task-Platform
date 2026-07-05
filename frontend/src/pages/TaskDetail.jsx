import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import client from '../api/client';
import StatusPill from '../components/StatusPill';
import PipelineTimeline from '../components/PipelineTimeline';

export default function TaskDetail() {
  const { id } = useParams();
  const [task, setTask] = useState(null);
  const [error, setError] = useState('');

  const fetchTask = useCallback(async () => {
    try {
      const { data } = await client.get(`/tasks/${id}`);
      setTask(data.task);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load task.');
    }
  }, [id]);

  useEffect(() => {
    fetchTask();
    const interval = setInterval(fetchTask, 2000);
    return () => clearInterval(interval);
  }, [fetchTask]);

  if (error) return <div className="app-shell"><p className="form-error">{error}</p></div>;
  if (!task) return <div className="app-shell"><p className="muted">Loading…</p></div>;

  return (
    <div className="app-shell">
      <header className="topbar">
        <span className="brand">AI Task Platform</span>
        <Link className="link" to="/dashboard">
          ← Back to dashboard
        </Link>
      </header>

      <main className="dashboard single-column">
        <section className="card">
          <div className="task-detail-header">
            <div>
              <h2>{task.title}</h2>
              <p className="muted mono">{task.operationType}</p>
            </div>
            <StatusPill status={task.status} />
          </div>

          <PipelineTimeline status={task.status} />

          <div className="detail-grid">
            <div>
              <h3>Input</h3>
              <pre className="text-block">{task.inputText}</pre>
            </div>
            <div>
              <h3>Result</h3>
              <pre className="text-block">
                {task.result ?? (task.status === 'failed' ? task.errorMessage : '—')}
              </pre>
            </div>
          </div>

          <div>
            <h3>Execution logs</h3>
            <div className="logs">
              {task.logs.map((entry, i) => (
                <div className="log-line" key={i}>
                  <span className="log-timestamp">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                  <span>{entry.message}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
