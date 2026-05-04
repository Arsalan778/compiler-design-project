// ============================================================
//  CODE GENERATOR — Fixed: self→this, member assignment,
//  scope-aware let/reassign
// ============================================================

class CodeGen {
  constructor() {
    this.indentLevel = 0;
    this.output = [];
    // Track declared variables per scope to avoid duplicate `let`
    this.scopeStack = [new Set()];
  }

  indent() { return '  '.repeat(this.indentLevel); }
  emit(line) { this.output.push(this.indent() + line); }

  // Scope helpers
  pushScope()  { this.scopeStack.push(new Set()); }
  popScope()   { this.scopeStack.pop(); }

  isDeclared(name) {
    for (let i = this.scopeStack.length - 1; i >= 0; i--) {
      if (this.scopeStack[i].has(name)) return true;
    }
    return false;
  }

  declare(name) {
    this.scopeStack[this.scopeStack.length - 1].add(name);
  }

  // ── Entry Point ──────────────────────────────────────────
  generate(ast) {
    this.output      = [];
    this.indentLevel = 0;
    this.scopeStack  = [new Set()];
    this.genProgram(ast);
    return this.output.join('\n');
  }

  genProgram(node) {
    for (const stmt of node.body) {
      this.genStatement(stmt);
    }
  }

  // ── Statements ───────────────────────────────────────────
  genStatement(node) {
    switch (node.type) {
      case 'Assignment':          return this.genAssignment(node);
      case 'IfStatement':         return this.genIf(node);
      case 'WhileStatement':      return this.genWhile(node);
      case 'ForStatement':        return this.genFor(node);
      case 'FunctionDef':         return this.genFunctionDef(node);
      case 'ClassDef':            return this.genClassDef(node);
      case 'ReturnStatement':     return this.genReturn(node);
      case 'PrintStatement':      return this.genPrint(node);
      case 'ExpressionStatement': return this.emit(this.genExpr(node.expression) + ';');
      case 'ImportStatement':     return this.genImport(node);
      case 'Pass':                return this.emit('// pass');
      case 'Break':               return this.emit('break;');
      case 'Continue':            return this.emit('continue;');
      default: this.emit(`/* Unknown node: ${node.type} */`);
    }
  }

  genAssignment(node) {
    const value  = this.genExpr(node.value);
    const target = node.target;

    // self.x = y  →  this.x = y  (inside class methods, no let)
    if (
      target.type === 'MemberExpression' &&
      target.object.type === 'Identifier' &&
      target.object.name === 'self'
    ) {
      const prop = target.property;
      this.emit(`this.${prop} = ${value};`);
      return;
    }

    // obj.prop = y  →  obj.prop = y  (no let)
    if (target.type === 'MemberExpression') {
      const obj  = this.genExpr(target.object);
      const prop = target.property;
      this.emit(`${obj}.${prop} = ${value};`);
      return;
    }

    // arr[i] = y  →  arr[i] = y  (no let)
    if (target.type === 'IndexExpression') {
      const obj = this.genExpr(target.object);
      const idx = this.genExpr(target.index);
      this.emit(`${obj}[${idx}] = ${value};`);
      return;
    }

    // Simple variable
    const name = target.name;
    if (this.isDeclared(name)) {
      // Reassignment — no `let`
      this.emit(`${name} = ${value};`);
    } else {
      // First declaration — use `let`
      this.declare(name);
      this.emit(`let ${name} = ${value};`);
    }
  }

  genIf(node) {
    const test = this.genExpr(node.test);
    this.emit(`if (${test}) {`);
    this.indentLevel++;
    this.pushScope();
    for (const s of node.consequent) this.genStatement(s);
    this.popScope();
    this.indentLevel--;

    if (node.alternate && node.alternate.length > 0) {
      // elif  →  else if
      if (node.alternate.length === 1 && node.alternate[0].type === 'IfStatement') {
        this.emit('} else ');
        // Inline the else-if (remove the trailing newline)
        const saved = this.indentLevel;
        this.indentLevel = 0;
        const prev = this.output.pop(); // remove the `} else ` line
        // Re-emit as inline
        this.indentLevel = saved;
        this.output.push(this.indent() + '} else ' + this.genIfInline(node.alternate[0]));
      } else {
        this.emit('} else {');
        this.indentLevel++;
        this.pushScope();
        for (const s of node.alternate) this.genStatement(s);
        this.popScope();
        this.indentLevel--;
        this.emit('}');
      }
    } else {
      this.emit('}');
    }
  }

  // Helper to emit elif as `if (...) { ... }` on same line as `else`
  genIfInline(node) {
    const test = this.genExpr(node.test);
    const lines = [];
    lines.push(`if (${test}) {`);

    this.indentLevel++;
    this.pushScope();
    const savedOutput = this.output;
    this.output = [];
    for (const s of node.consequent) this.genStatement(s);
    const innerLines = this.output;
    this.output = savedOutput;
    this.popScope();
    this.indentLevel--;

    for (const l of innerLines) this.emit(l.trim() === '' ? '' : l);

    if (node.alternate && node.alternate.length > 0) {
      if (node.alternate.length === 1 && node.alternate[0].type === 'IfStatement') {
        this.emit('} else ' + this.genIfInline(node.alternate[0]));
      } else {
        this.emit('} else {');
        this.indentLevel++;
        this.pushScope();
        for (const s of node.alternate) this.genStatement(s);
        this.popScope();
        this.indentLevel--;
        this.emit('}');
      }
    } else {
      this.emit('}');
    }

    return lines[0]; // return the first line for inline use
  }

