const sourceEl = document.getElementById("source");
const tokensEl = document.getElementById("tokens");
const astEl = document.getElementById("ast");
const outputEl = document.getElementById("output");
const statusEl = document.getElementById("status");

const KEYWORDS = new Set(["let", "print"]);

function tokenize(input) {
  const tokens = [];
  let i = 0;

  function push(type, value, start) {
    tokens.push({ type, value, pos: start });
  }

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === "/" && input[i + 1] === "/") {
      while (i < input.length && input[i] !== "\n") i += 1;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      const start = i;
      let num = ch;
      i += 1;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        num += input[i++];
      }
      push("NUMBER", Number(num), start);
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      let ident = ch;
      i += 1;
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) {
        ident += input[i++];
      }
      push(KEYWORDS.has(ident) ? "KEYWORD" : "IDENT", ident, start);
      continue;
    }

    const single = "+-*/()=;";
    if (single.includes(ch)) {
      push("SYMBOL", ch, i);
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character '${ch}' at position ${i}`);
  }

  push("EOF", "", i);
  return tokens;
}

function parser(tokens) {
  let i = 0;

  function peek() {
    return tokens[i];
  }

  function consume(type, value) {
    const tok = tokens[i];
    if (!tok || tok.type !== type || (value !== undefined && tok.value !== value)) {
      const found = tok ? `${tok.type} '${tok.value}'` : "<end>";
      throw new Error(`Expected ${type}${value !== undefined ? ` '${value}'` : ""} but found ${found}`);
    }
    i += 1;
    return tok;
  }

  function parsePrimary() {
    const tok = peek();

    if (tok.type === "NUMBER") {
      consume("NUMBER");
      return { type: "NumberLiteral", value: tok.value };
    }

    if (tok.type === "IDENT") {
      consume("IDENT");
      return { type: "Identifier", name: tok.value };
    }

    if (tok.type === "SYMBOL" && tok.value === "(") {
      consume("SYMBOL", "(");
      const expr = parseExpression();
      consume("SYMBOL", ")");
      return expr;
    }

    throw new Error(`Unexpected token ${tok.type} '${tok.value}' in expression`);
  }

  function parseFactor() {
    let node = parsePrimary();
    while (peek().type === "SYMBOL" && ["*", "/"].includes(peek().value)) {
      const op = consume("SYMBOL").value;
      const right = parsePrimary();
      node = { type: "BinaryExpr", op, left: node, right };
    }
    return node;
  }

  function parseExpression() {
    let node = parseFactor();
    while (peek().type === "SYMBOL" && ["+", "-"].includes(peek().value)) {
      const op = consume("SYMBOL").value;
      const right = parseFactor();
      node = { type: "BinaryExpr", op, left: node, right };
    }
    return node;
  }

  function parseStatement() {
    const tok = peek();

    if (tok.type === "KEYWORD" && tok.value === "let") {
      consume("KEYWORD", "let");
      const name = consume("IDENT").value;
      consume("SYMBOL", "=");
      const expr = parseExpression();
      consume("SYMBOL", ";");
      return { type: "LetStmt", name, expr };
    }

    if (tok.type === "KEYWORD" && tok.value === "print") {
      consume("KEYWORD", "print");
      const expr = parseExpression();
      consume("SYMBOL", ";");
      return { type: "PrintStmt", expr };
    }

    throw new Error(`Unknown statement starting with ${tok.type} '${tok.value}'`);
  }

  const body = [];
  while (peek().type !== "EOF") {
    body.push(parseStatement());
  }

  return { type: "Program", body };
}

function evaluate(ast) {
  const env = new Map();
  const output = [];

  function evalExpr(node) {
    if (node.type === "NumberLiteral") return node.value;
    if (node.type === "Identifier") {
      if (!env.has(node.name)) throw new Error(`Undefined variable '${node.name}'`);
      return env.get(node.name);
    }

    if (node.type === "BinaryExpr") {
      const left = evalExpr(node.left);
      const right = evalExpr(node.right);
      if (node.op === "+") return left + right;
      if (node.op === "-") return left - right;
      if (node.op === "*") return left * right;
      if (node.op === "/") return right === 0 ? Infinity : left / right;
    }

    throw new Error(`Unsupported expression node '${node.type}'`);
  }

  for (const stmt of ast.body) {
    if (stmt.type === "LetStmt") {
      env.set(stmt.name, evalExpr(stmt.expr));
    } else if (stmt.type === "PrintStmt") {
      output.push(String(evalExpr(stmt.expr)));
    }
  }

  return { output, env: Object.fromEntries(env.entries()) };
}

function runPipeline() {
  try {
    const source = sourceEl.value;
    const tokens = tokenize(source);
    const ast = parser(tokens);
    const result = evaluate(ast);

    tokensEl.textContent = JSON.stringify(tokens, null, 2);
    astEl.textContent = JSON.stringify(ast, null, 2);
    outputEl.textContent = `${result.output.join("\n") || "(no print output)"}\n\nFinal Env:\n${JSON.stringify(result.env, null, 2)}`;
    statusEl.textContent = "Success";
  } catch (error) {
    statusEl.textContent = "Compile Error";
    outputEl.textContent = String(error.message || error);
  }
}

document.getElementById("run").addEventListener("click", runPipeline);
document.getElementById("sample").addEventListener("click", () => {
  sourceEl.value = `// Mini language sample\nlet base = 12;\nlet tax = base * 0.15;\nlet total = base + tax;\nprint total;\nprint (total + 3) * 2;`;
  runPipeline();
});

document.getElementById("sample").click();
