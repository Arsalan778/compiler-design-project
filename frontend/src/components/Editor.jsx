import { useRef } from 'react';

export default function Editor({ value, onChange }) {
  const textareaRef = useRef(null);

  // Safe highlight — same single-pass tokenizer approach
  const highlight = (code) => {
    const lines = code.split('\n');
    return lines.map(line => {
      const tokens = [];
      let i = 0;

      while (i < line.length) {
        // Comment
        if (line[i] === '#') {
          const rest = line.slice(i)
            .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
          tokens.push(`<span class="hl-comment">${rest}</span>`);
          break;
        }

        // String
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

        // Number
        if (/\d/.test(line[i]) && (i === 0 || /\W/.test(line[i - 1]))) {
          let j = i;
          while (j < line.length && /[\d.]/.test(line[j])) j++;
          tokens.push(`<span class="hl-number">${line.slice(i, j)}</span>`);
          i = j;
          continue;
        }

        // Word
        if (/[a-zA-Z_]/.test(line[i])) {
          let j = i;
          while (j < line.length && /[\w]/.test(line[j])) j++;
          const word = line.slice(i, j);
          const keywords = new Set([
            'def','class','if','elif','else','while','for','in',
            'return','print','import','from','as','pass','break',
            'continue','not','and','or','True','False','None',
            'range','len','self','super'
          ]);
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

        // Default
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

  const syncScroll = (e) => {
    const pre = e.target.previousSibling;
    if (pre) {
      pre.scrollTop  = e.target.scrollTop;
      pre.scrollLeft = e.target.scrollLeft;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end   = e.target.selectionEnd;
      const newVal = value.substring(0, start) + '    ' + value.substring(end);
      onChange(newVal);
      setTimeout(() => {
        e.target.selectionStart = e.target.selectionEnd = start + 4;
      }, 0);
    }
  };

  return (
    <div className="editor-wrapper">
      {/* Line numbers */}
      <div className="line-numbers">
        {value.split('\n').map((_, i) => (
          <div key={i} className="line-num">{i + 1}</div>
        ))}
      </div>

      <div className="editor-inner">
        {/* Syntax highlight overlay */}
        <pre
          className="highlight-layer"
          dangerouslySetInnerHTML={{ __html: highlight(value) + '\n' }}
          aria-hidden="true"
        />

        {/* Actual textarea */}
        <textarea
          ref={textareaRef}
          className="code-textarea"
          value={value}
          onChange={e => onChange(e.target.value)}
          onScroll={syncScroll}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          placeholder="# Write your Python-like code here..."
        />
      </div>
    </div>
  );
}