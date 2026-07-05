const STATUS_CONFIG = {
  pending: { label: 'Pending', className: 'pill pill-pending' },
  running: { label: 'Running', className: 'pill pill-running' },
  success: { label: 'Success', className: 'pill pill-success' },
  failed: { label: 'Failed', className: 'pill pill-failed' },
};

export default function StatusPill({ status }) {
  const config = STATUS_CONFIG[status] || { label: status, className: 'pill' };
  return <span className={config.className}>{config.label}</span>;
}