  genWhile(node) {
    const test = this.genExpr(node.test);
    this.emit(`while (${test}) {`);
    this.indentLevel++;
    this.pushScope();
    for (const s of node.body) this.genStatement(s);
    this.popScope();
    this.indentLevel--;
    this.emit('}');
  }

  genFor(node) {
    const iter = node.iterable;

    if (iter.type === 'BuiltinCall' && iter.name === 'range') {
      const args = iter.args;
      let start, end, step;
      if (args.length === 1) {
        start = '0';
        end   = this.genExpr(args[0]);
        step  = '1';
      } else if (args.length === 2) {
        start = this.genExpr(args[0]);
        end   = this.genExpr(args[1]);
        step  = '1';
      } else {
        start = this.genExpr(args[0]);
        end   = this.genExpr(args[1]);
        step  = this.genExpr(args[2]);
      }
      this.emit(
        `for (let ${node.variable} = ${start}; ${node.variable} < ${end}; ${node.variable} += ${step}) {`
      );
    } else {
      this.emit(`for (const ${node.variable} of ${this.genExpr(iter)}) {`);
    }

    this.indentLevel++;
    this.pushScope();
    this.declare(node.variable); // loop var is declared
    for (const s of node.body) this.genStatement(s);
    this.popScope();
    this.indentLevel--;
    this.emit('}');
  }

  genFunctionDef(node) {
    const params = node.params
      .filter(p => p !== 'self')
      .join(', ');

    this.emit(`function ${node.name}(${params}) {`);
    this.indentLevel++;
    this.pushScope();

    // Declare params so they don't get re-declared with `let`
    node.params.forEach(p => { if (p !== 'self') this.declare(p); });

    for (const s of node.body) this.genStatement(s);

    this.popScope();
    this.indentLevel--;
    this.emit('}');
  }

  genClassDef(node) {
    const ext = node.superClass ? ` extends ${node.superClass}` : '';
    this.emit(`class ${node.name}${ext} {`);
    this.indentLevel++;

    for (const member of node.body) {
      if (member.type === 'FunctionDef') {
        const methodName = member.name === '__init__' ? 'constructor' : member.name;
        const params = member.params
          .filter(p => p !== 'self')
          .join(', ');

        this.emit(`${methodName}(${params}) {`);
        this.indentLevel++;
        this.pushScope();

        // Declare params
        member.params.forEach(p => { if (p !== 'self') this.declare(p); });

        for (const s of member.body) {
          this.genStatement(s);
        }

        this.popScope();
        this.indentLevel--;
        this.emit('}');
        this.emit('');
      } else {
        // Non-method class body statements
        this.genStatement(member);
      }
    }

    this.indentLevel--;
    this.emit('}');
  }

  genReturn(node) {
    const val = node.value ? this.genExpr(node.value) : '';
    this.emit(`return ${val};`);
  }

  genPrint(node) {
    const args = node.args.map(a => this.genExpr(a)).join(', ');
    this.emit(`console.log(${args});`);
  }

  genImport(node) {
    if (node.from) {
      this.emit(`import { ${node.name} } from '${node.from}';`);
    } else {
      this.emit(`import ${node.name} from '${node.name}';`);
    }
  }

