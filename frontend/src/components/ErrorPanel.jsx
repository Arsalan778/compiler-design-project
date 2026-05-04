export default function ErrorPanel({ message }) {
  return (
    <div className="error-panel">
      <span className="error-icon">❌</span>
      <div>
        <strong>Compilation Error</strong>
        <pre className="error-msg">{message}</pre>
      </div>
    </div>
  );
}