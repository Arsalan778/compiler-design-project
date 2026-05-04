# ⚡ PyScript Transpiler — Hackathon Project

> A full source-to-source compiler that transpiles Python-like syntax into JavaScript,
> complete with a live browser IDE, token viewer, and interactive AST explorer.

---

## 🧠 Architecture

```
Python-like Source Code
        │
        ▼
  ┌─────────────┐
  │    LEXER    │  ← Tokenizes raw source into token stream
  └──────┬──────┘
         │ tokens[]
         ▼
  ┌─────────────┐
  │   PARSER    │  ← Builds Abstract Syntax Tree (AST)
  └──────┬──────┘
         │ AST
         ▼
  ┌─────────────┐
  │   CODEGEN   │  ← Walks AST, emits JavaScript
  └──────┬──────┘
         │ JavaScript
         ▼
   Output / Sandbox
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js >= 18
- npm >= 9

### 1. Clone & Install

```bash
git clone https://github.com/your-username/pyscript-transpiler
cd pyscript-transpiler

# Install backend
cd backend && npm install

# Install frontend
cd ../frontend && npm install
```

### 2. Run Backend

```bash
cd backend
npm run dev
# Server: http://localhost:5000
```

### 3. Run Frontend

```bash
cd frontend
npm run dev
# App: http://localhost:3000
```

---

## ✅ Supported Python Features

| Feature              | Python Syntax       | JavaScript Output          |
|----------------------|---------------------|----------------------------|
| Variables            | `x = 5`             | `let x = 5;`               |
| Functions            | `def foo(a, b):`    | `function foo(a, b) {}`    |
| Classes              | `class Dog:`        | `class Dog {}`             |
| Inheritance          | `class B(A):`       | `class B extends A {}`     |
| If / elif / else     | `if x > 0:`         | `if (x > 0) {}`            |
| While loops          | `while x < 10:`     | `while (x < 10) {}`        |
| For + range          | `for i in range(5)` | `for (let i = 0; i < 5…)`  |
| For-each             | `for x in arr:`     | `for (const x of arr) {}`  |
| Print                | `print("hi")`       | `console.log("hi")`        |
| Lists                | `[1, 2, 3]`         | `[1, 2, 3]`                |
| Dicts                | `{"a": 1}`          | `{"a": 1}`                 |
| len()                | `len(arr)`          | `arr.length`               |
| range()              | `range(0, 10, 2)`   | `Array.from({…})`          |
| String methods       | `.lower() .upper()` | `.toLowerCase()`           |
| List methods         | `.append(x)`        | `.push(x)`                 |
| Boolean              | `True / False`      | `true / false`             |
| None                 | `None`              | `null`                     |
| Logical ops          | `and / or / not`    | `&& / \|\| / !`            |
| Arithmetic           | `+ - * / %`         | `+ - * / %`                |
| Comparisons          | `== != < > <= >=`   | `== != < > <= >=`          |

---

## 🌐 API Reference

### `POST /api/transpile`
**Request:**
```json
{ "source": "print('hello')" }
```
**Response:**
```json
{
  "success": true,
  "tokens": [...],
  "ast": { "type": "Program", "body": [...] },
  "output": "console.log(\"hello\");"
}
```

### `POST /api/run`
**Request:**
```json
{ "source": "print('hello')" }
```
**Response:**
```json
{
  "success": true,
  "output": "console.log(\"hello\");",
  "logs": ["hello"]
}
```

---

## 🖥️ UI Features

| Panel         | Description                                      |
|---------------|--------------------------------------------------|
| **Editor**    | Syntax-highlighted Python editor with Tab support|
| **JS Output** | Generated JavaScript with copy button            |
| **Console**   | stdout from sandbox execution of transpiled code |
| **AST View**  | Collapsible tree explorer of the AST             |
| **Tokens**    | Color-coded token stream from the lexer          |
| **Pipeline**  | Visual Lexer → Parser → AST → CodeGen flow       |

---

## 🛠️ Tech Stack

| Layer     | Technology                         |
|-----------|------------------------------------|
| Frontend  | React 18 + Vite 5                  |
| Backend   | Node.js + Express                  |
| Compiler  | Hand-written Lexer + Parser + AST  |
| Sandbox   | Node.js `new Function()` isolate   |
| Styling   | Pure CSS (GitHub Dark Theme)       |

---

## 🏆 Hackathon Highlights

- ✅ **Zero dependencies** for the compiler core — pure JS
- ✅ **Live AST explorer** with collapsible tree nodes
- ✅ **Token stream visualizer** with color-coded types
- ✅ **In-browser sandbox** execution of transpiled JS
- ✅ **Compiler pipeline** visual in the toolbar
- ✅ **Responsive** split-pane IDE layout
- ✅ **Error reporting** with line/column information

---

## 📄 License
MIT — Built for Hackathon Demo Purposes