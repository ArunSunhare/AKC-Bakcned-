const express = require('express');
const app = express();
app.use(express.json());

app.get('/health', (req, res) => {
  console.log('🎯 HIT!');
  res.json({ ok: true });
});

app.listen(5000, () => {
  console.log('Test server on 5000');
});