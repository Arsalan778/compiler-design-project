import { useState } from 'react';

function ASTNode({ node, depth = 0 }) {
  const [expanded, setExpanded] = useState(depth < 3);
  if (!node || typeof node !== 'object') {
    return <span className="ast-primitive">{JSON.stringify(node)}</span>;
  }

  if (Array.isArray(node)) {
    return (
      <span className="ast-array">
        [{node.map((n, i) => <ASTNode key={i} node={n} depth={depth + 1} />)}]
      </span>
    );
  }

  const { type, ...rest } = node;
  const keys = Object.keys(rest);

  return (
    <div className="ast-node" style={{ marginLeft: depth * 12 }}>
      <span className="ast-toggle" onClick={() => setExpanded(!expanded)}>
        {expanded ? '▾' : '▸'}
      </span>
      <span className="ast-type">{type || 'Object'}</span>

      {expanded && (
        <div className="ast-children">
          {keys.map(k => (
            <div key={k} className="ast-prop">
              <span className="ast-key">{k}:</span>
              {' '}
              {typeof rest[k] === 'object' && rest[k] !== null
                ? <ASTNode node={rest[k]} depth={depth + 1} />
                : <span className="ast-primitive">{JSON.stringify(rest[k])}</span>
              }
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ASTViewer({ ast }) {
  if (!ast) return <p className="placeholder">📭 Transpile code to view the AST</p>;
  return (
    <div className="ast-viewer">
      <ASTNode node={ast} />
    </div>
  );
}