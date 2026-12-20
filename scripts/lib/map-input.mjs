import ts from 'typescript';
import assert from 'node:assert/strict';

// Read the initializer as JSON. Never evaluate downloaded JavaScript.
export function parseFixedDungeon(text) {
  const file = ts.createSourceFile('map.js', text, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  assert(!file.parseDiagnostics.length, 'Invalid map source');
  const declarations = file.statements.filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .filter((d) => d.name.getText(file) === 'fixedDungeon');
  assert.equal(declarations.length, 1, 'Expected one fixedDungeon declaration');
  const init = declarations[0].initializer;
  assert(init && ts.isArrayLiteralExpression(init), 'Expected a literal map array');
  const rows = JSON.parse(init.getText(file));
  assert(rows.length && rows.every((r) => r && typeof r === 'object' && !Array.isArray(r)), 'Invalid map rows');
  return rows;
}
