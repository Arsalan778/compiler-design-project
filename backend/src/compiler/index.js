const { Lexer }   = require('./lexer');
const { Parser }  = require('./parser');
const { CodeGen } = require('./codegen');

function compile(source) {
  try {
    // Stage 1: Tokenize
    const lexer  = new Lexer(source);
    const tokens = lexer.tokenize();

    // Stage 2: Parse to AST
    const parser = new Parser(tokens);
    const ast    = parser.parse();

    // Stage 3: Generate JavaScript
    const codegen = new CodeGen();
    const output  = codegen.generate(ast);

    return { success: true, tokens, ast, output };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

module.exports = { compile };