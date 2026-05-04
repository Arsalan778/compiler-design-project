// ============================================================
//  PARSER — Builds Abstract Syntax Tree (AST)
//  Fixed: self keyword, pass/break/continue consume,
//         blank line tolerance, elif chaining
// ============================================================

const { TOKEN_TYPES } = require('./lexer');

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos    = 0;
  }

  error(msg) {
    const tok = this.current();
    throw new Error(
      `[Parser Error] Line ${tok?.line || '?'}: ${msg} (got '${tok?.value}')`
    );
  }

  current()           { return this.tokens[this.pos]; }
  peek(offset = 1)    { return this.tokens[this.pos + offset]; }
  advance()           { return this.tokens[this.pos++]; }

  consume(type, value) {
    const tok = this.current();
    if (type !== undefined && tok.type !== type) {
      this.error(`Expected token type '${type}' but got '${tok.type}'`);
    }
    if (value !== undefined && tok.value !== value) {
      this.error(`Expected '${value}' but got '${tok.value}'`);
    }
    this.pos++;
    return tok;
  }

  skip(type) {
    while (
      this.pos < this.tokens.length &&
      this.current().type === type
    ) {
      this.pos++;
    }
  }

  // ── Entry Point ───────────────────────────────────────────
  parse() {
    const body = [];
    this.skip(TOKEN_TYPES.NEWLINE);
    while (this.current().type !== TOKEN_TYPES.EOF) {
      const stmt = this.parseStatement();
      if (stmt) body.push(stmt);
      this.skip(TOKEN_TYPES.NEWLINE);
    }
    return { type: 'Program', body };
  }

  // ── Block (indented body) ─────────────────────────────────
  parseBlock() {
    this.skip(TOKEN_TYPES.NEWLINE);
    this.consume(TOKEN_TYPES.INDENT);
    const body = [];
    this.skip(TOKEN_TYPES.NEWLINE);

    while (
      this.current().type !== TOKEN_TYPES.DEDENT &&
      this.current().type !== TOKEN_TYPES.EOF
    ) {
      const stmt = this.parseStatement();
      if (stmt) body.push(stmt);
      this.skip(TOKEN_TYPES.NEWLINE);
    }

    if (this.current().type === TOKEN_TYPES.DEDENT) {
      this.advance();
    }

    return body;
  }

  // ── Statements ────────────────────────────────────────────
  parseStatement() {
    const tok = this.current();

    // Skip stray newlines
    if (tok.type === TOKEN_TYPES.NEWLINE) {
      this.advance();
      return null;
    }

    if (tok.type === TOKEN_TYPES.KEYWORD) {
      switch (tok.value) {
        case 'if':       return this.parseIf();
        case 'while':    return this.parseWhile();
        case 'for':      return this.parseFor();
        case 'def':      return this.parseFunctionDef();
        case 'class':    return this.parseClassDef();
        case 'return':   return this.parseReturn();
        case 'print':    return this.parsePrint();
        case 'import':   return this.parseImport();
        case 'from':     return this.parseFromImport();

        case 'pass':
          this.consume(TOKEN_TYPES.KEYWORD, 'pass');
          return { type: 'Pass' };

        case 'break':
          this.consume(TOKEN_TYPES.KEYWORD, 'break');
          return { type: 'Break' };

        case 'continue':
          this.consume(TOKEN_TYPES.KEYWORD, 'continue');
          return { type: 'Continue' };
      }
    }

    return this.parseAssignmentOrExpr();
  }

  // ── If / Elif / Else ──────────────────────────────────────
  parseIf() {
    this.consume(TOKEN_TYPES.KEYWORD, 'if');
    const test       = this.parseExpression();
    this.consume(TOKEN_TYPES.COLON);
    const consequent = this.parseBlock();
    const alternate  = this.parseAlternate();
    return { type: 'IfStatement', test, consequent, alternate };
  }

  parseElif() {
    this.consume(TOKEN_TYPES.KEYWORD, 'elif');
    const test       = this.parseExpression();
    this.consume(TOKEN_TYPES.COLON);
    const consequent = this.parseBlock();
    const alternate  = this.parseAlternate();
    return { type: 'IfStatement', test, consequent, alternate };
  }

  // Shared: decides if elif / else follows
  parseAlternate() {
    this.skip(TOKEN_TYPES.NEWLINE);

    if (
      this.current().type === TOKEN_TYPES.KEYWORD &&
      this.current().value === 'elif'
    ) {
      return [this.parseElif()];
    }

    if (
      this.current().type === TOKEN_TYPES.KEYWORD &&
      this.current().value === 'else'
    ) {
      this.consume(TOKEN_TYPES.KEYWORD, 'else');
      this.consume(TOKEN_TYPES.COLON);
      return this.parseBlock();
    }

    return null;
  }

  // ── While ─────────────────────────────────────────────────
  parseWhile() {
    this.consume(TOKEN_TYPES.KEYWORD, 'while');
    const test = this.parseExpression();
    this.consume(TOKEN_TYPES.COLON);
    const body = this.parseBlock();
    return { type: 'WhileStatement', test, body };
  }

  // ── For ───────────────────────────────────────────────────
  parseFor() {
    this.consume(TOKEN_TYPES.KEYWORD, 'for');
    const variable = this.consume(TOKEN_TYPES.IDENT).value;
    this.consume(TOKEN_TYPES.KEYWORD, 'in');
    const iterable = this.parseExpression();
    this.consume(TOKEN_TYPES.COLON);
    const body = this.parseBlock();
    return { type: 'ForStatement', variable, iterable, body };
  }

  // ── Function Def ──────────────────────────────────────────
  parseFunctionDef() {
    this.consume(TOKEN_TYPES.KEYWORD, 'def');
    const name = this.consume(TOKEN_TYPES.IDENT).value;
    this.consume(TOKEN_TYPES.LPAREN);

    const params = [];
    while (
      this.current().type !== TOKEN_TYPES.RPAREN &&
      this.current().type !== TOKEN_TYPES.EOF
    ) {
      // Accept both IDENT and keyword 'self'
      if (
        this.current().type === TOKEN_TYPES.IDENT ||
        (this.current().type === TOKEN_TYPES.KEYWORD &&
          this.current().value === 'self')
      ) {
        params.push(this.advance().value);
      } else {
        this.error('Expected parameter name');
      }
      if (this.current().type === TOKEN_TYPES.COMMA) this.advance();
    }

    this.consume(TOKEN_TYPES.RPAREN);
    this.consume(TOKEN_TYPES.COLON);
    const body = this.parseBlock();
    return { type: 'FunctionDef', name, params, body };
  }

  // ── Class Def ─────────────────────────────────────────────
  parseClassDef() {
    this.consume(TOKEN_TYPES.KEYWORD, 'class');
    const name = this.consume(TOKEN_TYPES.IDENT).value;

    let superClass = null;
    if (this.current().type === TOKEN_TYPES.LPAREN) {
      this.advance();
      superClass = this.consume(TOKEN_TYPES.IDENT).value;
      this.consume(TOKEN_TYPES.RPAREN);
    }

    this.consume(TOKEN_TYPES.COLON);
    const body = this.parseBlock();
    return { type: 'ClassDef', name, superClass, body };
  }

  // ── Return ────────────────────────────────────────────────
  parseReturn() {
    this.consume(TOKEN_TYPES.KEYWORD, 'return');
    let value = null;
    if (
      this.current().type !== TOKEN_TYPES.NEWLINE &&
      this.current().type !== TOKEN_TYPES.DEDENT  &&
      this.current().type !== TOKEN_TYPES.EOF
    ) {
      value = this.parseExpression();
    }
    return { type: 'ReturnStatement', value };
  }

  // ── Print ─────────────────────────────────────────────────
  parsePrint() {
    this.consume(TOKEN_TYPES.KEYWORD, 'print');
    this.consume(TOKEN_TYPES.LPAREN);
    const args = this.parseArgList();
    this.consume(TOKEN_TYPES.RPAREN);
    return { type: 'PrintStatement', args };
  }

  // ── Import ────────────────────────────────────────────────
  parseImport() {
    this.consume(TOKEN_TYPES.KEYWORD, 'import');
    const name = this.consume(TOKEN_TYPES.IDENT).value;
    return { type: 'ImportStatement', name, from: null };
  }

  parseFromImport() {
    this.consume(TOKEN_TYPES.KEYWORD, 'from');
    const module = this.consume(TOKEN_TYPES.IDENT).value;
    this.consume(TOKEN_TYPES.KEYWORD, 'import');
    const name = this.consume(TOKEN_TYPES.IDENT).value;
    return { type: 'ImportStatement', name, from: module };
  }

  // ── Assignment or Expression Statement ───────────────────
  parseAssignmentOrExpr() {
    const expr = this.parseExpression();

    if (this.current().type === TOKEN_TYPES.ASSIGN) {
      this.advance();
      const value = this.parseExpression();
      if (
        expr.type !== 'Identifier'      &&
        expr.type !== 'MemberExpression' &&
        expr.type !== 'IndexExpression'
      ) {
        this.error('Invalid assignment target');
      }
      return { type: 'Assignment', target: expr, value };
    }

    return { type: 'ExpressionStatement', expression: expr };
  }

  // ── Expressions (precedence climbing) ────────────────────
  parseExpression() {
    return this.parseLogical();
  }

  parseLogical() {
    let left = this.parseComparison();
    while (
      this.current().type === TOKEN_TYPES.LOGICAL &&
      (this.current().value === 'and' || this.current().value === 'or')
    ) {
      const op    = this.advance().value;
      const right = this.parseComparison();
      left = { type: 'LogicalExpression', op, left, right };
    }
    return left;
  }

  parseComparison() {
    let left = this.parseAddSub();
    while (this.current().type === TOKEN_TYPES.COMPARISON) {
      const op    = this.advance().value;
      const right = this.parseAddSub();
      left = { type: 'BinaryExpression', op, left, right };
    }
    return left;
  }

  parseAddSub() {
    let left = this.parseMulDiv();
    while (
      this.current().type === TOKEN_TYPES.OP &&
      (this.current().value === '+' || this.current().value === '-')
    ) {
      const op    = this.advance().value;
      const right = this.parseMulDiv();
      left = { type: 'BinaryExpression', op, left, right };
    }
    return left;
  }

  parseMulDiv() {
    let left = this.parseUnary();
    while (
      this.current().type === TOKEN_TYPES.OP &&
      (this.current().value === '*' ||
       this.current().value === '/' ||
       this.current().value === '%')
    ) {
      const op    = this.advance().value;
      const right = this.parseUnary();
      left = { type: 'BinaryExpression', op, left, right };
    }
    return left;
  }

  parseUnary() {
    // not x  →  UnaryExpression
    if (
      this.current().type === TOKEN_TYPES.LOGICAL &&
      this.current().value === 'not'
    ) {
      this.advance();
      return { type: 'UnaryExpression', op: '!', operand: this.parseUnary() };
    }
    // -x
    if (
      this.current().type === TOKEN_TYPES.OP &&
      this.current().value === '-'
    ) {
      this.advance();
      return { type: 'UnaryExpression', op: '-', operand: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  // ── Postfix: calls, member access, indexing ───────────────
  parsePostfix() {
    let expr = this.parsePrimary();

    while (true) {
      // dot access / method call
      if (this.current().type === TOKEN_TYPES.DOT) {
        this.advance();
        const prop = this.consume(TOKEN_TYPES.IDENT).value;

        if (this.current().type === TOKEN_TYPES.LPAREN) {
          this.advance();
          const args = this.parseArgList();
          this.consume(TOKEN_TYPES.RPAREN);
          expr = { type: 'MethodCall', object: expr, method: prop, args };
        } else {
          expr = { type: 'MemberExpression', object: expr, property: prop };
        }
        continue;
      }

      // function call
      if (this.current().type === TOKEN_TYPES.LPAREN) {
        this.advance();
        const args = this.parseArgList();
        this.consume(TOKEN_TYPES.RPAREN);
        expr = { type: 'CallExpression', callee: expr, args };
        continue;
      }

      // index access
      if (this.current().type === TOKEN_TYPES.LBRACKET) {
        this.advance();
        const index = this.parseExpression();
        this.consume(TOKEN_TYPES.RBRACKET);
        expr = { type: 'IndexExpression', object: expr, index };
        continue;
      }

      break;
    }

    return expr;
  }

  // ── Argument list ─────────────────────────────────────────
  parseArgList() {
    const args = [];
    while (
      this.current().type !== TOKEN_TYPES.RPAREN &&
      this.current().type !== TOKEN_TYPES.EOF
    ) {
      args.push(this.parseExpression());
      if (this.current().type === TOKEN_TYPES.COMMA) this.advance();
    }
    return args;
  }

  // ── Primary ───────────────────────────────────────────────
  parsePrimary() {
    const tok = this.current();

    // Numbers
    if (tok.type === TOKEN_TYPES.NUMBER) {
      this.advance();
      return { type: 'Literal', value: tok.value };
    }

    // Strings
    if (tok.type === TOKEN_TYPES.STRING) {
      this.advance();
      return { type: 'Literal', value: tok.value, isString: true };
    }

    // Booleans
    if (tok.type === TOKEN_TYPES.BOOL) {
      this.advance();
      return { type: 'Literal', value: tok.value, isBool: true };
    }

    // None → null
    if (tok.type === TOKEN_TYPES.NONE) {
      this.advance();
      return { type: 'Literal', value: null, isNull: true };
    }

    // Regular identifiers
    if (tok.type === TOKEN_TYPES.IDENT) {
      this.advance();
      return { type: 'Identifier', name: tok.value };
    }

    // `self` — treat as identifier (maps to `this` in codegen)
    if (tok.type === TOKEN_TYPES.KEYWORD && tok.value === 'self') {
      this.advance();
      return { type: 'Identifier', name: 'self' };
    }

    // len(...)
    if (tok.type === TOKEN_TYPES.KEYWORD && tok.value === 'len') {
      this.advance();
      this.consume(TOKEN_TYPES.LPAREN);
      const arg = this.parseExpression();
      this.consume(TOKEN_TYPES.RPAREN);
      return { type: 'BuiltinCall', name: 'len', args: [arg] };
    }

    // range(...)
    if (tok.type === TOKEN_TYPES.KEYWORD && tok.value === 'range') {
      this.advance();
      this.consume(TOKEN_TYPES.LPAREN);
      const args = this.parseArgList();
      this.consume(TOKEN_TYPES.RPAREN);
      return { type: 'BuiltinCall', name: 'range', args };
    }

    // int(...) float(...) str(...) — treated as builtins
    if (
      tok.type === TOKEN_TYPES.KEYWORD &&
      ['int', 'float', 'str', 'abs', 'max', 'min',
       'round', 'sum', 'sorted', 'reversed',
       'enumerate', 'zip', 'type', 'input'].includes(tok.value)
    ) {
      const name = tok.value;
      this.advance();
      this.consume(TOKEN_TYPES.LPAREN);
      const args = this.parseArgList();
      this.consume(TOKEN_TYPES.RPAREN);
      return { type: 'BuiltinCall', name, args };
    }

    // List literal  [a, b, c]
    if (tok.type === TOKEN_TYPES.LBRACKET) {
      this.advance();
      const elements = [];
      while (
        this.current().type !== TOKEN_TYPES.RBRACKET &&
        this.current().type !== TOKEN_TYPES.EOF
      ) {
        elements.push(this.parseExpression());
        if (this.current().type === TOKEN_TYPES.COMMA) this.advance();
      }
      this.consume(TOKEN_TYPES.RBRACKET);
      return { type: 'ArrayLiteral', elements };
    }

    // Dict literal  {k: v, ...}
    if (tok.type === TOKEN_TYPES.LBRACE) {
      this.advance();
      const pairs = [];
      while (
        this.current().type !== TOKEN_TYPES.RBRACE &&
        this.current().type !== TOKEN_TYPES.EOF
      ) {
        const key = this.parseExpression();
        this.consume(TOKEN_TYPES.COLON);
        const value = this.parseExpression();
        pairs.push({ key, value });
        if (this.current().type === TOKEN_TYPES.COMMA) this.advance();
      }
      this.consume(TOKEN_TYPES.RBRACE);
      return { type: 'ObjectLiteral', pairs };
    }

    // Grouped expression  (expr)
    if (tok.type === TOKEN_TYPES.LPAREN) {
      this.advance();
      const expr = this.parseExpression();
      this.consume(TOKEN_TYPES.RPAREN);
      return expr;
    }

    this.error(`Unexpected token in expression`);
  }
}

module.exports = { Parser };