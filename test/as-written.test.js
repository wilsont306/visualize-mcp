// A typed answer is right however it was typed, and wrong where one sign or one space makes it another answer; and a
// question's options are set in code type only where they are code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sameText, looksLikeCode } from '../src/page/answers.js';

// rows: an answer the lesson accepts, typed answers that are right, typed answers that are wrong.
function assertMarks(rows) {
  for (const [accepted, right, wrong] of rows) {
    for (const typed of [accepted, ...right]) assert.ok(sameText(typed, accepted), `${JSON.stringify(typed)} is right for ${JSON.stringify(accepted)}`);
    for (const typed of wrong) assert.ok(!sameText(typed, accepted), `${JSON.stringify(typed)} is wrong for ${JSON.stringify(accepted)}`);
  }
}

test('a time, a space, a hyphen, an article or a backtick typed another way is the same answer', () => {
  assertMarks([
    ['6:35 pm', ['6:35 pm', '6:35pm', '6:35PM', '6.35pm', '06:35 pm', '6:35 PM.', '6:35 p.m.', '1835', '18:35', 'at 6:35 pm'], ['6:35 am', '6:36 pm', '5:35 pm', '6:35', '635', '7 pm']],
    ['6:35', ['6:35'], ['6:35 am']],
    ['0:00', ['12 am'], []],
    ['12:00 pm', [], ['noon']],
    ['12:30 pm', [], ['12:30']],
    ['7 pm', ['7pm', '19:00'], []],
    ['left join', ['left-join', 'LEFT  JOIN'], []],
    ['LEFT JOIN', [], ['LEFTJOIN']],
    ['apart', [], ['a part']],
    ['a part', [], ['apart']],
    ['far bulge', ['the far bulge'], []],
    ['the far bulge', ['far bulge'], []],
    ['an hour', [], ['a hour']],
    ['an', ['an'], ['a']],
    ['a', [], ['the']],
    ['ON students.id = 1', ['ON students.id=1'], []],
    ['`AND`', ['AND'], []],
    ['AND', ['`and`'], ['ON']],
    ['23', [], ['2 3']],
    ['10 kg', ['10kg'], []],
    ['3', [], ['-3']],
    ['-3', ['- 3'], []],
    ['x - 1', ['x-1'], []],
    ['x-1', [], ['x1']],
    ['1:30', ['1.30'], []],
    ['1.30', [], ['130']],
    ['6:30', [], ['6 30']],
    ['dont', [], ["don't"]],
    ['well-known', ['well known'], []],
    ['red, green', ['red,green'], []],
    ['1000', [], ['1,000']],
  ]);
});

test('an answer that is all signs is the same only as itself', () => {
  assertMarks([
    [';', [' ; ', '";"', '`;`'], [':', '.', ',', ';;', '!', '', ' ']],
    ['"', ['”'], ["'", '""', '']],
    ["'", ['’'], ['"', '']],
    ["''", [], ["' '", '"', '']],
    ['!=', ['`!=`'], ['=', '==', '! =']],
    ['.-', [], ['-', '-.']], // Morse
  ]);
});

test('a time is read as the lesson means it, and only where the lesson gives one', () => {
  assertMarks([
    ['4:10 am', ['4:10am', '04:10 am', '4.10 a.m.', '410 am', '4 10 am'], ['4:10 pm', '16:10', '4:10', '1610', '14:10']],
    ['18:35', ['6:35 pm', '1835', '18.35'], ['6:35', '6:35 am', '8:35', '18:53']],
    ['7 pm', ['7:00 pm', '7 p.m.', '1900', 'at 7 pm'], ['7', '7 am', '19', '7:00', '17:00']],
    ['12:30 am', ['0:30', '00:30'], ['12:30', '12:30 pm', '3 am']],
    ['12 pm', ['12:00 pm'], ['12:00', '0:00', '12 am']],
    ['9:05', ['09:05', '9.05', '0905'], ['905', '9:05 pm', '21:05', '9:50']],
    ['at 6:35 pm', ['18:35', '6:35pm'], ['6:35', 'at 6:35 am']],
    ['1.30', [], ['1:30', '1 30']],
    ['25:30', ['25 : 30'], ['2530', '1:30']],
    ['3:1', ['3 : 1'], ['31', '3.1', '1:3']],
  ]);
});

