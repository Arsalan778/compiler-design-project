export default function Toolbar({ onTranspile, onRun, onClear, loading }) {
  return (
    <div className="toolbar">
      <div className="toolbar-left">
        <button className="btn btn-primary" onClick={onTranspile} disabled={loading}>
          {loading ? '⏳ Compiling...' : '⚡ Transpile'}
        </button>
        <button className="btn btn-success" onClick={onRun} disabled={loading}>
          ▶ Run
        </button>
        <button className="btn btn-danger" onClick={onClear} disabled={loading}>
          🗑 Clear
        </button>
      </div>
      <div className="toolbar-right">
        <div className="pipeline">
          <span className="stage">Lexer</span>
          <span className="arrow">→</span>
          <span className="stage">Parser</span>
          <span className="arrow">→</span>
          <span className="stage">AST</span>
          <span className="arrow">→</span>
          <span className="stage">CodeGen</span>
          <span className="arrow">→</span>
          <span className="stage highlight">JavaScript</span>
        </div>
      </div>
    </div>
  );
}