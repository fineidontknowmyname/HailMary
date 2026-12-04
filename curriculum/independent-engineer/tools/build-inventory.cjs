const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const directory = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'apps/api/node_modules/typescript'));
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const pad = number => String(number).padStart(3, '0');

function literal(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) return -literal(node.operand);
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node)) {
    const value = {};
    for (const property of node.properties) {
      assert(ts.isPropertyAssignment(property), 'Only literal object properties are supported');
      const key = property.name.text;
      assert(!['__proto__', 'constructor', 'prototype'].includes(key));
      value[key] = literal(property.initializer);
    }
    return value;
  }
  throw new Error(`Unsupported data expression: ${node.getText().slice(0, 100)}`);
}

function parse(text, name) {
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  assert.equal(source.parseDiagnostics.length, 0, `${name} must parse`);
  return source;
}

function lessonsFrom(text) {
  const source = parse(text, 'lessons.js');
  const state = { window: { LESSONS: undefined } };
  const resolve = node => {
    if (ts.isIdentifier(node) && node.text === 'window') return state.window;
    if (ts.isPropertyAccessExpression(node)) {
      assert(!['__proto__', 'constructor', 'prototype'].includes(node.name.text));
      return resolve(node.expression)[node.name.text];
    }
    if (ts.isElementAccessExpression(node)) return resolve(node.expression)[literal(node.argumentExpression)];
    throw new Error('Unexpected assignment target');
  };
  const write = (node, value, append) => {
    assert(ts.isPropertyAccessExpression(node));
    const owner = resolve(node.expression), key = node.name.text;
    assert(['LESSONS', 'concept', 'example', 'practice', 'extraRefs'].includes(key));
    owner[key] = append ? owner[key] + value : value;
  };
  let operations = 0;
  for (const statement of source.statements) {
    assert(ts.isExpressionStatement(statement), 'Unexpected curriculum statement');
    const expression = statement.expression;
    if (ts.isBinaryExpression(expression)) {
      assert([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken].includes(expression.operatorToken.kind));
      write(expression.left, literal(expression.right), expression.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken);
    } else {
      assert(ts.isCallExpression(expression) && ts.isPropertyAccessExpression(expression.expression));
      assert.equal(expression.expression.name.text, 'push');
      const target = resolve(expression.expression.expression);
      assert(Array.isArray(target));
      for (const argument of expression.arguments) {
        if (ts.isSpreadElement(argument)) target.push(...literal(argument.expression));
        else target.push(literal(argument));
      }
    }
    operations++;
  }
  return { lessons: state.window.LESSONS, operations };
}

function declarations(text, name) {
  const source = parse(text, name), records = {};
  for (const statement of source.statements) if (ts.isVariableStatement(statement)) {
    for (const declaration of statement.declarationList.declarations) records[declaration.name.text] = literal(declaration.initializer);
  }
  return { source, records };
}