test('a number stands by its letters with or without a space, but not where code reads it another way', () => {
  assertMarks([
    ['10kg', ['10 kg', '10 KG'], ['1 0kg', '100 kg', '10 g', '10']],
    ['12 h 25 min', ['12h25min', '12h 25min'], ['12 h 52 min', '1225', '12 h 2 5 min']],
    ['2H2O', ['2 H2O'], ['H2O', '2 H20']],
    ['3 x 4 = 12', ['3x4=12'], ['34 = 12']],
    ['CO2', ['CO 2'], ['CO', 'CO22']],
    ['Apollo 11', ['Apollo11'], ['Apollo 1 1']],
    ['row 3', ['row3'], ['row 33']],
    ['row3', ['Row3'], ['row 3']],
    ['python3 run.py', ['Python3 run.py'], ['python 3 run.py']],
    ['cp file1 file2', [], ['cp file1file2']],
    ['LIMIT 5 OFFSET 10', ['limit 5 offset 10'], ['LIMIT5 OFFSET 10', 'LIMIT 5 OFFSET10']],
    ['return 0;', ['return 0'], ['return0;', 'return 1;']],
  ]);
});

test('in plain words a hyphen is a space, and a word in front may be left out', () => {
  assertMarks([
    ['T-shirt', ['t shirt'], ['tshirt', 'shirt']],
    ['x-y', ['x - y'], ['x y', 'xy']],
    ['x y', [], ['x-y', 'xy']],
    ['price - discount', ['price-discount'], ['price discount']],
    ['the end', ['end', 'at the end'], ['then end', 'ends']],
    ['at the top', ['the top', 'top', 'at top'], ['on top', 'the stop']],
    ['at night', ['night'], ['the night', 'a night']],
    ['a 10 kg weight', ['10kg weight'], ['10 kg']],
    ['A-level', ['A level'], ['level']],
    ['a 1', ['a1'], ['1']],
    ['a few', [], ['few']],
    ['a e i o u', [], ['e i o u']],
    ['a and b', [], ['and b']],
    ['a la playa', [], ['la playa']], // Spanish
    ['an der', [], ['der']], // German
  ]);
});

test('the marks round an answer do not count, but its own do', () => {
  assertMarks([
    ['gold', ['Gold.', 'gold .', '"gold."', "''gold''", '‘gold’', '`gold`.', 'gold!'], ['g old', 'golden', '-gold']],
    ["'gold'", ['gold', '"gold"', '‘gold’'], ["'gold '", "' gold'"]],
    ['Hello, world!', ['hello, world', 'Hello,world!'], ['Hello world!']],
    ['Oui !', ['oui'], ['non !', '!']],
    ["don't", ['don’t'], ['dont', 'do not']],
    ["dogs'", ['dogs’'], ['dogs', "dog's"]],
    ['.5', ['.5.'], ['5', '.55']],
    ['n!', ['n !', '"n!"', 'n!.'], ['n', '!n']],
    ['!x', ['! x'], ['x', 'x!']],
    ['-5 °C', ['-5°C'], ['5 °C']],
    ['C++', ['c++.'], ['C', 'C#']],
    ['cd ..', ['`cd ..`'], ['cd', 'cd .', 'cd..']],
    ['git add .', [], ['git add', 'git add.']],
    ["' '.join(words)", [], ["''.join(words)", 'join(words)']],
    ['`Hello ${name}`', [], ['Hello ${name}', '"Hello ${name}"']],
  ]);
});

