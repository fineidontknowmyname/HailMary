// Keep the optional local evaluator alongside compiled API modules.
const fs = require('node:fs');
const path = require('node:path');
fs.copyFileSync(path.join(__dirname, 'evaluator.py'), path.join(__dirname, '../../dist/learning/evaluator.py'));
