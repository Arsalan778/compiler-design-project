const express  = require('express');
const router   = express.Router();
const { compile } = require('../compiler');

// POST /api/transpile
router.post('/transpile', (req, res) => {
  const { source } = req.body;
  if (!source) return res.status(400).json({ error: 'No source code provided' });

  const result = compile(source);
  res.json(result);
});

// POST /api/run — execute transpiled JS
router.post('/run', (req, res) => {
  const { source } = req.body;
  if (!source) return res.status(400).json({ error: 'No source provided' });

  const result = compile(source);
  if (!result.success) return res.json(result);

  try {
    const logs = [];
    const sandbox = {
      console: { log: (...args) => logs.push(args.map(String).join(' ')) },
      Math, Array, Object, String, Number,
    };

    const fn = new Function(...Object.keys(sandbox), result.output);
    fn(...Object.values(sandbox));

    res.json({ success: true, output: result.output, logs });
  } catch (err) {
    res.json({ success: false, error: `[Runtime Error] ${err.message}`, output: result.output });
  }
});

module.exports = router;