test('a space beside a sign does not count, but where one makes other code it does', () => {
  assertMarks([
    // Operators.
    ['x != 5', ['x!=5'], ['x = 5', 'x == 5', 'x ! = 5']],
    ['n ** 2', ['n**2'], ['n * 2', 'n * * 2']],
    ['x -> y', ['x->y'], ['x - > y', 'x - y']],
    ['x <- 5', ['x<-5'], ['x < -5']], // R
    ['x < -5', ['x<-5', 'x < - 5'], ['x < 5']],
    ['int *p;', ['int* p;', 'int * p'], ['int p;', 'int **p;']], // C
    // Python.
    ["text.split(' ')", ["text.split( ' ' )"], ["text.split('')", 'text.split()']],
    ["print('a', end='')", ["print('a',end='')"], ["print('a', end=' ')"]],
    ["', '.join(words)", ["', '.join( words )"], ["','.join(words)"]],
    ["', '.join(a) + ', '.join(b)", ["', '.join(a)+', '.join(b)"], ["', '.join(a) + ','.join(b)"]],
    ['f"{name} is {age}"', [], ['f"{name}is{age}"', '"{name} is {age}"']],
    ["f'(x) + g'(x)", ["f'(x)+g'(x)"], ["f(x) + g'(x)"]], // no f-string, a derivative
    ["['kiwi', 'lime']", ["['kiwi','lime']", '[‘kiwi’, ‘lime’]'], ["['kiwi' 'lime']", '[kiwi, lime]']],
    ['x[i:j]', ['x[i : j]'], ['x[ij]', 'x[j:i]']],
    // SQL.
    ["WHERE name = 'Ana'", ["where name='Ana'"], ['WHERE name = Ana', "WHERE name = 'An a'"]],
    ['SELECT * FROM t', ['select*from t'], ['SELECT * FROMt', 'SELECT FROM t']],
    // The shell.
    ['ls -la', ['ls  -la'], ['ls-la', 'ls - la', 'ls la']],
    ['npm install --save-dev jest', [], ['npm install--save-dev jest', 'npm install --save -dev jest']],
    ['chmod +x run.sh', [], ['chmod+x run.sh', 'chmod x run.sh']],
    ['cd ~', [], ['cd~', 'cd']],
    ['ls *.txt', [], ['ls*.txt', 'ls * .txt']],
    ['rm -r notes/', [], ['rm -r notes /']],
    ['cat a.txt > b.txt', ['cat a.txt>b.txt'], ['cat a.txt >> b.txt']],
    ['ls 2> errors.txt', ['ls 2>errors.txt'], ['ls 2 > errors.txt']],
    ['[ -f a.txt ]', [], ['[-f a.txt]', '[ -f a.txt]']],
    ['[ -1, 2 ]', ['[-1, 2]'], ['[1, 2]']], // no test, a list
    // CSS and Markdown.
    ['div .note', ['DIV .note'], ['div.note', 'div note']],
    ['div.note', [], ['div .note']],
    ['a:hover', [], ['a :hover', 'a hover']],
    ['font-size: 12px', ['font-size:12px'], ['font-size: 12 px', 'font size: 12px']],
    ['12px', ['12 px'], ['21px']],
    ['# Title', [], ['#Title', 'Title']],
    ['#note', [], ['# note', 'note']],
    ['- milk', [], ['-milk', 'milk']],
    ['+ C', ['+C'], ['C']], // no list, a constant
  ]);
});

test('a long paste is compared at once', () => {
  const pastes = ['the moon pulls the sea, and 12 h 25 min later it is 6:35 pm. ', 'a', ' ', '.', "a'", '1 ', 'x.', 'a-'].map((s) => `x${s.repeat(100000 / s.length)}`);
  const began = performance.now();
  for (const paste of pastes) assert.ok(!sameText(paste, 'left join'));
  assert.ok(performance.now() - began < 2000, `${Math.round(performance.now() - began)} ms`);
});

