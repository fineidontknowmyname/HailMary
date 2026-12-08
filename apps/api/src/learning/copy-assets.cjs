// Keep the optional local evaluator alongside compiled API modules.
const fs = require('node:fs');
const path = require('node:path');
fs.copyFileSync(path.join(__dirname, 'evaluator.py'), path.join(__dirname, '../../dist/learning/evaluator.py'));
fs.copyFileSync(path.join(__dirname, 'career-practice.json'), path.join(__dirname, '../../dist/learning/career-practice.json'));
fs.copyFileSync(path.join(__dirname, 'engineering-career-sources.json'), path.join(__dirname, '../../dist/learning/engineering-career-sources.json'));
