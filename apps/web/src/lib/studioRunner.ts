import { parse, type Expression, type FunctionDeclaration, type Node, type Statement } from 'acorn';

type Value = number | boolean | string | null | Value[];
type Binding = { value: Value; mutable: boolean };
type Scope = { bindings: Map<string, Binding>; parent?: Scope };
export type StudioRun = { lines: string[]; error?: string };
export const studioCodeLimit = 6000;

const listLimit = 256;
const outputLimit = 2500;
const makeScope = (parent?: Scope): Scope => ({ bindings:new Map(),parent });

function fail(message: string): never { throw new Error(message); }
function numeric(value: Value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fail('Use a finite number for arithmetic.');
  return value;
}
function identifier(node: Node) {
  if (node.type !== 'Identifier' || !('name' in node) || typeof node.name !== 'string') return fail('Use a simple variable name.');
  return node.name;
}
function lookup(scope: Scope, name: string): Binding {
  for (let current: Scope | undefined = scope; current; current = current.parent) {
    const binding = current.bindings.get(name);
    if (binding) return binding;
  }
  return fail(`Unknown variable: ${name}.`);
}
function declare(scope: Scope, name: string, value: Value, mutable: boolean) {
  if (scope.bindings.has(name)) fail(`Already declared: ${name}.`);
  scope.bindings.set(name,{ value,mutable });
}

function binary(operator: string, left: Value, right: Value): Value {
  switch (operator) {
    case '===': return left === right;
    case '!==': return left !== right;
    case '+': {
      if (typeof left !== 'string' && typeof right !== 'string') return numeric(numeric(left)+numeric(right));
      if (Array.isArray(left) || Array.isArray(right)) return fail('Use print() to display a list.');
      const text = String(left)+String(right);
      return text.length <= outputLimit ? text : fail('String length limit reached.');
    }
    case '-': return numeric(numeric(left)-numeric(right));
    case '*': return numeric(numeric(left)*numeric(right));
    case '/': return numeric(numeric(left)/numeric(right));
    case '%': return numeric(numeric(left)%numeric(right));
    case '<': return numeric(left)<numeric(right);
    case '<=': return numeric(left)<=numeric(right);
    case '>': return numeric(left)>numeric(right);
    case '>=': return numeric(left)>=numeric(right);
    default: return fail(`Operator ${operator} is outside this practice runner.`);
  }
}

const math = new Map<string,(values: Value[]) => number>([
  ['floor',values=>Math.floor(numeric(values[0]))], ['ceil',values=>Math.ceil(numeric(values[0]))],
  ['abs',values=>Math.abs(numeric(values[0]))], ['min',values=>Math.min(...values.map(numeric))], ['max',values=>Math.max(...values.map(numeric))],
]);