// Every choice of three lessons that are not in this repository, and how its options are set.
const LESSONS = {
  'tides far-side 1': ['reading', "It sinks, because the Moon's side took the water", 'It piles up too, in a second bulge', 'It stays flat, because the Moon cannot reach it'],
  'tides far-side 1 again': ['reading', 'Nowhere: all the extra water is below the Moon', 'In a ring all the way round Earth', 'On the opposite side of Earth'],
  'tides high-to-low 1': ['reading', 'Earth turned and carried your beach out of the bulge', 'The Moon went halfway round Earth and took the bulge along', 'The bulge drained away into the deep sea for a while'],
  'tides high-to-low 1 again': ['reading', 'The Moon comes back over the beach', 'Earth turns the beach into the far bulge', 'A new bulge grows at the beach'],
  'tides next-high-tide 1': ['reading', 'The Moon passes over every beach twice in one day', 'The Sun pulls up the second high tide on its own side', 'There is a far bulge too, and beaches turn through both'],
  'joins count-join 1': ['code', '3', '4', '7', '12'],
  'joins count-join 1 again': ['code', '2', '3', '5', '15'],
  'joins left-join 1': ['code', '3', '4', '5', '7'],
  'joins left-join 1 again': ['code', '4', '5', '7', '9'],
  'joins where-trap 1': ['reading', 'Only Ana', 'Ana and Ben', 'Ana and Cho', 'Ana, Ben and Cho'],
  'joins where-trap 1 again': ['reading', 'Kites, Lanterns and Moss', 'Kites and Moss', 'Only Kites', 'Kites and Lanterns'],
  'bowline fix 1': ['reading', 'The big loop was wider than your hand', 'The long end was on top in the small loop', "The tail was longer than a hand's width"],
  'bowline fix 1 again': ['reading', 'Twist the small loop so the tail is on top', 'Pull the long end more gently', 'Make the big loop smaller'],
  'bowline fix 3': ['reading', 'Just before you pull the knot tight', 'Just before the tail goes back down the small loop', 'Just before the tail comes up through the small loop'],
  'bowline fix 3 again': ['reading', 'Just before the tail comes up through the small loop', 'Just before the tail goes behind the long end', 'Just before you pull the long end hard'],
};
// And of the three that are, by block and number.
const EXAMPLES = {
  'balisong-y2k': { 'check 1': 'reading', 'check 1 again': 'reading' },
  'python-basics': { 'check 1': 'code', 'check 2': 'code', 'check 2 again': 'code', 'check 3': 'code', 'check 4': 'code', 'practice 3': 'code' },
  quicksort: { 'check 1': 'code', 'check 1 again': 'code' },
};
const setIn = (options) => (looksLikeCode(options) ? 'code' : 'reading');

test('the options of six lessons: words in reading type, numbers and Python values in code type', async () => {
  for (const [name, [type, ...options]] of Object.entries(LESSONS)) assert.equal(setIn(options), type, name);
  for (const [name, types] of Object.entries(EXAMPLES)) {
    const { lesson } = JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
    for (const [at, type] of Object.entries(types)) {
      const [id, number, again] = at.split(' ');
      const block = lesson.blocks.find((b) => b.id === id);
      const q = (block.questions ?? block.problems)[number - 1];
      assert.equal(setIn((again ? q.again : q).options), type, `${name} ${at}`);
    }
  }
});

test('an apostrophe or a number in words is not code; a value, a string or a sum is', () => {
  const reading = [
    ["It's red", "It's blue"],
    ["The dogs' bowls", "The dog's bowl"],
    ["'Hello,' she said.", "'Hello', she said."],
    ["rock 'n' roll", 'jazz'],
    ['After 3 seconds', 'After 5 seconds'],
    ['10 kg', '12 kg'],
    ['6:35 pm', '7:00 pm'],
    ['3 row(s)', '4 row(s)'],
    ['Earth (the third planet)', 'Mars'],
    ['24-hour clock', '12-hour clock'],
    ['3', '5', 'It depends on how many numbers there are'],
    ['True', 'False'],
    ['x = 5', 'Is it a question?'], // one is a sentence
  ];
  const code = [
    ["'ab'", "'a b'", 'ab'],
    ['`AND`', '`ON`'],
    ['len(x)', 'x.len()', 'count(x)'],
    ['x == 5', 'x = 5'],
    ["name + '!'", 'name'],
    ["('a', 'b')", 'None'],
    ['n - 1', 'n', 'n + 1'],
    ['-1', '0', '1'],
    ['3', '4', 'None of these'],
  ];
  for (const options of reading) assert.ok(!looksLikeCode(options), options.join(' / '));
  for (const options of code) assert.ok(looksLikeCode(options), options.join(' / '));
});
