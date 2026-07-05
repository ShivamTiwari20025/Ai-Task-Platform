// Signature element: a small pipeline visualizer showing the task's journey
// through pending -> running -> success/failed, mirroring the actual
// backend workflow (queued -> consumed -> processed).
const STEPS = ['pending', 'running', 'done'];

export default function PipelineTimeline({ status }) {
  const isFailed = status === 'failed';
  const activeIndex =
    status === 'pending' ? 0 : status === 'running' ? 1 : 2;

  return (
    <div className="pipeline">
      {STEPS.map((step, i) => {
        const reached = i <= activeIndex;
        const isFinal = i === 2;
        let dotClass = 'pipeline-dot';
        if (reached) {
          dotClass += isFinal ? (isFailed ? ' failed' : ' success') : ' active';
        }
        return (
          <div className="pipeline-step" key={step}>
            <div className={dotClass} />
            {i < STEPS.length - 1 && (
              <div className={`pipeline-line ${reached && i < activeIndex ? 'filled' : ''}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