export function runStudioCode(source: string): StudioRun {
  const lines: string[] = [];
  let steps = 15_000, depth = 0, output = 0;
  const globals = makeScope();
  const functions = new Map<string,FunctionDeclaration>();
  const step = () => { if (--steps < 0) fail('Instruction limit reached. Check whether a loop or function terminates.'); };
  const addLine = (text: string) => {
    output += text.length;
    if (lines.length >= 40 || output > outputLimit) fail('Output limit reached. Print a smaller example.');
    lines.push(text);
  };
  const display = (value: Value) => {
    let text = '';
    const write = (segment: string) => {
      if (text.length+segment.length > outputLimit) fail('Value is too large to display or compare.');
      text += segment;
    };
    const visit = (current: Value, level = 0) => {
      step();
      if (level > 16) fail('List nesting limit reached.');
      if (!Array.isArray(current)) { write(JSON.stringify(current)); return; }
      write('[');
      current.forEach((entry,index) => { if(index)write(', '); visit(entry,level+1); });
      write(']');
    };
    visit(value);
    return text;
  };

  const call = (name: string, values: Value[]): Value => {
    if (name === 'print') { addLine(values.map(display).join(' ')); return null; }
    if (name === 'check') {
      if (values.length !== 2) return fail('Use check(actual, expected).');
      const actual = display(values[0]),expected = display(values[1]);
      if (actual !== expected) return fail(`Check failed. Expected ${expected}, got ${actual}.`);
      addLine(`Check matched: ${actual}`);
      return null;
    }
    if (name === 'append') {
      const [list,item] = values;
      if (values.length !== 2 || !Array.isArray(list) || list.length >= listLimit) return fail('Use append(list, item) with a list shorter than 256 items.');
      return [...list,item];
    }
    const operation = math.get(name);
    if (operation) return numeric(operation(values));
    const fn = functions.get(name);
    if (!fn) return fail(`Function ${name} is outside this practice runner.`);
    if (values.length !== fn.params.length) return fail(`Supply ${fn.params.length} arguments to ${name}.`);
    if (++depth > 32) return fail('Function nesting limit reached.');
    try {
      const frame = makeScope(globals);
      fn.params.forEach((param,index)=>declare(frame,identifier(param),values[index],true));
      return statement(fn.body as Statement,frame) ?? null;
    } finally { depth--; }
  };

  function expression(node: Expression, scope: Scope): Value {
    step();
    switch(node.type) {
      case 'Literal': {
        const value = node.value;
        if (typeof value === 'number') return numeric(value);
        if (value === null || typeof value === 'boolean' || (typeof value === 'string' && value.length <= outputLimit)) return value;
        return fail('Use a number, boolean, short string or null.');
      }
      case 'Identifier': return lookup(scope,node.name).value;
      case 'ArrayExpression': {
        if (node.elements.length > listLimit) return fail('Lists may contain up to 256 items.');
        return node.elements.map(element => {
          if (!element || element.type === 'SpreadElement') return fail('Supply each list item explicitly.');
          return expression(element,scope);
        });
      }
      case 'MemberExpression': {
        if (node.object.type === 'Super') return fail('Read items from a list or string.');
        const value = expression(node.object,scope);
        if (!Array.isArray(value) && typeof value !== 'string') return fail('Read items from a list or string.');
        if (!node.computed && node.property.type === 'Identifier' && node.property.name === 'length') return value.length;
        if (!node.computed || node.property.type === 'PrivateIdentifier') return fail('Use an index or .length on a list or string.');
        const index = numeric(expression(node.property,scope));
        if (!Number.isInteger(index) || index<0 || index>=value.length) return fail('Index is outside the list or string.');
        return value[index];
      }
      case 'BinaryExpression': {
        if (node.left.type === 'PrivateIdentifier') return fail('Private properties are outside this practice runner.');
        return binary(node.operator,expression(node.left,scope),expression(node.right,scope));
      }
      case 'LogicalExpression': {
        const left = expression(node.left,scope);
        if (node.operator === '&&') return left ? expression(node.right,scope) : left;
        if (node.operator === '||') return left ? left : expression(node.right,scope);
        return left ?? expression(node.right,scope);
      }
      case 'ConditionalExpression': return expression(expression(node.test,scope)?node.consequent:node.alternate,scope);
      case 'UnaryExpression': {
        const value = expression(node.argument,scope);
        if (node.operator === '!') return !value;
        if (node.operator === '-') return -numeric(value);
        if (node.operator === '+') return numeric(value);
        return fail(`Operator ${node.operator} is outside this practice runner.`);
      }
      case 'AssignmentExpression':
      case 'UpdateExpression': {
        const binding = lookup(scope,identifier(node.type==='AssignmentExpression'?node.left:node.argument));
        if (!binding.mutable) return fail('Use let for a variable you plan to update.');
        const earlier = binding.value;
        if (node.type === 'UpdateExpression') {
          binding.value = binary(node.operator === '++' ? '+' : '-',earlier,1);
          return node.prefix ? binding.value : earlier;
        }
        const right = expression(node.right,scope);
        binding.value = node.operator === '=' ? right : binary(node.operator.slice(0,-1),earlier,right);
        return binding.value;
      }
      case 'CallExpression': {
        const name = identifier(node.callee);
        return call(name,node.arguments.map(argument=>{
          if (argument.type === 'SpreadElement') return fail('Supply arguments explicitly.');
          return expression(argument,scope);
        }));
      }
      default: return fail(`This runner does not support ${node.type}.`);
    }
  }

  function block(nodes: Statement[], scope: Scope): Value | undefined {
    for (const node of nodes) {
      const result = statement(node,scope);
      if (result !== undefined) return result;
    }
  }

  function statement(node: Statement, scope: Scope): Value | undefined {
    step();
    switch(node.type) {
      case 'BlockStatement': return block(node.body,makeScope(scope));
      case 'EmptyStatement': return;
      case 'VariableDeclaration':
        if (node.kind !== 'let' && node.kind !== 'const') return fail('Use let or const to declare variables.');
        for (const item of node.declarations) declare(scope,identifier(item.id),item.init ? expression(item.init,scope) : null,node.kind==='let');
        return;
      case 'ExpressionStatement': expression(node.expression,scope); return;
      case 'IfStatement': {
        const branch = expression(node.test,scope)?node.consequent:node.alternate;
        return branch ? statement(branch,scope) : undefined;
      }
      case 'WhileStatement':
        while (expression(node.test,scope)) {
          const result = statement(node.body,scope);
          if (result !== undefined) return result;
        }
        return;
      case 'ForStatement': {
        const frame = makeScope(scope);
        if (node.init?.type === 'VariableDeclaration') statement(node.init,frame);
        else if (node.init) expression(node.init,frame);
        while (!node.test || expression(node.test,frame)) {
          const result = statement(node.body,frame);
          if (result !== undefined) return result;
          if (node.update) expression(node.update,frame);
        }
        return;
      }
      case 'ForOfStatement': {
        if (node.left.type !== 'VariableDeclaration' || !['const','let'].includes(node.left.kind)) return fail('Use for (const item of list) or for (let item of list).');
        const name = identifier(node.left.declarations[0].id), values = expression(node.right,scope);
        if (!Array.isArray(values) && typeof values !== 'string') return fail('Loop over a list or string.');
        for (const value of values) {
          const frame = makeScope(scope);
          declare(frame,name,value,node.left.kind==='let');
          const result = statement(node.body,frame);
          if (result !== undefined) return result;
        }
        return;
      }
      case 'ReturnStatement': return node.argument ? expression(node.argument,scope) : null;
      default: return fail(`This runner does not support ${node.type}.`);
    }
  }

  try {
    if (!source.trim() || source.length > studioCodeLimit) fail('Enter up to 6,000 characters of practice code.');
    const program = parse(source,{ ecmaVersion:2020, sourceType:'script' });
    for (const node of program.body) {
      if (node.type !== 'FunctionDeclaration') continue;
      const name = identifier(node.id!);
      if (node.async || node.generator || node.params.some(param=>param.type !== 'Identifier')) fail('Use a normal function with simple parameters.');
      if (functions.has(name) || math.has(name) || ['append','print','check'].includes(name)) fail(`Function ${name} is already defined.`);
      functions.set(name,node);
    }
    for (const node of program.body) if (node.type !== 'FunctionDeclaration') statement(node as Statement,globals);
    return { lines };
  } catch (reason) {
    return { lines,error:reason instanceof Error ? reason.message.slice(0,400) : 'The practice run could not complete.' };
  }
}
