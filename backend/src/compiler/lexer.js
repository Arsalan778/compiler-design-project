// ============================================================
//  LEXER — Fixed: blank line handling + indent tracking
// ============================================================

const TOKEN_TYPES = {
  NUMBER:     'NUMBER',
  STRING:     'STRING',
  IDENT:      'IDENT',
  KEYWORD:    'KEYWORD',
  OP:         'OP',
  ASSIGN:     'ASSIGN',
  LPAREN:     'LPAREN',
  RPAREN:     'RPAREN',
  LBRACKET:   'LBRACKET',
  RBRACKET:   'RBRACKET',
  LBRACE:     'LBRACE',
  RBRACE:     'RBRACE',
  COLON:      'COLON',
  COMMA:      'COMMA',
  NEWLINE:    'NEWLINE',
  INDENT:     'INDENT',
  DEDENT:     'DEDENT',
  BOOL:       'BOOL',
  NONE:       'NONE',
  EOF:        'EOF',
  DOT:        'DOT',
  COMPARISON: 'COMPARISON',
  LOGICAL:    'LOGICAL',
};

const KEYWORDS = new Set([
  'if', 'else', 'elif', 'while', 'for', 'in',
  'def', 'return', 'print', 'and', 'or', 'not',
  'True', 'False', 'None', 'pass', 'break', 'continue',
  'class', 'import', 'from', 'as', 'len', 'range',
]);

class Lexer {
  constructor(source) {
    this.source = source;
    this.pos = 0;
    this.line = 1;
    this.col  = 1;
    this.tokens = [];
    this.indentStack = [0];
  }

  error(msg) {
    throw new Error(`[Lexer Error] Line ${this.line}, Col ${this.col}: ${msg}`);
  }

  peek(offset = 0) {
    return this.source[this.pos + offset];
  }

  advance() {
    const ch = this.source[this.pos++];
    if (ch === '\n') { this.line++; this.col = 1; }
    else { this.col++; }
    return ch;
  }

  skipLineComment() {
    while (this.pos < this.source.length && this.peek() !== '\n') {
      this.advance();
    }
  }

  readString(quote) {
    this.advance(); // opening quote
    let str = '';
    while (this.pos < this.source.length && this.peek() !== quote) {
      if (this.peek() === '\\') {
        this.advance();
        const esc = this.advance();
        const map = { n: '\n', t: '\t', '\\': '\\', "'": "'", '"': '"' };
        str += map[esc] !== undefined ? map[esc] : esc;
      } else {
        str += this.advance();
      }
    }
    if (this.pos >= this.source.length) this.error('Unterminated string');
    this.advance(); // closing quote
    return str;
  }

  readNumber() {
    let num = '';
    let hasDot = false;
    while (this.pos < this.source.length && /[\d.]/.test(this.peek())) {
      if (this.peek() === '.') {
        if (hasDot) break;
        hasDot = true;
      }
      num += this.advance();
    }
    return parseFloat(num);
  }

  readIdent() {
    let id = '';
    while (this.pos < this.source.length && /[\w]/.test(this.peek())) {
      id += this.advance();
    }
    return id;
  }

  // ── KEY FIX: skip blank/comment-only lines, return indent of next real line
  skipBlankLinesAndCountIndent() {
    while (this.pos < this.source.length) {
      let spaces = 0;

      // Count leading spaces of this line
      while (this.peek() === ' ') { spaces++; this.advance(); }
      // Support tabs as 4 spaces
      while (this.peek() === '\t') { spaces += 4; this.advance(); }

      // Skip comment text on this line
      if (this.peek() === '#') {
        while (this.pos < this.source.length && this.peek() !== '\n') {
          this.advance();
        }
      }

      // If blank line (only whitespace / comment → newline), skip it
      if (this.peek() === '\n') {
        this.advance(); // consume the \n and try next line
        continue;
      }

      // Real content found — return its indent level
      return spaces;
    }

    // EOF: return 0 so all open blocks get DEDENT
    return 0;
  }

  handleIndentDedent(spaces) {
    const current = this.indentStack[this.indentStack.length - 1];
    if (spaces > current) {
      this.indentStack.push(spaces);
      this.tokens.push({ type: TOKEN_TYPES.INDENT, value: spaces, line: this.line });
    } else if (spaces < current) {
      while (spaces < this.indentStack[this.indentStack.length - 1]) {
        this.indentStack.pop();
        this.tokens.push({ type: TOKEN_TYPES.DEDENT, value: spaces, line: this.line });
      }
      if (spaces !== this.indentStack[this.indentStack.length - 1]) {
        this.error('Indentation mismatch');
      }
    }
  }

