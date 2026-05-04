require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const transpileRouter = require('./routes/transpile');

const app  = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/api', transpileRouter);

app.get('/health', (_, res) => res.json({ status: 'ok', timestamp: new Date() }));

if (require.main === module) {
  app.listen(PORT, () => console.log(`🚀 Compiler server running on http://localhost:${PORT}`));
}

module.exports = app;