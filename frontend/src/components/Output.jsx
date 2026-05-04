import { useState } from 'react';

export default function Output({ code, logs }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Safe highlight — processes tokens one pass, no regex overlap
  const highlightJS = (code) => {
    const lines = code.split('\n');
    return lines.map(line => {
      const tokens = [];
      let i = 0;

      while (i < line.length) {
        // Single-line comment
        if (line[i] === '/' && line[i + 1] === '/') {
          const rest = line.slice(i)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
          tokens.push(`<span class="hl-comment">${rest}</span>`);
          break;
        }

        // String (double or single quote)
        if (line[i] === '"' || line[i] === "'") {
          const quote = line[i];
          let j = i + 1;
          while (j < line.length && line[j] !== quote) {
            if (line[j] === '\\') j++;
            j++;
          }
          const str = line.slice(i, j + 1)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
          tokens.push(`<span class="hl-string">${str}</span>`);
          i = j + 1;
          continue;
        }

        // Template literal
        if (line[i] === '`') {
          let j = i + 1;
          while (j < line.length && line[j] !== '`') j++;
          const str = line.slice(i, j + 1)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
          tokens.push(`<span class="hl-string">${str}</span>`);
          i = j + 1;
          continue;
        }

        // Number
        if (/\d/.test(line[i]) && (i === 0 || /\W/.test(line[i - 1]))) {
          let j = i;
          while (j < line.length && /[\d.]/.test(line[j])) j++;
          tokens.push(`<span class="hl-number">${line.slice(i, j)}</span>`);
          i = j;
          continue;
        }

        // Word (keyword or function)
        if (/[a-zA-Z_$]/.test(line[i])) {
          let j = i;
          while (j < line.length && /[\w$]/.test(line[j])) j++;
          const word = line.slice(i, j);
          const keywords = new Set([
            'function','const','let','var','if','else','while','for',
            'of','in','return','class','extends','new','import','from',
            'true','false','null','undefined','typeof','instanceof',
            'try','catch','finally','throw','async','await','export',
            'default','switch','case','break','continue','Math',
            'Array','Object','console','this','super'
          ]);
          // Check if followed by '(' = function call
          const afterWord = line.slice(j).trimStart();
          if (keywords.has(word)) {
            tokens.push(`<span class="hl-keyword">${word}</span>`);
          } else if (afterWord.startsWith('(')) {
            tokens.push(`<span class="hl-function">${word}</span>`);
          } else {
            tokens.push(word);
          }
          i = j;
          continue;
        }

        // Default character
        const ch = line[i];
        tokens.push(
          ch === '&' ? '&amp;' :
          ch === '<' ? '&lt;'  :
          ch === '>' ? '&gt;'  : ch
        );
        i++;
      }

      return tokens.join('');
    }).join('\n');
  };

  return (
    <div className="output-panel">
      <div className="output-toolbar">
        <span className="output-label">Generated JavaScript</span>
        <button className="btn-copy" onClick={copy}>
          {copied ? '✅ Copied!' : '📋 Copy'}
        </button>
      </div>

      <div className="code-block">
        <pre dangerouslySetInnerHTML={{ __html: highlightJS(code) }} />
      </div>

      {logs.length > 0 && (
        <div className="console-panel">
          <div className="console-header">▶ Console Output</div>
          {logs.map((log, i) => (
            <div key={i} className="console-line">
              <span className="console-arrow">›</span> {log}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}