  tokenize() {
    this.pos = 0;
    this.line = 1;
    this.col  = 1;
    this.tokens = [];
    this.indentStack = [0];

    // Handle very first line's indentation
    {
      let spaces = 0;
      while (this.peek() === ' ') { spaces++; this.advance(); }
      this.handleIndentDedent(spaces);
    }

    while (this.pos < this.source.length) {
      const ch = this.peek();

      // Skip spaces (but NOT newlines)
      if (ch === ' ' || ch === '\t' || ch === '\r') {
        this.advance();
        continue;
      }

      // Comment
      if (ch === '#') {
        this.skipLineComment();
        continue;
      }

      // ── NEWLINE — core fix: skip blanks before measuring next indent ──
      if (ch === '\n') {
        this.tokens.push({ type: TOKEN_TYPES.NEWLINE, value: '\n', line: this.line });
        this.advance(); // consume \n

        if (this.pos >= this.source.length) break;

        // Skip blank/comment lines; get indent of next real line
        const spaces = this.skipBlankLinesAndCountIndent();

        if (this.pos >= this.source.length) break;

        this.handleIndentDedent(spaces);
        continue;
      }

      // String
      if (ch === '"' || ch === "'") {
        const str = this.readString(ch);
        this.tokens.push({ type: TOKEN_TYPES.STRING, value: str, line: this.line });
        continue;
      }

      // Number
      if (/\d/.test(ch)) {
        const num = this.readNumber();
        this.tokens.push({ type: TOKEN_TYPES.NUMBER, value: num, line: this.line });
        continue;
      }

      // Identifier / Keyword
      if (/[a-zA-Z_]/.test(ch)) {
        const id = this.readIdent();
        if (id === 'True' || id === 'False') {
          this.tokens.push({ type: TOKEN_TYPES.BOOL, value: id === 'True', line: this.line });
        } else if (id === 'None') {
          this.tokens.push({ type: TOKEN_TYPES.NONE, value: null, line: this.line });
        } else if (id === 'and' || id === 'or' || id === 'not') {
          this.tokens.push({ type: TOKEN_TYPES.LOGICAL, value: id, line: this.line });
        } else if (KEYWORDS.has(id)) {
          this.tokens.push({ type: TOKEN_TYPES.KEYWORD, value: id, line: this.line });
        } else {
          this.tokens.push({ type: TOKEN_TYPES.IDENT, value: id, line: this.line });
        }
        continue;
      }

      // Two-char comparisons
      if (ch === '=' && this.peek(1) === '=') {
        this.tokens.push({ type: TOKEN_TYPES.COMPARISON, value: '==', line: this.line });
        this.advance(); this.advance(); continue;
      }
      if (ch === '!' && this.peek(1) === '=') {
        this.tokens.push({ type: TOKEN_TYPES.COMPARISON, value: '!=', line: this.line });
        this.advance(); this.advance(); continue;
      }
      if ((ch === '<' || ch === '>') && this.peek(1) === '=') {
        this.tokens.push({ type: TOKEN_TYPES.COMPARISON, value: ch + '=', line: this.line });
        this.advance(); this.advance(); continue;
      }
      if (ch === '<' || ch === '>') {
        this.tokens.push({ type: TOKEN_TYPES.COMPARISON, value: ch, line: this.line });
        this.advance(); continue;
      }

      // Assignment
      if (ch === '=') {
        this.tokens.push({ type: TOKEN_TYPES.ASSIGN, value: '=', line: this.line });
        this.advance(); continue;
      }

      // Arithmetic operators
      if ('+-*/%'.includes(ch)) {
        this.tokens.push({ type: TOKEN_TYPES.OP, value: ch, line: this.line });
        this.advance(); continue;
      }

      // Punctuation
      const punctMap = {
        '(': TOKEN_TYPES.LPAREN,   ')': TOKEN_TYPES.RPAREN,
        '[': TOKEN_TYPES.LBRACKET, ']': TOKEN_TYPES.RBRACKET,
        '{': TOKEN_TYPES.LBRACE,   '}': TOKEN_TYPES.RBRACE,
        ':': TOKEN_TYPES.COLON,    ',': TOKEN_TYPES.COMMA,
        '.': TOKEN_TYPES.DOT,
      };
      if (punctMap[ch]) {
        this.tokens.push({ type: punctMap[ch], value: ch, line: this.line });
        this.advance(); continue;
      }

      this.error(`Unknown character: '${ch}'`);
    }

    // Emit remaining DEDENTs for open blocks
    while (this.indentStack.length > 1) {
      this.indentStack.pop();
      this.tokens.push({ type: TOKEN_TYPES.DEDENT, value: 0, line: this.line });
    }

    this.tokens.push({ type: TOKEN_TYPES.EOF, value: null, line: this.line });
    return this.tokens;
  }
}

module.exports = { Lexer, TOKEN_TYPES };