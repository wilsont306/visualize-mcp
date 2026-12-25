// Python's errors in plain words (src/page/codeview.js): the line in the student's code, and what it means.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainError } from '../src/page/codeview.js';

const tb = (line, last) => `Traceback (most recent call last):\n  File "<exec>", line ${line}, in <module>\n${last}`;

test('the errors beginners meet most are explained in plain words, with their line', () => {
  assert.deepEqual(plainError(tb(2, 'IndexError: list index out of range')), { line: 2, text: 'You asked for a position past the end of the list. Positions start at 0, so the last one is len(...) - 1.' });
  assert.match(plainError(tb(1, "NameError: name 'totl' is not defined")).text, /doesn't know the name `totl`/);
  assert.match(plainError(tb(3, "TypeError: unsupported operand type(s) for +: 'int' and 'list'")).text, /on an int and a list,/);
  assert.match(plainError(tb(3, 'TypeError: can only concatenate str (not "int") to str')).text, /joined text and an int with \+/);
  assert.match(plainError(tb(4, "AttributeError: 'NoneType' object has no attribute 'append'")).text, /\.sort\(\) or \.append\(\)/);
  const syntax = 'Traceback (most recent call last):\n  File "<exec>", line 1\n    for n in range(3)\n                     ^\nSyntaxError: expected \':\'';
  assert.deepEqual(plainError(syntax), { line: 1, text: 'A line starting with if, for, while, def or else needs a : at the end.' });
});

test('the line is the last one in the student code, and an unknown error has no words but keeps its line', () => {
  const nested = 'Traceback (most recent call last):\n  File "<exec>", line 5, in <module>\n  File "<exec>", line 2, in total\nZeroDivisionError: division by zero';
  assert.deepEqual(plainError(nested), { line: 2, text: 'You divided by zero.' });
  assert.deepEqual(plainError(tb(7, 'OverflowError: math range error')), { line: 7, text: null });
  assert.deepEqual(plainError('Stopped after 5 seconds: the code may loop forever.'), { line: null, text: null });
});