function arrayStartingWith(source, text) {
  let result;
  const visit = node => {
    if (ts.isArrayLiteralExpression(node) && node.elements.length && ts.isStringLiteral(node.elements[0]) && node.elements[0].text === text) result = literal(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert(result, `Missing source array ${text}`);
  return result;
}

function careerRoles(source) {
  let result;
  const visit = node => {
    if (ts.isArrayLiteralExpression(node) && node.elements.length && ts.isArrayLiteralExpression(node.elements[0]) && node.elements[0].elements[0]?.text === 'Backend') result = literal(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert(result);
  return result;
}

function verifySources(baseline, lock) {
  assert.equal(baseline.files.length, 7);
  assert.deepEqual(baseline.files.map(file => file.name).sort(), ['app.js', 'community.js', 'index.html', 'lessons.js', 'mastery.js', 'style.css', 'sw.js']);
  for (const file of baseline.files) {
    const expected = lock.files.find(item => item.name === file.name);
    assert(expected && file.complete && !file.warnings?.length, `Incomplete source ${file.name}`);
    assert.equal(digest(file.text), expected.readTextSha256, `Frozen source changed: ${file.name}`);
    assert.equal(file.file_id, expected.file_id);
    assert.equal(file.library_file_id, expected.library_file_id);
    assert.equal(Buffer.byteLength(file.text), expected.readUtf8Bytes);
  }
}

function buildInventory() {
  const baseline = JSON.parse(fs.readFileSync(path.join(directory, 'baseline/v3-source-read.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(directory, 'baseline/source-lock.json'), 'utf8'));
  verifySources(baseline, lock);
  const texts = Object.fromEntries(baseline.files.map(file => [file.name, file.text]));
  const { lessons, operations } = lessonsFrom(texts['lessons.js']);
  const community = declarations(texts['community.js'], 'community.js');
  const mastery = declarations(texts['mastery.js'], 'mastery.js');
  const references = new Map();
  const reference = (url, usage) => {
    const parsed = new URL(url);
    assert(['http:', 'https:'].includes(parsed.protocol));
    const id = `ie.reference.${digest(url).slice(0, 16)}`;
    if (!references.has(url)) references.set(url, { id, url, usages: [] });
    references.get(url).usages.push(usage);
    return id;
  };
  const taskRecords = [];
  const modules = new Map();
  const checkpointDays = [1, 7, 14, 21, 30, 60, 89, 90];
  const lessonRecords = lessons.map(lesson => {
    const id = `ie.lesson.${pad(lesson.day)}`;
    const part = Math.ceil(lesson.day / 30);
    const moduleId = `ie.module.p${part}.${lesson.module.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`;
    if (!modules.has(moduleId)) modules.set(moduleId, { id: moduleId, part, title: lesson.module, lessonIds: [] });
    modules.get(moduleId).lessonIds.push(id);
    const taskIds = lesson.tasks.map((tuple, index) => {
      assert.equal(tuple.length, 5, 'Original tasks must retain all five source fields');
      assert(tuple.every(value => typeof value === 'string' && value.trim()));
      const taskId = `ie.task.original.${pad(lesson.day)}.${String(index + 1).padStart(2, '0')}`;
      taskRecords.push({ id: taskId, lessonId: id, sourceDay: lesson.day, legacyKey: `${lesson.day}-${index}`, title: tuple[0], problem: tuple[1], illustration: tuple[2], hint: tuple[3], solutionReasoning: tuple[4], sourceTupleSha256: digest(JSON.stringify(tuple)), preservation: 'baseline-recorded', delivery: 'not-implemented' });
      return taskId;
    });
    return {
      id, sourceDay: lesson.day, legacyRoute: `#day${lesson.day}`, part, moduleId,
      title: lesson.title, mode: lesson.day === 1 ? 'diagnostic' : checkpointDays.includes(lesson.day) ? 'assessment' : [72, 73, 74, 75].includes(lesson.day) ? 'capstone' : 'lesson',
      taskIds, referenceIds: [reference(lesson.ref, { lessonId: id, kind: 'primary' }), ...(lesson.extraRefs || []).map(([title, url]) => reference(url, { lessonId: id, kind: 'additional', title }))],
      externalPractice: (lesson.practice || []).map(([title, slug, guidance]) => ({ title, slug, guidance, referenceId: reference(`https://leetcode.com/problems/${slug}/`, { lessonId: id, kind: 'external-practice', title }) })),
      sourceRecord: lesson, sourceRecordSha256: digest(JSON.stringify(lesson)),
      calibration: 'pending-P2.2', delivery: 'not-implemented',
    };
  });
  const prompts = (items, kind, legacyPrefix) => items.map((tuple, index) => ({ id: `ie.${kind}.${pad(index + 1)}`, legacyKey: `${legacyPrefix}-${index}`, title: tuple[0], problem: tuple[1], illustration: tuple[2], hint: tuple[3], solutionReasoning: tuple[4], sourceTupleSha256: digest(JSON.stringify(tuple)), delivery: 'not-implemented' }));
  const arena = prompts(mastery.records.arena, 'arena', 'arena');
  const cases = prompts(mastery.records.projects, 'case', 'projects');
  const glossary = community.records.glossary.map(([term, definition], index) => ({ id: `ie.glossary.${pad(index + 1)}`, term, definition }));
  const traces = Object.entries(community.records.visualData).map(([key, value]) => ({ id: `ie.trace.${key}`, legacyKey: key, ...value, kind: 'fixed-worked-trace' }));
  const roles = careerRoles(mastery.source).map(([title, days], index) => ({ id: `ie.role.${pad(index + 1)}`, title, sourceLessonIds: days.map(day => `ie.lesson.${pad(day)}`), mappingStatus: 'legacy-day-links-require-task-level-calibration' }));
  const workedCandidates = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 16, 17, 18, 19, 22, 23, 24, 29, 31, 32, 33, 34, 35, 36, 37, 38, 39].map(day => ({ lessonId: `ie.lesson.${pad(day)}`, status: 'planned-not-reviewed-or-authored' }));
  const counts = {
    lessons: lessonRecords.length, courseTasks: taskRecords.length, arenaPrompts: arena.length, casePrompts: cases.length,
    lessonExampleFields: lessonRecords.filter(lesson => lesson.sourceRecord.example).length,
    courseHintFields: taskRecords.filter(task => task.hint).length, courseSolutionFields: taskRecords.filter(task => task.solutionReasoning).length,
    primaryReferenceOccurrences: lessonRecords.length, additionalReferenceOccurrences: lessonRecords.reduce((n, lesson) => n + (lesson.sourceRecord.extraRefs || []).length, 0),
    externalPracticeOccurrences: lessonRecords.reduce((n, lesson) => n + lesson.externalPractice.length, 0), uniqueReferenceUrls: references.size,
    glossaryEntries: glossary.length, fixedTraces: traces.length, traceSteps: traces.reduce((n, trace) => n + trace.steps.length, 0),
    legacyCompetencyBuckets: mastery.records.masteryTopics.length, careerRoleBundles: roles.length, controlledLessonDays: checkpointDays.length,
    capstoneLessons: 4, modules: modules.size,
  };
  assert.equal(counts.lessons, 90); assert.equal(counts.courseTasks, 272); assert.equal(counts.arenaPrompts, 7); assert.equal(counts.casePrompts, 6);
  assert.deepEqual(lessonRecords.map(lesson => lesson.sourceDay), Array.from({ length: 90 }, (_, index) => index + 1));
  const allIds = [...lessonRecords, ...taskRecords, ...arena, ...cases, ...glossary, ...traces, ...roles, ...references.values(), ...modules.values()].map(item => item.id);
  assert.equal(new Set(allIds).size, allIds.length, 'Duplicate preservation identity');
  return {
    format: 'hailmary-independent-engineer-preservation-v1', programmeId: 'independent-engineer', baselineEdition: 'V3.0 Community', baselineLock: digest(JSON.stringify(lock)),
    sourceInterpretation: 'Literal-only AST interpretation applies every original curriculum assignment and push in source order; legacy app scripts are not executed.', sourceOperations: operations,
    phase: 'P2.1', runtimeDelivery: 'not-implemented', counts, parts: [1, 2, 3].map(number => ({ number, lessonCount: lessonRecords.filter(lesson => lesson.part === number).length })),
    modules: [...modules.values()], lessons: lessonRecords, tasks: taskRecords, arena, cases, glossary, traces, roles, references: [...references.values()],
    legacyCompetencyBuckets: mastery.records.masteryTopics.map(([title, firstDay, lastDay]) => ({ title, firstDay, lastDay, adaptation: 'replace-with-task-skill-evidence-mapping' })),
    legacyPreferences: { startingLevels: arrayStartingWith(community.source, 'Beginner'), careerInterests: arrayStartingWith(community.source, 'Exploring'), dailyHours: [1, 2, 4, 6] },
    legacyAssessmentDays: checkpointDays,
    additions: {
      orientation: { id: 'ie.orientation.day0', status: 'planned', countsInCoreLessons: false, countsIn302Tasks: false, diagnostic: 'optional-low-stakes-starting-guidance; preserve-original-Day-1-diagnostic' },
      mixedReviewProblems: Array.from({ length: 30 }, (_, index) => ({ id: `ie.review.${pad(index + 1)}`, status: 'planned-not-authored' })),
      workedPseudocodeCandidates: workedCandidates, qualifyingWorkedPseudocodeDelivered: 0,
      requiredDeliveredCourseAndReviewTasks: 302, newReviewProblemsDelivered: 0, revisionIntervalsCalendarDays: [1, 3, 7, 14, 30],
    },
  };
}

function verifyInventory(saved, expected = buildInventory()) {
  assert.equal(digest(JSON.stringify(saved)), digest(JSON.stringify(expected)), 'Saved inventory differs from its frozen sources; review the change before regenerating');
}

if (require.main === module) {
  assert(process.argv.slice(2).every(argument => argument === '--check'), 'Only --check or no arguments are supported');
  const inventory = buildInventory();
  const target = path.join(directory, 'preservation-manifest.json');
  if (process.argv.includes('--check')) {
    const saved = JSON.parse(fs.readFileSync(target, 'utf8'));
    verifyInventory(saved, inventory);
  } else fs.writeFileSync(target, JSON.stringify(inventory, null, 2) + '\n');
  console.log(JSON.stringify({ phase: inventory.phase, counts: inventory.counts, newReviewProblemsDelivered: 0, runtimeDelivery: inventory.runtimeDelivery }, null, 2));
}
module.exports = { buildInventory, lessonsFrom, verifySources, verifyInventory };
