import { useState, useCallback } from 'react';
import Editor from './components/Editor';
import Output from './components/Output';
import Toolbar from './components/Toolbar';
import ErrorPanel from './components/ErrorPanel';
import ASTViewer from './components/ASTViewer';
import './index.css';

const SAMPLE_CODE = `# PyScript Transpiler Demo

def greet(name):
    message = "Hello, " + name
    return message

class Animal:
    def __init__(self, name, sound):
        self.name = name
        self.sound = sound

    def speak(self):
        print(self.name + " says " + self.sound)

dog = Animal("Rex", "Woof")
dog.speak()

numbers = [1, 2, 3, 4, 5]
total = 0

for n in range(len(numbers)):
    total = total + numbers[n]

print("Sum:", total)

if total > 10:
    print("Big number!")
elif total == 10:
    print("Exactly 10")
else:
    print("Small number")
`;

export default function App() {
  const [source, setSource]     = useState(SAMPLE_CODE);
  const [result, setResult]     = useState(null);
  const [logs, setLogs]         = useState([]);
  const [loading, setLoading]   = useState(false);
  const [activeTab, setActiveTab] = useState('output'); // 'output' | 'ast' | 'tokens'

  const API = import.meta.env.VITE_API_URL || '/api';

  const handleTranspile = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${API}/transpile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source }),
      });
      const data = await res.json();
      setResult(data);
      setLogs([]);
    } catch (e) {
      setResult({ success: false, error: 'Server unreachable' });
    } finally {
      setLoading(false);
    }
  }, [source]);

  const handleRun = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${API}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source }),
      });
      const data = await res.json();
      setResult(data);
      setLogs(data.logs || []);
      setActiveTab('output');
    } catch (e) {
      setResult({ success: false, error: 'Server unreachable' });
    } finally {
      setLoading(false);
    }
  }, [source]);

  const handleClear = () => {
    setSource('');
    setResult(null);
    setLogs([]);
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <span className="logo">⚡</span>
          <h1>PyScript <span>Transpiler</span></h1>
          <span className="badge">Python → JS</span>
        </div>
        <div className="header-meta">
          Hackathon Compiler Project · Built with Node.js + React
        </div>
      </header>

      <Toolbar
        onTranspile={handleTranspile}
        onRun={handleRun}
        onClear={handleClear}
        loading={loading}
      />

      <div className="workspace">
        {/* Input Panel */}
        <div className="panel panel-left">
          <div className="panel-header">
            <span className="lang-badge python">🐍 Python-like Input</span>
            <span className="line-count">{source.split('\n').length} lines</span>
          </div>
          <Editor value={source} onChange={setSource} language="python" />
        </div>

        {/* Output Panel */}
        <div className="panel panel-right">
          <div className="panel-header">
            <div className="tabs">
              {['output', 'ast', 'tokens'].map(tab => (
                <button
                  key={tab}
                  className={`tab ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab === 'output' ? '🟨 JS Output'
                    : tab === 'ast' ? '🌳 AST'
                    : '🔤 Tokens'}
                </button>
              ))}
            </div>
          </div>

          {result && !result.success && (
            <ErrorPanel message={result.error} />
          )}

          {activeTab === 'output' && (
            <Output
              code={result?.output || '// Click "Transpile" to compile'}
              logs={logs}
            />
          )}
          {activeTab === 'ast' && (
            <ASTViewer ast={result?.ast} />
          )}
          {activeTab === 'tokens' && (
            <div className="token-list">
              {result?.tokens?.map((t, i) => (
                <div key={i} className={`token token-${t.type.toLowerCase()}`}>
                  <span className="token-type">{t.type}</span>
                  <span className="token-value">
                    {t.value === null ? 'null'
                      : t.value === '\n' ? '↵'
                      : String(t.value)}
                  </span>
                </div>
              )) || <p className="placeholder">No tokens yet</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}