  // ── Expressions ──────────────────────────────────────────
  genExpr(node) {
    switch (node.type) {

      case 'Literal': {
        if (node.isString) return JSON.stringify(node.value);
        if (node.isBool)   return node.value ? 'true' : 'false';
        if (node.isNull)   return 'null';
        return String(node.value);
      }

      case 'Identifier': {
        // self  →  this  (inside class methods)
        if (node.name === 'self') return 'this';
        return node.name;
      }

      case 'BinaryExpression':
        return `(${this.genExpr(node.left)} ${node.op} ${this.genExpr(node.right)})`;

      case 'LogicalExpression': {
        const opMap = { and: '&&', or: '||' };
        const op = opMap[node.op] || node.op;
        return `(${this.genExpr(node.left)} ${op} ${this.genExpr(node.right)})`;
      }

      case 'UnaryExpression':
        return `(${node.op}${this.genExpr(node.operand)})`;

      case 'CallExpression': {
        const callee = this.genExpr(node.callee);
        const args   = node.args.map(a => this.genExpr(a)).join(', ');
        return `${callee}(${args})`;
      }

      case 'MethodCall': {
        // self.method()  →  this.method()
        const obj  = this.genExpr(node.object);
        const args = node.args.map(a => this.genExpr(a)).join(', ');

        // Python → JS method name mappings
        const simpleMap = {
          append:     'push',
          extend:     'push',
          lower:      'toLowerCase',
          upper:      'toUpperCase',
          strip:      'trim',
          lstrip:     'trimStart',
          rstrip:     'trimEnd',
          split:      'split',
          startswith: 'startsWith',
          endswith:   'endsWith',
          find:       'indexOf',
          replace:    'replace',
          count:      null,  // special
          pop:        'pop',
          sort:       'sort',
          reverse:    'reverse',
          copy:       'slice',
        };

        // Special cases
        if (node.method === 'remove') {
          return `${obj}.splice(${obj}.indexOf(${args}), 1)`;
        }
        if (node.method === 'join') {
          // "sep".join(arr)  →  arr.join("sep")
          return `${args}.join(${obj})`;
        }
        if (node.method === 'keys') {
          return `Object.keys(${obj})`;
        }
        if (node.method === 'values') {
          return `Object.values(${obj})`;
        }
        if (node.method === 'items') {
          return `Object.entries(${obj})`;
        }
        if (node.method === 'count') {
          return `${obj}.filter(x => x === ${args}).length`;
        }
        if (node.method === 'get') {
          const [key, def] = node.args;
          return def
            ? `(${obj}[${this.genExpr(key)}] !== undefined ? ${obj}[${this.genExpr(key)}] : ${this.genExpr(def)})`
            : `${obj}[${this.genExpr(key)}]`;
        }

        const mapped = simpleMap[node.method];
        if (mapped === undefined) {
          // No mapping — use as-is
          return `${obj}.${node.method}(${args})`;
        }
        return `${obj}.${mapped}(${args})`;
      }

      case 'MemberExpression': {
        // self.x  →  this.x
        const obj = this.genExpr(node.object);
        return `${obj}.${node.property}`;
      }

      case 'IndexExpression': {
        const obj = this.genExpr(node.object);
        const idx = this.genExpr(node.index);
        return `${obj}[${idx}]`;
      }

      case 'ArrayLiteral': {
        const els = node.elements.map(e => this.genExpr(e)).join(', ');
        return `[${els}]`;
      }

      case 'ObjectLiteral': {
        const pairs = node.pairs
          .map(p => `${this.genExpr(p.key)}: ${this.genExpr(p.value)}`)
          .join(', ');
        return `{ ${pairs} }`;
      }

      case 'BuiltinCall': {
        if (node.name === 'len') {
          return `${this.genExpr(node.args[0])}.length`;
        }
        if (node.name === 'range') {
          const args = node.args;
          let start, end, step;
          if (args.length === 1) {
            start = '0';
            end   = this.genExpr(args[0]);
            step  = '1';
          } else if (args.length === 2) {
            start = this.genExpr(args[0]);
            end   = this.genExpr(args[1]);
            step  = '1';
          } else {
            start = this.genExpr(args[0]);
            end   = this.genExpr(args[1]);
            step  = this.genExpr(args[2]);
          }
          return `Array.from({ length: Math.ceil((${end} - ${start}) / ${step}) }, (_, i) => ${start} + i * ${step})`;
        }
        if (node.name === 'int') {
          return `parseInt(${this.genExpr(node.args[0])}, 10)`;
        }
        if (node.name === 'float') {
          return `parseFloat(${this.genExpr(node.args[0])})`;
        }
        if (node.name === 'str') {
          return `String(${this.genExpr(node.args[0])})`;
        }
        if (node.name === 'abs') {
          return `Math.abs(${this.genExpr(node.args[0])})`;
        }
        if (node.name === 'max') {
          const a = node.args.map(x => this.genExpr(x)).join(', ');
          return `Math.max(${a})`;
        }
        if (node.name === 'min') {
          const a = node.args.map(x => this.genExpr(x)).join(', ');
          return `Math.min(${a})`;
        }
        if (node.name === 'round') {
          return `Math.round(${this.genExpr(node.args[0])})`;
        }
        if (node.name === 'sum') {
          return `${this.genExpr(node.args[0])}.reduce((a, b) => a + b, 0)`;
        }
        if (node.name === 'sorted') {
          return `[...${this.genExpr(node.args[0])}].sort((a, b) => a - b)`;
        }
        if (node.name === 'reversed') {
          return `[...${this.genExpr(node.args[0])}].reverse()`;
        }
        if (node.name === 'enumerate') {
          return `${this.genExpr(node.args[0])}.map((v, i) => [i, v])`;
        }
        if (node.name === 'zip') {
          const a = this.genExpr(node.args[0]);
          const b = this.genExpr(node.args[1]);
          return `${a}.map((v, i) => [v, ${b}[i]])`;
        }
        if (node.name === 'type') {
          return `typeof ${this.genExpr(node.args[0])}`;
        }
        if (node.name === 'input') {
          const prompt = node.args.length ? this.genExpr(node.args[0]) : '""';
          return `prompt(${prompt})`;
        }
        // Fallback — call as-is
        const a = node.args.map(x => this.genExpr(x)).join(', ');
        return `${node.name}(${a})`;
      }

      default:
        return `/* unknown expr: ${node.type} */`;
    }
  }
}

module.exports = { CodeGen };