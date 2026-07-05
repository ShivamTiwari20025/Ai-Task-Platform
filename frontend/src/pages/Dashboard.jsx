import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client from '../api/client';
import StatusPill from '../components/StatusPill';
import { useAuth } from '../context/AuthContext';

const OPERATIONS = [
  { value: 'uppercase', label: 'Uppercase' },
  { value: 'lowercase', label: 'Lowercase' },
  { value: 'reverse', label: 'Reverse string' },
  { value: 'word_count', label: 'Word count' },
];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [inputText, setInputText] = useState('');
  const [operationType, setOperationType] = useState('uppercase');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchTasks = useCallback(async () => {
    const { data } = await client.get('/tasks');
    setTasks(data.tasks);
  }, []);

  useEffect(() => {
    fetchTasks().finally(() => setLoading(false));
    // Poll every 3s so pending/running tasks visibly progress without a
    // manual refresh, without needing websockets for this assignment's scope.
    const interval = setInterval(fetchTasks, 3000);
    return () => clearInterval(interval);
  }, [fetchTasks]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await client.post('/tasks', { title, inputText, operationType });
      setTitle('');
      setInputText('');
      await fetchTasks();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create task.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <span className="brand">AI Task Platform</span>
        <div className="topbar-right">
          <span className="topbar-user">{user?.email}</span>
          <button className="btn-ghost" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard">
        <section className="card create-task-card">
          <h2>New task</h2>
          <form onSubmit={handleCreate} className="task-form">
            <label>
              Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            <label>
              Input text
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={4}
                required
              />
            </label>
            <label>
              Operation
              <select value={operationType} onChange={(e) => setOperationType(e.target.value)}>
                {OPERATIONS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
            </label>
            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Queuing…' : 'Run task'}
            </button>
          </form>
        </section>

        <section className="card task-list-card">
          <h2>Your tasks</h2>
          {loading ? (
            <p className="muted">Loading tasks…</p>
          ) : tasks.length === 0 ? (
            <p className="muted">No tasks yet. Create one to see it run here.</p>
          ) : (
            <table className="task-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Operation</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task._id}>
                    <td>{task.title}</td>
                    <td className="mono">{task.operationType}</td>
                    <td>
                      <StatusPill status={task.status} />
                    </td>
                    <td className="muted">{new Date(task.createdAt).toLocaleString()}</td>
                    <td>
                      <Link className="link" to={`/tasks/${task._id}`}>
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </div>
  );
}
