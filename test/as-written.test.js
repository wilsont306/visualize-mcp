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
    ['far bulge', ['the far bulge', 'a far bulge'], []],
    ['the far bulge', ['far bulge'], []],
    ['an hour', ['hour'], ['a hour']],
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

test('an answer that is all signs may have its spaces and a mark after it, and is no other sign', () => {
  const signs = ['+', '*', '/', '%', '**', '//', '++', '=', '==', '===', '!=', '<', '>', '<=', '>=', '<>', '=>', '->', '<-', '&', '&&', '|', '||', '^', '~', '+=', '-=', ':=', '$', '#', '##', '@', '_', '<<', '>>', '()', '[]', '{}', '[[]]', '()=>{}', '?->', '?=', '</>', '\\\\', '€', '°', '√'];
  const eachCounts = ['-', '--', '---', '.', '..', '...', '.-', '-.', '... --- ...', './', '../', ':', '::', ';', ';;', ',', '!', '!!', '?', '??', '?.', '?:', "'", '"', '"""'];
  const all = [...signs, ...eachCounts];
  for (const sign of all) assertMarks([[sign, [` ${sign} `, `\`${sign}\``], ['', ' ', ...all.filter((other) => other !== sign)]]]);
  for (const sign of signs) assertMarks([[sign, [`"${sign}"`, `'${sign}'.`, `"${sign}`, `${sign}"`, `\`${sign}\`.`, ...[...'.,;:!?'].flatMap((mark) => [sign + mark, `${sign} ${mark}`])], []]]);
  for (const sign of eachCounts) assertMarks([[sign, [], [...'.,;:!?'].map((mark) => sign + mark).filter((typed) => !all.includes(typed))]]);
  assertMarks([
    ['[]', ['[ ]', '[ ].', '[];'], ['[', '[.]']],
    ['{}', ['{ }', '{};'], ['{', '{{}}', '{[]}']],
    ['()', ['( )', '().'], ['(', '(())']],
    ['[[]]', ['[ [ ] ]', '[[ ]]'], ['[[]', '[][]']],
    ['({})', ['( { } )'], ['{}', '()']],
    ['() => {}', ['()=>{}', '() => { }', '()=>  {};', '() => {}.'], ['() -> {}', '() = > {}', '() => ()', '{} => ()']],
    ['{};', ['{}', '{ };', '{}.'], ['}', '{;}', ';']],
    ['!=', ['`!=`', '!=.'], ['! =', '!', '!!=']],
    ['==', [], ['= =', '=']],
    // A mark of its own, at the end or after a backslash, is no sentence's.
    ['$?', ['$?.'], ['$', '$!', '$ ?', '?']],
    ['*?', ['*?.'], ['*', '*.', '* ?']],
    ['\\.', ['\\.!'], ['\\', '\\?', '.', '\\..']],
    ['\\;', [], ['\\']],
    ['):', ['):.'], [')', ');', '(:']],
    ['- [ ]', ['- [ ].'], ['- []', '-[ ]', '[ ]']], // Markdown
    ['{{ }}', ['{{}}'], ['{ { } }', '{ }', '{{ }']], // a template
    [';', ['";"'], ['";;"', "';'."]],
    ['"', ['”'], ['""']],
    ["'", ['’'], ["'''"]],
    ["''", ['""'], ["' '", '``', '', ' ']],
    ['``', [], ["''", '""']],
    ["', '", ['", "'], ["','", ',']],
    [', ', ["', '", ','], [';']],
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
    ['12h25min', ['12 h 25 min'], []],
    ['1 2 3', [], ['123', '12 3']],
    ['50%', ['50 %'], ['50', '5 0%']],
    ['20 °C', ['20°C', '20 ° C'], ['20 °F', '20 C']],
    ['$5', ['$ 5', '$5.'], ['5', '$50']],
    ['√2', ['√ 2'], ['2']],
    ['2H2O', ['2 H2O'], ['H2O', '2 H20']],
    ['3 x 4 = 12', ['3x4=12'], ['34 = 12']],
    ['CO2', ['CO 2'], ['CO', 'CO22']],
    ['Ca2+', ['Ca 2+'], ['Ca+', 'Ca3+']],
    ['Apollo 11', ['Apollo11'], ['Apollo 1 1']],
    ['row 3', ['row3'], ['row 33']],
    ['row3', ['Row3'], ['row 3']],
    ['python3 run.py', ['Python3 run.py'], ['python 3 run.py']],
    ['cp file1 file2', [], ['cp file1file2']],
    ['LIMIT 5 OFFSET 10', ['limit 5 offset 10'], ['LIMIT5 OFFSET 10', 'LIMIT 5 OFFSET10', 'LIMIT-5 OFFSET 10']],
    ['return 0;', ['return 0'], ['return0;', 'return 1;']],
    ['brand 5', ['brand5'], ['brand 55']],
    ['2 by 4', ['2 by4'], []],
    ['0 auto', [], ['0auto']],
    // A name with a number in it, and a number with letters in it, are one piece.
    ['Uint8Array', ['uint8array'], ['Uint8 Array', 'Uint 8Array']],
    ['player2Score', [], ['player2 Score', 'player 2Score']],
    ['x1, xx1', ['x1,xx1'], ['x1, xx 1', 'x 1, xx1']],
    ['xx1, x1', [], ['xx1, x 1']],
    ['0xFF', ['0xff', '0XFF'], ['0x FF', '0 xFF', '0xF F']],
    ['0Xff', ['0xFF'], ['0X ff']],
    ['0x1F', ['0x1f'], ['0x 1F', '0x1 F', '0 x1F']],
    ['0xA', ['0xa'], ['0x A', '0 xA']],
    ['0b101', [], ['0b 101', '0 b101']],
    ['0o17', [], ['0o 17']],
    ['1e-5', ['1E-5'], ['1e -5', '1 e-5', '1e- 5']],
    ['1e+5', [], ['1e +5']],
    ['6.02E23', ['6.02e23'], ['6.02 E23', '6.02E 23']],
    ['0x5 = 0', ['0 x 5 = 0'], ['0x5 = 5']], // zero times five
    ...['sin', 'cos', 'tan', 'ln'].map((name) => [`${name}2x`, [`${name} 2x`], [`${name}2`]]),
    ['log2(8)', ['log2( 8 )'], ['log 2(8)']],
  ]);
  for (const word of ['select', 'limit', 'top', 'between', 'order by', 'group by', 'first', 'next', 'interval', 'and', 'or', 'not', 'in', 'is', 'if', 'elif', 'elsif', 'unless', 'while', 'until', 'when', 'then', 'else', 'yield', 'void', 'case', 'goto', 'assert', 'print', 'puts', 'echo']) assertMarks([[`${word} 5`, [], [`${word}5`]]]);
  for (const word of ['and', 'or', 'offset', 'then', 'else', 'end', 'as', 'from']) assertMarks([[`5 ${word} x`, [], [`5${word} x`]]]);
  assertMarks([['5 orders', ['5orders'], []]]);
  // A size of its own is a number and a unit. In a list or in brackets it is CSS, which takes no space there.
  for (const unit of ['px', 'rem', 'em', 'vw', 'vh', 'fr', 'deg']) {
    assertMarks([
      [`12${unit}`, [`12 ${unit}`], [`21${unit}`]],
      [`0 1.5${unit}`, [], [`0 1.5 ${unit}`, `01.5${unit}`]],
      [`2${unit} 0`, [], [`2 ${unit} 0`, `2${unit}0`]],
      [`f(3, 2${unit})`, [`f(3,2${unit})`], [`f(3, 2 ${unit})`]],
      [`f(2${unit})`, [`f( 2${unit} )`], [`f(2 ${unit})`]],
    ]);
  }
  for (const word of ['solid', 'dashed', 'dotted', 'auto']) assertMarks([[`1px ${word}`, [], [`1 px ${word}`]]]);
  assertMarks([
    ['600px wide', ['600 px wide'], ['600 wide']],
    ['10% 20px', [], ['10% 20 px']],
    ['10em, 20em', [], ['10em, 20 em', '10 em, 20em']],
    ['a 12px b', ['a 12 px b'], []],
    ['1 2degrees', ['1 2 degrees'], []],
    ['x12px 0', [], ['x12 px 0']],
  ]);
});

test('in plain words a hyphen is a space', () => {
  assertMarks([
    ['T-shirt', ['t shirt'], ['tshirt', 'shirt']],
    ['T shirt', ['T-shirt'], []],
    ['plan B', ['plan-B'], ['planB']],
    ['plan-B', ['plan B'], []],
    ['10 well-known, old towns', ['10 well known, old towns'], []],
    ['x-y', ['x - y'], ['x y', 'xy']],
    ['x y', [], ['x-y', 'xy']],
    ['price - discount', ['price-discount'], ['price discount']],
    ['`left-join`', ['left join'], ['leftjoin']],
    ['.card-title', ['card-title'], ['.card title', 'card title']],
    [':first-child', ['first-child'], [':first child']],
    ['--dry-run', [], ['--dry run', '--dryrun']],
    ['join table1 table2', [], ['join table1-table2', 'join table1table2']],
  ]);
});

test('a "the", "a", "an" or "at" in front may be left out, but not an "a" that is a name or a word of another language', () => {
  const keepTheirA = (...rests) => assertMarks(rests.map((rest) => [`a ${rest}`, [`a ${rest}.`], [rest]]));
  assertMarks([
    ['the end', ['end', 'at the end'], ['then end', 'ends']],
    ['at the top', ['the top', 'top', 'at top'], ['on top', 'the stop']],
    ['at night', ['night'], ['the night', 'a night']],
    ['at -5 °C', ['-5 °C'], ['5 °C']],
    ['a 10 kg weight', ['10kg weight'], ['10 kg']],
    ['a 3 × 4 grid', ['3 × 4 grid'], []],
    ['a taxi', ['taxi'], []],
    ['an eel', ['eel'], []],
    ['if statement', ['a if statement', 'an if statement'], ['statement']],
    // Before one letter, with a word after it.
    ['T cell', ['a T cell', 'the T cell', 'a T-cell'], ['cell', 'a cell', 'a B cell']],
    ['a T cell', ['T cell'], ['cell']],
    ['C major chord', ['a C major chord'], ['a C minor chord']],
    ['C++ program', ['a C++ program'], ['a C program']],
    ['C# program', ['a C# program'], ['a C program']],
    ['G7 chord', ['a G7 chord'], ['a G chord']],
    ['B♭ major chord', ['a B♭ major chord'], ['a B major chord']],
    ['F♯ minor chord', ['an F♯ minor chord', 'a F♯ minor chord'], []],
    ['H2O molecule', ['a H2O molecule'], ['a HO molecule']],
    ['A-level', ['A level'], ['level']],
    // But two letters, or a letter and a number, are an answer of two parts.
    ['B', [], ['A B', 'a b']],
    ['a b', [], ['b']],
    ['a 1', ['a1'], ['1']],
    ['a b c', [], ['b c', 'a bc']],
    ['a e i o u', [], ['e i o u']],
    ['a b and c', [], ['b and c']],
    ...['all', 'first', 'last', 'least', 'most', 'once'].map((rest) => [`at ${rest}`, [], [rest]]),
    ['last', [], ['at last']],
    ['at least 5', ['least 5'], ['at most 5']],
    ['at the last', ['the last', 'last'], []],
    ['at a few', [], ['few']],
  ]);
  keepTheirA('few', 'little');
  // A name in code or in a sum.
  keepTheirA('and 1', 'or 1', 'in words', 'is None', 'if x else b', 'as total', 'ASC', 'DESC', 'not in words', 'for x in words', 'BETWEEN 1 AND 5', "LIKE 'x%'", 'like "x%"', 'to the 5', 'JOIN b ON a.id = b.id', 'plus b = c');
  for (const kind of ['LEFT', 'RIGHT', 'FULL', 'INNER', 'OUTER', 'CROSS', 'NATURAL', 'LEFT OUTER']) assertMarks([[`a ${kind} JOIN b`, [], [`${kind} JOIN b`]], [`a ${kind} join`, [`${kind} join`], []]]);
  for (const sign of ['plus', 'minus', 'times', 'over', 'by', 'divided by', 'multiplied by', 'mod', 'div', 'equals', 'sub', 'cross', 'dot', 'to', 'vs', 'xor', 'implies', 'then', 'union', 'intersect', 'except']) keepTheirA(`${sign} b`, `${sign} 20`);
  assertMarks([
    ['A JOIN B', [], ['JOIN B']],
    ['a for loop in Python', ['for loop in Python'], []],
    ['a like button', ['like button'], []],
    ['a to-do list', ['to-do list'], []],
    ['a plus sign', ['plus sign'], []],
    ['a times table', ['times table'], []],
    ['a function of x', ['function of x'], ['x']],
    ['a silent e', ['silent e'], []],
    ['a line from a to b', ['line from a to b'], []],
    ['a dot 2x wide', ['dot 2x wide'], []],
    // A note or a blood group. But "a minor" is a person.
    ...['minor', 'major', 'flat', 'sharp', 'natural', 'positive', 'negative'].map((rest) => [`A ${rest}`, [`a ${rest}`, `A-${rest}`], [rest]]),
    ['A flat major', ['A-flat major'], ['flat major', 'A major']],
    ['A sharp minor', [], ['sharp minor']],
    ['A Minor.', ['a minor'], ['minor']],
    ['`A minor`', [], ['minor']],
    ['a minor', ['minor'], []],
    ['A negative number', ['negative number'], []],
    ['A minority', ['minority'], []],
    ...['Bm E', 'Bb', 'C#m', 'D♯m D♭m', 'E flat', 'F sharp', 'Dmaj7', 'Gmin', 'Bdim7', 'Caug', 'Fsus4', 'D Em', 'B7 Em'].map((rest) => [`A ${rest}`, [], [rest]]),
    ['A DM', ['DM'], []],
    ['A Bad idea', ['bad idea'], []],
  ]);
  // Spanish, Italian and Czech.
  keepTheirA('la una', 'las dos', 'los padres', 'mi madre', 'mis padres', 'tu madre', 'tus padres', 'su madre', 'sus padres', 'ti', 'ty', 'vy', 'ella', 'ellas', 'ellos', 'nosotros', 'nosotras', 'usted', 'ustedes', 'quien');
  keepTheirA('Juan le gusta', 'Ana y Luis les gusta', 'Juan te presento', 'todos nos gusta', 'clase', 'tiempo', 'veces', 'menudo', 'casa', 'scuola', 'destra', 'sinistra', 'domani', 'presto', 'dopo', 'piedi', 'casa mia', 'Juan', 'Madrid', 'Barcelona', 'Roma', 'Milano');
  keepTheirA('comer', 'beber', 'leer', 'ver', 'hacer', 'correr', 'aprender', 'estudiar', 'trabajar', 'bailar', 'cantar', 'hablar', 'viajar', 'comprar', 'jugar', 'nadar', 'cocinar', 'visitar', 'descansar', 'tomar', 'cenar', 'salir', 'dormir', 'vivir', 'escribir');
  keepTheirA('mangiare', 'studiare', 'lavorare', 'giocare', 'dormire', 'vedere', 'comer una pizza');
  // French, Latin and German.
  keepTheirA('mangé', '20 ans', 'faim', 'soif', 'peur', 'froid', 'chaud', 'sommeil', 'raison', 'besoin', 'envie', 'fini', 'choisi', 'dormi', 'servi', 'suivi', 'grandi', 'vendu', 'attendu', 'perdu', 'eu', 'vu', 'lu', 'bu', 'pu', 'voulu', 'connu', 'couru', 'tenu', 'ouvert', 'offert', 'fait', 'pris', 'appris', 'compris', 'dit');
  keepTheirA('priori', 'posteriori', 'fortiori', 'cappella');
  assertMarks([
    ['comer', [], ['a comer']],
    ['tiempo', [], ['a tiempo']],
    ['an der Wand', [], ['der Wand']],
    ['an einem Tag', [], ['einem Tag']],
    // English words that begin or end as those do.
    ...['type', 'tie', 'cellar', 'verb', 'version', 'number', 'guitar', 'domain', 'presentation', 'class', 'case', 'user', 'chance', 'factory', 'digit', 'letter to me', 'plan for us', 'priority', 'day at the beach', 'Roma tomato', 'pie'].map((rest) => [`a ${rest}`, [rest], []]),
  ]);
});

test('the marks round an answer do not count, but its own do', () => {
  const before = [...'.,;:?\'"'];
  const after = ['\'', '"', ...'.,;:!?'].concat([...'.,;:!?'].map((mark) => ` ${mark}`));
  for (const answer of ['gold', 'x1']) assertMarks([[answer, [...before.map((mark) => mark + answer), ...after.map((mark) => answer + mark)], []]]);
  assertMarks([
    ['gold', ['Gold.', 'gold .', '"gold."', "''gold''", '‘gold’', '`gold`.', 'gold!'], ['g old', 'golden', '-gold']],
    ["'gold'", ['gold', '"gold"', '‘gold’'], ["'gold '", "' gold'"]],
    ['"gold"', ['gold', "'gold'", '“gold”'], ['"gold "', '" gold"']],
    ['Hello, world!', ['hello, world', 'Hello,world!'], ['Hello world!']],
    ['Oui !', ['oui'], ['non !', '!']],
    ['no', ["'No'", "'no", 'no?'], ['on']],
    ["don't", ['don’t', "'don't'"], ['dont', 'do not']],
    ["'don't'", ["don't"], ['dont']],
    ['.5', ['.5.', '.5!', '.5?', '".5"!'], ['5', '.55']],
    ['.py', ['py'], ['.txt']],
    ['...list', ['... list', '`...list`', '...list !'], ['list', '..list', '.list']],
    ['...and so on', ['and so on'], []],
    ['blue', ['...blue', '... blue'], []],
    ['n!', ['n !', '"n!"', 'n!.', 'n!?'], ['n', '!n', 'n!!']],
    ['5!!', ['5!!.'], ['5!', '5']],
    ['5!', ['5 !'], ['5!!', '5']],
    ['(n-1)!', ['(n-1) !'], ['(n-1)']],
    ['!x', ['! x'], ['x', 'x!']],
    ['-5 °C', ['-5°C', '−5 °C'], ['5 °C']],
    ['it’s', ["it's"], ['its']],
    ['1914–1918', ['1914-1918', '1914 - 1918'], ['1914 1918', '1918-1914']],
    ['’', [], ["'"]],
    ['C++', ['c++.', 'C ++'], ['C', 'C#', 'C + +']],
    ['C#', ['C #'], ['C']],
    ['Cl-', ['Cl -'], ['Cl']],
    ['-x', ['- x'], ['x']],
    ['+ C', ['+C'], ['C']],
    ['+x', [], ['+ x']],
    ['+cat', [], ['+ cat']],
    ['cd ..', ['`cd ..`'], ['cd', 'cd .', 'cd..']],
    ['cd ../..', [], ['cd ../', 'cd ..']],
    ['./run.sh', ['./run.sh.'], ['/run.sh', '../run.sh', './ run.sh']],
    [':wq', ['wq'], [':w']],
    ['?page=2', [], ['page=2', '?page = 2']],
    ['page=2', ['?page=2', 'page = 2'], []],
    ['J. K. Rowling', ['J.K. Rowling', 'J.K.Rowling'], ['K. J. Rowling']],
    ['J.K. Rowling', ['J. K. Rowling'], ['K.J. Rowling']],
    ['index.d.ts', [], ['index. d.ts', 'index.d. ts']],
    ['git add .', ['git add .!'], ['git add', 'git add.', 'git add ..']],
    ['sudo !!', ['sudo !!.'], ['sudo', 'sudo !', 'sudo!!']],
    ['end\\.', ['end\\.!'], ['end\\', 'end\\?', 'end.']],
    // A quote or a mark after code that ends in a quote.
    ["WHERE city = 'Rome'", ["WHERE city = 'Rome';", "'WHERE city = 'Rome'", "'WHERE city = 'Rome''"], ["WHERE city = 'Rome", "WHERE city = 'Rome'';", 'WHERE city = Rome']],
    ['f"{x:.2f}"', ['f"{x:.2f}"!', 'f"{x:.2f}""'], ['f"{x:.2f}', '"{x:.2f}"']],
    ['"3" + "4"', ['""3" + "4""', '"3" + "4"!'], ['3" + "4', '"3" + "4', '3 + 4']],
    ['gold', ['`gold` .', '`gold`!'], []],
    ["' '.join(words)", [], ["''.join(words)", 'join(words)']],
    ['`Hello ${name}`', [], ['Hello ${name}', '"Hello ${name}"']],
  ]);
});

test('a unit of a height or an angle may have a space beside it, and the last may be left out', () => {
  assertMarks([
    [`5'10"`, [`5'10`, `5’10”`, `5′10″`, `5′ 10″`, `5' 10"`, `5' 10`, `5 ' 10 "`, `5'10''`, `5'10.`, `5'10!`, `5'10"!`, `"5'10""`, `"5'10"`], [`5'11`, '510', '5 10', `5'`, `10"`, `5"10'`, `5'10'`, `5 10"`, `5"10"`]],
    [`5' 10"`, [`5'10"`, `5'10`], ['5 10']],
    ['5′10″', [`5'10"`, `5' 10`, '5′ 10″'], [`5'11"`]],
    [`5'10''`, [`5'10"`, `5' 10`], [`5'10'`]],
    ["6'", ["6 '", '6’', "6'.", "'6''"], ['6', '6"', "6''", "9'"]],
    ['12"', ['12 "', '12”', "12''"], ['12', "12'", '21"']],
    [`40° 26' 46"`, [`40° 26' 46`, `40°26'46"`, `40 ° 26 ' 46 "`], [`40° 46' 26"`, '40 26 46', `40° 26 46"`, `40° 26' 46'`]],
    ["51°30'", ['51°30', "51° 30'", '51° 30'], ['51 30', '5130', '51°30"', "51'30"]],
    [`40°26'46"N`, [`40° 26' 46" N`], [`40°26'46N`]],
    ['9" by 13"', ['9" by 13', "9'' by 13''", '9"by13"'], ['9 by 13', "9' by 13'", '13" by 9"']],
    ['8.5"x11"', ['8.5" x 11"', '8.5"x11', '8.5" x 11'], ['8.5x11"', '8.5"x12"', '11"x8.5"', "8.5'x11'"]],
    ["5'-ATG-3'", ["5' - ATG - 3'", "5'-ATG-3"], ["3'-ATG-5'", '5-ATG-3']], // DNA
    [`1' = 12"`, [`1'=12"`], [`1' = 12`, `1 = 12"`]],
    // After a letter it is a derivative, or an apostrophe.
    ["y''", ['y"', 'y″', "y''.", "y ''"], ["y'", 'y', "y'''"]],
    ["f''(x)", ['f"(x)', "f'' (x)"], ["f'(x)", "f' '(x)"]],
    ["(uv)''", ['(uv)"'], ["(uv)'"]],
    ["(uv)' = u'v + uv'", ["(uv)'=u'v+uv'"], ["(uv)' = u'v + uv", "(uv)' = u'v - uv'", "uv' = u'v + uv'"]],
    ["y'+y''", ["y' + y''", 'y\'+y"'], ["y'+y'", "y' y''", "y'+y"]],
    ["x1' + x2'", ["x1'+x2'"], ["x1' + x2", "x1' + x2''"]],
    ["a_1' + a_12'", [], ["a_1' + a_12"]],
    ["x_r' + yr' + r'", ["x_r'+yr'+r'"], ["x_r' + yr + r'"]],
    ["dogs'", ['dogs’', "dogs'!", "'dogs''"], ['dogs', "dog's", 'dogs"', "dogs''"]],
    ["'s", ['’s', "'s.", `"'s"`, "`'s`"], ['s', "s'", "'", "''s", "'S's"]],
    ["'re", ["'re!", " ’RE "], ['re', "r'e", "re'"]],
    ["'90s", ['’90s', '90s'], ["'80s"]],
    ["the dogs' sleeping bag", ["dogs' sleeping bag", "the dogs' sleeping-bag", "the dogs' sleeping bag'"], ["the dogs'sleeping bag", 'the dogs sleeping bag']],
    // And in code it opens or closes a string.
    ["'12' + '34'", ["'12'+'34'"], ["'12' + '34", '12 + 34', "'12 ' + '34'"]],
    ['{print $1" "$2}', [], ['{print $1""$2}', '{print $1 $2}']],
    ['{print $1"and "$2}', [], ['{print $1" and "$2}']],
    ["don't write 'a,b'", [], ["don't write 'a, b'"]],
    ['r"a,b"', [], ['r"a, b"', "r''a,b''"]],
    ["r'(a), (b)'", [], ["r'(a),(b)'"]],
    ["f'{a}, {b} cats'", [], ["f'{a},{b} cats'"]],
    ["re.compile(r'(a)-(b)')", ["re.compile( r'(a)-(b)' )"], ["re.compile(r'(a) - (b)')"]],
    ["r'(t) = 2t", ["r'(t)=2t", "r' (t) = 2 t"], ['r(t) = 2t']], // no raw string, a derivative
  ]);
});

test('an operator may have a space on both sides or none, but no space inside it', () => {
  for (const sign of ['==', '===', '!=', '!==', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', ':=', '->', '=>', '**', '//', '&&', '||', '??', '<<', '>>', '<>', ...'=+*%&^<>×÷·⋅±≈≡≤≥≠→⇒⇔↔∈∉∪∩⊂⊆∧∨⊕⇌']) {
    const [tight, spaced] = [`x${sign}2`, `x ${sign} 2`];
    assertMarks([
      [tight, [spaced, `x ${sign}2`], [`x${sign}${sign}2`, 'x2', 'x 2']],
      [spaced, [tight, `x${sign} 2`], sign.length > 1 ? [`x ${[...sign].join(' ')} 2`, `x ${sign.slice(1)} 2`] : []],
    ]);
  }
  // A value may begin with a sign or a bracket of its own.
  for (const value of ['-3', '+3', '±3', '!y', '*y', '&y', '$y', '@y', '~y', '√2', '|y|', '\\pi', '_y', '(y)', '[y]', '{y}', "'y'"]) {
    assertMarks([
      [`x = ${value}`, [`x=${value}`], [`x ${value}`]],
      [`x.a=${value}`, [`x.a = ${value}`], [`x.a${value}`]],
    ]);
  }
  assertMarks([['x=5', ['x = 5'], ['x5', 'x 5']], ['y=mx+b', ['y = mx + b'], ['y=mxb']]]);
  assertMarks([
    ['n-1', ['n - 1'], ['n1', 'n 1', '1-n']],
    ['1/n', ['1 / n'], ['1n', '1 n']],
    ['3:1', ['3 : 1'], ['31', '3 1']],
    ['(x+1)(x-1)', ['(x + 1)(x - 1)'], ['(x+1)(x+1)', '(x+1)-(x-1)']],
    ['a ? b : c', ['a?b:c'], ['a : b ? c']],
    ['x = -3', ['x = - 3'], ['x = 3']],
    ['x > .5', ['x>.5'], ['x > 5']],
    ['a > #b', ['a>#b'], ['a > b']],
    ['a | b', ['a|b'], ['a || b', 'a b']],
    // Between letters a - or / may be part of a name, and so may a colon.
    ['km/h', ['km / h'], ['km/ h', 'kmh', 'h/km']],
    ['docs/plan.md', [], ['docs/ plan.md', 'docs /plan.md']],
    ['my-file.txt', [], ['my -file.txt', 'my - file.txt', 'my file.txt']],
    ['plan-b.txt', [], ['plan - b.txt']],
    ['a:hover', [], ['a: hover', 'a :hover', 'a hover']],
    ['h1:hover', [], ['h1: hover', 'h1 :hover', 'h1 hover']],
    ['h1::before', [], ['h1:: before', 'h1 ::before']],
    ['1:n', ['1 : n'], ['1n']],
    ['localhost:3000', [], ['localhost: 3000', 'localhost 3000']],
    ['cat|dog', [], ['cat | dog', 'cat dog']], // a regular expression
    ['\\d+', [], ['\\d +', '\\d']],
  ]);
});

test('a minus may have a space before the number or the letter it belongs to, but not the dash of an option', () => {
  for (const sign of '=<≤>≥≠≈→∈×·÷') {
    assertMarks([
      [`x ${sign} -5`, [`x ${sign} - 5`, `x${sign}-5`], [`x ${sign} 5`]],
      [`x ${sign} -a`, [`x ${sign} - a`, `x${sign}-a`], [`x ${sign} a`]],
      [`x ${sign} - a`, [`x ${sign} -a`, `x${sign}-a`], [`x ${sign} a`]],
      [`x ${sign} ±a`, [`x ${sign} ± a`, `x${sign}±a`], [`x ${sign} a`]],
    ]);
  }
  for (const name of ['x', 'b', 'sin x', 'cos x', 'tan x', 'ln x', 'log x', 'kx + 3', 'GMm/r', 'dy / dx', 'ab^2', 'uv · w', 'ab × c']) assertMarks([[`-${name}`, name === 'b' ? [] : [`- ${name}`], [name, `--${name}`]]]);
  for (const word of ['and', 'or', 'to', 'from', 'than', 'is']) assertMarks([[`${word} -3`, [`${word} - 3`], [`${word} 3`]]]);
  for (const word of ['return', 'else', 'and', 'or', 'not']) assertMarks([[`${word} -x + 1`, [`${word} -x+1`], [`${word} x + 1`, `${word}-x + 1`]]]);
  for (const before of '([{,;=<≤>≥≠≈→∈*×·/÷^+') assertMarks([[`x${before}-5`, [`x${before}- 5`], [`x${before}5`]]]);
  for (const value of ['5', '.5', '(a + b)', '√5', '|b|']) assertMarks([[`x = -${value}`, [`x = - ${value}`, `x=-${value}`], [`x = ${value}`]]]);
  assertMarks([
    ['-b / (2a)', ['-b/(2a)', '- b / (2a)'], ['b / (2a)', '-b / 2a']],
    ['x = -b / (2a)', ['x = - b / (2a)', 'x=-b/(2a)'], ['x = b / (2a)', 'x - b / (2a)']],
    ['(-b ± √(b² - 4ac)) / (2a)', ['(- b ± √ (b² - 4ac)) / (2a)', '(-b±√(b²-4ac))/(2a)'], ['(b ± √(b² - 4ac)) / (2a)', '-b ± √(b² - 4ac) / (2a)']],
    ['f(-x) = -f(x)', ['f(- x) = - f(x)', 'f(-x)=-f(x)'], ['f(-x) = f(x)']],
    ['(3, -y)', ['(3, - y)', '(3,-y)'], ['(3, y)', '(-3, y)']],
    ['{-1, 1}', ['{- 1, 1}', '{-1,1}'], ['{1, 1}']],
    ['3 × -2', ['3 × - 2', '3×-2'], ['3 - 2']],
    ['5 - -3', ['5 - - 3', '5--3'], ['5 - 3', '5 + 3']],
    ['-£5', ['- £5', '-£ 5'], ['£5', '+£5']],
    ['x = -£5', ['x = - £5', 'x=-£5'], ['x = £5']],
    ['£5 - £3', ['£5-£3'], ['£5 £3', '£5 + £3']],
    ['£5-£3', ['£5 - £3'], ['£5£3']],
    ['5 € - 3 € = 2 €', ['5€-3€=2€', '5€ - 3€ = 2€'], ['5 € + 3 € = 2 €', '5 - 3 = 2']],
    ['$x = -$y', ['$x = - $y', '$x=-$y'], ['$x = $y', '$x = - y']],
    ['$x=-$y', ['$x = -$y'], ['$x=$y']],
    ['50 % + 20 %', ['50%+20%'], ['50 % - 20 %']],
    ['20 ° ± 5 °', ['20°±5°'], ['20 ± 5']],
    ['10 % -3', ['10%-3'], ['10 % 3']],
    ['f $ g x', ['f$g x'], ['f g x']],
    ['2^-1', ['2^ -1', '2^- 1'], ['2^1', '2-1']],
    ['y = -|x|', ['y = - |x|', 'y=-|x|'], ['y = |x|']],
    ['x = ±√2', ['x=±√2', 'x = ± √2', 'x = ±√ 2'], ['x = √2', 'x = -√2', 'x = ±2']],
    ['x=-√2', ['x = -√2'], ['x=√2']],
    ['x=-|y|', ['x = -|y|'], ['x=|y|']],
    ['x > -.5', ['x>-.5'], ['x > .5', 'x > -5']],
    ['√(x)', ['√ (x)', '√( x )'], ['(x)']],
    ['±a', ['± a'], ['a', '-a']],
    ['-cos 2x', ['-cos2x'], ['cos 2x']],
    ['-ln 2', ['-ln2'], ['ln 2']],
    ['-i, i', ['-i,i'], ['i, i', '-i i']],
    ['-a, -b', ['-a,-b'], ['a, b']],
    ['p ∧ ¬q', ['p∧¬q', 'p ∧ ¬ q'], ['p ∧ q']],
    ['p∧¬q', ['p ∧ ¬q'], ['p∧q']],
    ['x²', ['x ²'], ['x2', 'x 2']],
    ['kq₁q₂', ['kq₁ q₂'], ['kq1q2']],
    // In a sum mv and cp are no commands.
    ...['-', '+', '/', '^', '·', '×', '÷', '±', '≤', '≥', '≠', '≈', '→', '∈', '<=', '>=', '!='].map((sign) => [`mv ${sign} mu`, [`mv${sign}mu`], ['mv mu', 'mvmu']]),
    ['Cp - Cv = R', ['Cp-Cv=R'], ['Cp Cv = R']],
    ['mv != 0', ['mv!=0'], ['mv ! = 0', 'mv = 0']],
    ['mv * ../', [], ['mv *../']],
    ['cp - √(x)', ['cp-√(x)'], []],
    ['mv - (m + 1)', ['mv-(m+1)'], []],
    ['cd / && ls', [], ['cd/ && ls', 'cd/&&ls']],
    ['cd - && ls', [], ['cd- && ls']],
    // A line of a list, an option, a name, an arrow and a text are none either.
    ['- milk', [], ['-milk']],
    ['- a', [], ['-a']],
    ['-j4', [], ['- j4']],
    ['-i.bak', [], ['- i.bak']],
    ['-std=c99', [], ['- std=c99']],
    ['-login=x', [], ['- login=x']],
    ['y = --x', [], ['y = - -x', 'y = -- x']],
    ['-webkit-box', [], ['- webkit-box']],
    ['-a | b', [], ['- a | b'].slice(1)],
    ['x <- 5', ['x<-5'], ['x < -5', 'x < - 5']],
    ['x <- y', ['x<-y'], ['x < -y', 'x < - y']],
    ['CFLAGS=-O2', [], ['CFLAGS=- O2']],
    ['x=-$a', [], ['x =-$a', 'x = -$a']],
    ['x=-$1', [], ['x =-$1', 'x = -$1']],
    ['monitor -t 5s', [], ['monitor -t 5 s', 'monitor - t 5s']],
    ['if (-d $dir) {', [], ['if (- d $dir) {']],
    ["if (-e 'a') {", [], ["if (- e 'a') {"]],
    ['(-f a.txt)', [], ['(- f a.txt)']],
    ['(-f .a)', [], ['(- f .a)']],
    ['(-f /a)', [], ['(- f /a)']],
    ['(-f ~/a)', [], ['(- f ~/a)']],
    ['npm ls [-g]', [], ['npm ls [- g]']],
    ['[-g]', [], ['[- g]']],
    ['m/^-a$/', [], ['m/^- a$/']],
    ['cat <<-EOF', [], ['cat <<- EOF']],
    ['<code>-c</code>', [], ['<code>- c</code>']],
  ]);
});

test('in code a space counts, but for the places where one changes nothing', () => {
  assertMarks([
    // Python.
    ["text.split(' ')", ["text.split( ' ' )", "text.split (' ')"], ["text.split('')", 'text.split()', "text. split(' ')"]],
    ["print('a', end='')", ["print('a',end = '')"], ["print('a', end=' ')", "print('a' end='')"]],
    ["', '.join(a) + ', '.join(b)", ["', '.join(a)+', '.join(b)"], ["', '.join(a) + ','.join(b)"]],
    ['f"{name} is {age}"', [], ['f"{name} is{age}"', '"{name} is {age}"', 'f "{name} is {age}"']],
    ["f'(x) + g'(x)", ["f'(x)+g'(x)"], ["f(x) + g'(x)"]], // no f-string, a derivative
    ["r'(t) + s'(t)", ["r'(t)+s'(t)"], ["r(t) + s'(t)"]],
    ["['kiwi', 'lime']", ["['kiwi','lime']", "[ 'kiwi', 'lime' ]", '[‘kiwi’, ‘lime’]'], ["['kiwi' 'lime']", '[kiwi, lime]']],
    ['{"a": 1}', ['{"a":1}', '{ "a" : 1 }'], ['{"a", 1}', '{a: 1}']],
    ['x[i:j]', ['x[i : j]', 'x [i:j]', 'x[ i:j ]'], ['x[ij]', 'x[j:i]']],
    ['for _ in range(3):', ['for _ in range( 3 ):'], ['for_in range(3):', 'for _in range(3):']],
    ['photo.jpg', [], ['photo. jpg', 'photo .jpg', 'phot o.jpg']],
    // SQL.
    ["WHERE name = 'Ana'", ["where name='Ana'"], ['WHERE name = Ana', "WHERE name = 'An a'", "WHEREname = 'Ana'"]],
    ['SELECT * FROM t', ['select*from t'], ['SELECT * FROMt', 'SELECT FROM t']],
    ['SELECT COUNT(*) FROM t', ['select count(*)from t', 'SELECT COUNT( * ) FROM t'], ['SELECT COUNT(*) FROMt', 'SELECTCOUNT(*) FROM t']],
    ['x IN (1, 2)', ['x in(1,2)'], ['x IN (12)', 'xIN (1, 2)']],
    ['BETWEEN 1 AND 10', ['between 1 and 10'], ['BETWEEN 1AND 10', 'BETWEEN1 AND 10']],
    // JavaScript, C and a spreadsheet.
    ['`${a} + ${b}`', [], ['`${a}+${b}`']],
    ['if (a) { b(); }', ['if(a){ b(); }'], ['if a { b(); }']],
    ['// note', ['//note'], ['/ / note', '/ note']],
    ['/* note */', ['/*note*/'], ['/ * note */', '/* note * /']],
    ['/* */', ['/**/'], ['/* * /']],
    ['/** note */', ['/** note*/'], ['/* * note */', '/* note */']],
    ['/// note', [], ['// / note', '// note']],
    ['i++', ['i ++'], ['i + +', 'i+']],
    ['for (let i = 0; i < 5; i++) {', ['for(let i=0;i<5;i ++){', 'for (let i = 0; i < 5; i++){'], ['for (let i = 0; i < 5; i+ +) {', 'for (let i = 0; i < 5; ++i) {', 'for (let i = 0, i < 5, i++) {']],
    ...['++', '--'].flatMap((sign) => [
      [`a[i${sign}]`, [`a[i ${sign}]`], [`a[${sign}i]`]],
      [`x${sign}, y`, [`x ${sign}, y`], [`x${sign[0]}, y`]],
      [`x${sign}; y`, [`x ${sign}; y`], []],
    ]),
    ['} else {', ['}else{', '}else {', '} else{'], ['else {', '} else', '}el se{']],
    ['}else{', ['} else {'], []],
    ['} catch (e) {', ['}catch(e){'], ['} catch {']],
    ['} finally {', ['}finally{'], []],
    ['do { x++; } while (x < 5);', ['do{x++;}while(x<5);'], ['do { x++; } while (x > 5);']],
    ['{x} elsewhere', [], ['{x}elsewhere']],
    ['(int) x', ['(int)x', '( int ) x'], ['int x', '(int x)']],
    ['[Ne] 3s2 3p4', ['[Ne]3s2 3p4', '[ Ne ] 3s2 3p4'], ['[Ar] 3s2 3p4', '[Ne] 3s23p4', 'Ne 3s2 3p4']], // chemistry
    ...['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'].map((gas) => [`[${gas}]4s2`, [`[${gas}] 4s2`], [`${gas} 4s2`]]),
    ['[x] 5 eggs', [], ['[x]5 eggs']],
    ['(int)_x', ['(int) _x'], []],
    ['Fe(OH)3', ['Fe(OH) 3'], ['Fe(OH)2', 'FeOH3']],
    ['a-f(x)', ['a-f (x)'], ['a-fx']],
    ['if (x) return y;', ['if(x)return y'], ['if (x) returny', 'if x return y']],
    ['x := f(5)', ['x:=f(5)', 'x := f (5)'], ['x = f(5)']],
    ['List<String> names', ['List <String> names'], ['List String names', 'List(String) names']],
    ['new Map<String, Integer>()', ['new Map <String,Integer>()'], ['new Map<Integer, String>()']],
    ['int *p;', ['int* p;', 'int * p'], ['int p;', 'int **p;']],
    ['#include <stdio.h>', ['#include<stdio.h>'], ['#include < stdio.h>', '#include stdio.h']],
    ['void f(vector<int>& v) { }', ['void f(vector<int>& v) {}'], ['void f(vector<int> v) { }']],
    ['{a},{b}.c + d', ['{a}, {b}.c+d'], ['{a,b}.c + d']],
    ['/{a}/{b}, c', ['/{a}/{b},c'], []],
    ['{{1}, {2}}', ['{ {1}, {2} }', '{{1}, {2} }'], ['{1}, {2}']],
    ['{{ name }}', ['{{name}}'], ['{ { name } }', '{ {name}}', '{{name} }', '{ name }']], // a template
    ['style={{margin: 0}}', ['style={ { margin: 0 } }'], ['style={margin: 0}']], // React
    ['int a[1][2] = {{1, 2}};', ['int a[1][2] = { {1, 2} }'], ['int a[1][2] = {1, 2}']], // C
    ['=SUM(A1:A5)', ['= SUM( A1 : A5 )'], ['SUM(A1:A5)', '=SUM(A1;A5)']],
    ['std::max(a, b)', ['std::max (a,b)'], ['std: :max(a, b)']],
    ['x?y==2:z', ['x?y == 2:z'], ['x?y=2:z']],
    // Lisp.
    ['(+ 1 2)', [], ['(+1 2)', '(+ 12)']],
    ['(- 5 3)', [], ['(-5 3)', '(5 - 3)']],
    ...[...'+-*/<>'].map((sign) => [`(${sign} 2 x)`, [], [`(${sign} 2x)`, `(${sign}2 x)`]]),
    ['(- x)', [], ['(-x)']],
    ['(- 5)', [], ['(-5)']],
    ['(define (f x) (/ x 2))', [], ['(define (f x) (/ x2))']],
    ...[...'-+±*×·/÷^=<>'].map((sign) => [`(- 2 ${sign} c) + 3`, [`(-2${sign}c)+3`], [`(2 ${sign} c) + 3`]]), // a sum
    ['(- 3, 4)', ['(-3, 4)'], ['(3, 4)']],
    // HTML.
    ['<p>', ['<p >'], ['< p>', 'p', '</p>']],
    ['</p>', ['</p >'], ['< /p>', '< / p >']],
    ['<a href="x.html">', ['<a href = "x.html">'], ['<ahref="x.html">', '< a href="x.html">']],
    ['<br />', ['<br/>'], ['< br />', '<br>']],
    ['<h1>Title</h1>', ['<h1> Title </h1>'], ['<h1>Title< /h1>', '<h 1>Title</h1>', '<h1>Title<h1>']],
    ['<li>Tea</li><li>Milk</li>', ['<li>Tea</li> <li>Milk</li>'], ['<li>Tea</li>']],
    ['H<sub>2</sub>O', [], ['H <sub>2</sub>O', 'H<sub>2</sub> O']],
    ...['lt', 'gt', 'amp', 'quot', 'apos', 'nbsp', 'copy', '#39', '#x27'].flatMap((name) => [
      [`a&${name};b`, [`A&${name};B`], [`a& ${name};b`, `a&${name} ;b`, `a &${name};b`, `a&${name}; b`, `a&${name}b`]],
      [`a&${name};`, [`a&${name}`], [`a& ${name};`, `a &${name};`]],
    ]),
    ['R&B', ['R & B'], ['RB']],
    ['a&b; c', ['a & b; c'], []],
    ['<!-- note -->', ['<!--note-->'], ['<! -- note -->', '<!-- note -- >']],
    // CSS.
    ['div .note', ['DIV .note'], ['div.note', 'div note']],
    ['div.note', [], ['div .note']],
    ['a[href]', [], ['a [href]']],
    ['font-size: 12px', ['font-size:12px', 'font-size : 12px'], ['font-size: 12 px', 'font size: 12px', 'font - size: 12px']],
    ['margin: 0 auto;', ['margin:0 auto'], ['margin: 0auto;', 'margin: 0, auto;']],
    ['font-size:12px', ['font-size:12px;'], ['font-size:12 px', 'font - size:12px']],
    ['width : 12px', ['width: 12px'], ['width : 12 px']],
    ['color: rgb(255, 0, 0)', ['color:rgb(255,0,0)'], ['color: rgb (255, 0, 0)']],
    ['a:not(.on)', ['a:not( .on )'], ['a:not (.on)', 'a: not(.on)']],
    ['h1:not(h2, h3)', ['h1:not(h2,h3)'], ['h1 :not(h2, h3)', 'h1:not (h2, h3)']],
    ...['not', 'is', 'where', 'has'].flatMap((name) => [...'.#[:'].map((sign) => [`:${name}(${sign}a) p`, [`:${name}( ${sign}a ) p`], [`:${name} (${sign}a) p`, `:${name}(${sign}a)p`]])),
    ['not (a or b)', ['not(a or b)'], ['not a or b']], // Python
    ['not(a) or b', ['not (a) or b', 'not(a)or b'], []],
    [':nth-child(2)', [':nth-child( 2 )'], [':nth-child (2)']],
    ['li:nth-child(2) a', [], ['li:nth-child(2)a']],
    ['li:not(:nth-child(2)) a', [], ['li:not(:nth-child(2))a']],
    ['@media screen and (min-width: 600px)', ['@media screen and (min-width:600px)'], ['@media screen and(min-width: 600px)']],
    ['@media (min-width: 600px)', ['@media(min-width: 600px)'], ['@media min-width: 600px']],
    ['* { margin: 0; }', ['*{margin:0;}'], ['{ margin: 0; }', '* { margin: 0 auto; }']],
    ['[data-on="a"] { color: red; }', ['[data-on="a"]{color:red;}'], ['data-on="a" { color: red; }']],
    ['#00FF00', ['#00ff00'], ['#00 FF 00', '# 00FF00']],
    ['width: calc(100% - 20px)', ['width:calc(100% - 20px)'], ['width: calc(100%-20px)', 'width: calc(100% -20px)']],
    // Markdown.
    ['# Title', [], ['#Title', 'Title']],
    ['#note', [], ['# note', 'note']],
    ['- milk', [], ['-milk', 'milk']],
    ['* milk', [], ['*milk']],
    ['> quote', ['>quote'], ['quote']],
    ['**bold**', [], ['** bold **', '**bold **', '*bold*']],
    ['so *very* good', [], ['so * very* good', 'so*very* good']],
    ['[Google](https://google.com)', [], ['[Google] (https://google.com)', '[Google](https:// google.com)']],
    ['![A cat](cat.png)', [], ['! [A cat](cat.png)', '[A cat](cat.png)']],
    ['[follow-up](a.md)', ['[ follow-up ](a.md)'], ['[follow-up] (a.md)']],
    ['[e-mail](a.md)', ['[ e-mail ](a.md)'], ['[e-mail] (a.md)']],
    ['[plan-b](a.md)', ['[ plan-b ](a.md)'], ['[plan-b] (a.md)']],
  ]);
});

test("in a shell's command a space counts, but round | && and > and beside a ;", () => {
  for (const command of ['cd', 'ls', 'git', 'mkdir', 'rm', 'mv', 'cp', 'npm', 'npx', 'pip', 'pip3', 'brew', 'apt', 'apt-get', 'sudo', 'docker', 'chmod', 'chown', 'umask', 'alias', 'kill', 'sleep', 'ping', 'exit']) {
    assertMarks([
      [`${command} my-app`, [], [`${command} my app`]],
      [`${command} 5`, [], [`${command}5`]],
    ]);
  }
  // Two words are a name, where the first is one of English.
  for (const name of ['alias name', 'exit strategy', 'kill switch', 'ping pong', 'sleep mode']) assertMarks([[name, [name.replace(' ', '-')], [name.replace(' ', '')]]]);
  for (const command of ['cd docs', 'git status', 'npm start', 'docker ps']) assertMarks([[command, [], [command.replace(' ', '-')]]]);
  // An option alone. But -x is a sum.
  for (const letter of 'abcdefghijklmnopqrstuvwyz') assertMarks([[`-${letter}`, [`-${letter.toUpperCase()}`], [`- ${letter}`, letter, `--${letter}`]]]);
  assertMarks([
    ['-x + 1', ['- x + 1', '-x+1'], ['x + 1']],
    ['-xvf 5', [], ['- xvf 5', '-xvf5']],
    ['-a + b', ['- a + b', '-a+b'], ['a + b', '-ab']],
    ['-b/2a', ['- b/2a', '-b / 2a'], ['b/2a']],
    ['-m "msg"', [], ['- m "msg"', '-m"msg"']],
    ["-m 'msg'", [], ["- m 'msg'"]],
    ['-n 5', [], ['- n 5', '-n5']],
    ['-c .', [], ['- c .']],
    ['-f /tmp', [], ['- f /tmp', '-f/tmp']],
    ['-o ~/a', [], ['- o ~/a']],
    ['-C $dir', [], ['- C $dir']],
    ['-i -t', [], ['- i -t', '-i - t']],
    ['-D, --save-dev', [], ['- D, --save-dev', '-D, -- save-dev']],
    ['-g --save', [], ['- g --save']],
    ['chown 1000:1000 a.txt', [], ['chown 1000 : 1000 a.txt']],
    ['$(ls) a', [], ['$(ls)a']],
    ['ls -la', ['ls  -la'], ['ls-la', 'ls - la', 'ls la']],
    ['ls --color=auto', [], ['ls --color = auto', 'ls -- color=auto', 'ls --color auto']],
    ['npm install --save-dev jest', [], ['npm install--save-dev jest', 'npm install --save -dev jest', 'npm install -- save-dev jest']],
    ['git checkout -- a.txt', [], ['git checkout --a.txt', 'git checkout-- a.txt']],
    ['chmod u+x run.sh', [], ['chmod u + x run.sh', 'chmod ux run.sh']],
    ['chmod +x run.sh', [], ['chmod+x run.sh', 'chmod + x run.sh', 'chmod x run.sh']],
    ['export X=5', [], ['export X = 5', 'export X5']],
    ['export const add = (a, b) => a + b;', ['export const add=(a,b)=>a+b'], []], // JavaScript
    ['ls = [1, 2]', ['ls=[1,2]'], ['ls = [12]']], // Python
    ["alias ll='ls -la'", [], ["alias ll = 'ls -la'", "alias ll='ls-la'"]],
    ["name='Ana'", [], ["name = 'Ana'", "name ='Ana'", "name= 'Ana'"]],
    ['name="Ana"', ['name="Ana";'], ['name = "Ana"']],
    ['now=`date`', [], ['now = `date`']],
    ['dir=/usr/bin', [], ['dir = /usr/bin']],
    ['file_1=$1', [], ['file_1 = $1', 'file_1=$ 1']],
    ['local file="$1"', [], ['local file = "$1"']],
    ['sum=$((a+b))', ['sum=$((a + b))'], ['sum = $((a+b))']],
    ['--color=auto', [], ['--color = auto', '--color auto']],
    ['head -n 5 a.txt', [], ['head -n 5a.txt', 'head - n 5 a.txt']],
    ['python3 -m venv env', [], ['python3 -mvenv env', 'python3 m venv env', 'python 3 -m venv env']],
    ['find / -name "*.py"', [], ['find /-name "*.py"', 'find / - name "*.py"', 'find / -name "* .py"']],
    ['cd docs/plans', [], ['cd docs / plans', 'cd docs plans']],
    ['cd ~', [], ['cd~', 'cd']],
    ['cp * notes', [], ['cp*notes', 'cp *notes']],
    ['rm -r notes/', [], ['rm -r notes /']],
    ['ls *.txt', [], ['ls*.txt', 'ls * .txt', 'ls *. txt']],
    ['cat *.txt', [], ['cat*.txt', 'cat * .txt']],
    ['ls */', [], ['ls*/', 'ls * /']],
    ['src/*.js', [], ['src / *.js', 'src/ *.js']],
    ['echo $HOME', [], ['echo $ HOME', 'echo$HOME', 'echo HOME']],
    ['echo "$x"', [], ['echo"$x"', "echo '$x'"]],
    ['cat ${file}', [], ['cat $ {file}', 'cat {file}']],
    ['*/5 * * * *', [], ['*/5 ****', '* /5 * * * *']],
    ['0 9 * * 1', [], ['0 9 ** 1', '0 9 * *1', '0 9** 1']],
    ['ls -l | wc -l', ['ls -l|wc -l'], ['ls -l || wc -l', 'ls -l wc -l']],
    ['cd a && ls -l; pwd', ['cd a&&ls -l;pwd'], ['cd a ls -l; pwd', 'cd a & & ls -l; pwd', 'cd a && ls -l pwd']],
    ['cat a.txt > b.txt', ['cat a.txt>b.txt'], ['cat a.txt >> b.txt', 'cat a.txt > b .txt']],
    ['wc -l < a.txt', ['wc -l<a.txt'], ['wc -l > a.txt']],
    ['cat x 2> y.txt', ['cat x 2>y.txt'], ['cat x 2 > y.txt', 'cat x2> y.txt']],
    ['cat x 2>y.txt', ['cat x 2> y.txt'], ['cat x 2 >y.txt']],
    ['cat x 2>&1', [], ['cat x 2> &1', 'cat x 2 >&1']],
    ['2>&1', [], ['2> &1', '2 >&1']],
    ['touch {a,b}.txt', [], ['touch {a, b}.txt', 'touch { a,b }.txt']],
    ['touch file{1,2,3}.txt', [], ['touch file{1, 2, 3}.txt', 'touch file {1,2,3}.txt']],
    ['src/{css,js}', [], ['src/{css, js}', 'src/ {css,js}']],
    ['echo {1..5}', [], ['echo { 1..5 }', 'echo {1 .. 5}']],
    ['{1,2}.union(s)', ['{1, 2}.union(s)'], ['{12}.union(s)']], // Python
    ['echo x 1>&2', [], ['echo x 1 > &2']],
    ['[ -f a.txt ]', [], ['[-f a.txt ]', '[ -f a.txt]']],
    ['if [ ! -f x ]; then', ['if [ ! -f x ];then'], ['if[ ! -f x ]; then', 'if [ !-f x ]; then', 'if [ ! -f x]; then']],
    ['[ "$a" = "$b" ]', [], ['[ "$a"="$b" ]', '["$a" = "$b"]']],
    ['[[ $a == b ]]', [], ['[[ $a==b ]]']],
    ['[ "x$a" = "x" ]', [], ['[ "x$a"="x" ]']],
  ]);
});

test('in a regular expression every space counts, and so in a web address', () => {
  assertMarks([
    ['[a-z]+', ['"[a-z]+"'], ['[a-z ]+', '[a - z]+', '[a-z] +']],
    ['[a-z]', [], ['[a-z ]', '[a - z]']],
    ['[a-zA-Z]', [], ['[a-zA-Z ]']],
    ['/[a-z ]+/', [], ['/[ a-z ]+/']],
    ['return /a,b/', [], ['return /a, b/']],
    ['[0-9]', [], ['[0-9 ]', '[0 - 9]']],
    ['[^ab]', [], ['[^ab ]', '[ ^ab]', '[ab]']],
    ['\\d{2,4}', [], ['\\d{2, 4}', '\\d {2,4}', '\\d{24}']],
    ['\\d{3}-\\d{4}', [], ['\\d{3} - \\d{4}', '\\d{3} \\d{4}']],
    ['\\.(jpg)$', [], ['\\.( jpg )$']],
    ['^(ab)', [], ['^( ab )']],
    ['(?:ab)', [], ['(?:ab )']],
    ['(?i)cat', [], ['(?i) cat', '(? i)cat', '(i)cat']],
    ['(?P<y>a)', [], ['(?P<y> a)', '(?P <y>a)']],
    ['(cat|dog)', [], ['( cat|dog )', '(cat | dog)']],
    ['gr[ae]y', [], ['gr[ae ]y']],
    ['(ab)+', [], ['(ab )+']],
    ['s/1/2/', [], ['s/1/ 2/', 's/1 /2/']],
    ['%s/1/2/g', [], ['%s/1/ 2/g']],
    ['m/s/s/s/s', ['m / s / s / s / s'], ['m/s/s/s']],
    ['s/t/2', ['s / t / 2'], ['s/t', 's2/t']],
    [':%s/1/2/g', [], [':%s/1/ 2/g', ':%s/1/2/']],
    ['((ab)*)', [], ['((ab )*)']],
    ['[ab]+$', [], ['[ab ]+$']],
    ['(ha){3}', [], ['(ha ){3}']],
    ['[ab]{2,}', [], ['[ab]{2, }']],
    ['a{2,3}', [], ['a{2, 3}', 'a {2,3}']],
    ['{2,}', [], ['{2, }']],
    ['.{8,20}', [], ['.{8, 20}', '{8,20}']],
    ['.*\\.txt', [], ['*\\.txt', '. *\\.txt']],
    ['.+a', [], ['+a']],
    ['a?', ['a?.'], ['a', 'a!']],
    ['\\d\\.', ['\\d\\.!'], ['\\d\\', '\\d.', '\\d\\?']],
    // Beside it, a space is as free as ever.
    ["re.split(r', ', s)", ["re.split(r', ',s)"], ["re.split(r',', s)"]],
    ["re.split(r',', s)", ["re.split(r',',s)"], ["re.split(r', ', s)"]],
    ["s.replace(/\\d+/g, '')", ["s.replace(/\\d+/g,'')"], ["s.replace(/\\d +/g, '')", "s.replace(/\\d+/g, ' ')"]],
    ['s.split(/, /)', ['s.split( /, / )'], ['s.split(/,/)']],
    ['p = /a,b/', ['p=/a,b/'], ['p = /a, b/']],
    ...[...'([{=,:;!?&|'].map((sign) => [`x${sign} /a,b/`, [], [`x${sign} /a, b/`]]),
    // And these are none.
    ['x[n-k]', ['x[n - k]'], ['x[nk]']],
    ['(a+b)*2', ['(a + b) * 2'], ['(a b)*2']],
    ['[]int{1,2,3}', ['[]int{1, 2, 3}'], ['[]int{123}']],
    ['Point p{2,3};', ['Point p{2, 3};'], ['Point p{23};']],
    ['\\dot{x} = [2]y', ['\\dot{x}=[2]y'], []],
    ['P(A|B)', ['P(A | B)', 'P( A|B )'], ['P(AB)', 'P(A||B)', 'P(B|A)']],
    ['Pr(A|B)', ['Pr(A | B)'], ['Pr(AB)']],
    ['P(A|B) = P(B|A)P(A)/P(B)', ['P(A | B) = P(B | A)P(A) / P(B)', 'P(A|B)=P(B|A) P(A)/P(B)'], ['P(A|B) = P(A|B)P(A)/P(B)', 'P(A|B) = P(BA)P(A)/P(B)']],
    ['Pr(B|A)*Pr(A)', ['Pr(B | A) * Pr(A)'], ['Pr(B|A)Pr(A)']],
    ['p(a|e)t', [], ['p(a | e)t']],
    ['(cat|dog) food', [], ['(cat | dog) food']],
    ['/search?q=cats&page=2', [], ['/search?q = cats&page=2', '/search?q=cats & page=2']],
    ['http://a.io:3000/users/5', ['HTTP://a.io:3000/users/5.'], ['http://a.io:3000/ users/5', 'http://a.io:3000 / users / 5', 'http://a.io: 3000/users/5']],
    ['https://a.io/b-1', [], ['https://a.io / b-1', 'https://a.io/b - 1', 'https:// a.io/b-1']],
    ['www.a.io/b', ['www.a.io/b.'], ['www.a.io / b', 'www. a.io/b']],
    ['https://a.io, https://b.io', ['https://a.io,https://b.io'], ['https://a.io https://b.io']],
    ['https://a.io; x', ['https://a.io;x'], ['https://a.io x']],
    ['(https://a.io)', ['( https://a.io )'], ['https://a.io']],
    ['<b>https://a.io</b>', ['<b> https://a.io </b>'], ['<b>https://a.io']],
    ['hello%20world', ['Hello%20World'], ['hello %20world', 'hello% 20world', 'hello%20 world', 'hello world']],
    ['a%2Fb', [], ['a %2Fb', 'a/b']],
    ['caf%C3%A9', [], ['caf%C 3%A9', 'caf%C3 %A9']],
    ['20%decrease', ['20% decrease'], []],
    ['a%20%20b', [], ['a%20 %20b']],
    ['n%10', ['n % 10'], ['n10']],
  ]);
});

// The processor's own time, so that a busy machine does not count.
const spent = () => process.cpuUsage().user / 1000;

test('a long paste is compared at once', () => {
  const parts = ['the moon pulls the sea, and 12 h 25 min later it is 6:35 pm. ', 'a', ' ', '.', "a'", '1 ', 'x.', 'a-'];
  const pastes = ['', 'x', '"', "'"].flatMap((start) => parts.map((s) => start + s.repeat(100000 / s.length)));
  const began = spent();
  for (const paste of pastes) for (const accepted of ['left join', '[]', `5'10"`]) assert.ok(!sameText(paste, accepted));
  assert.ok(spent() - began < 2000, `${Math.round(spent() - began)} ms`);
});

// The box takes 200 characters, and an accepted answer has 80 at most, which the server compares too. A rule that can read
// a character in two ways takes twice as long for each one more: 51 of the first text here once took over a second. So the
// lengths go up in small steps, and such a rule fails here instead of hanging.
test('no text is slow to compare, typed or accepted', () => {
  const texts = [
    ['"', "'a", '"b'],
    ['"[', "'a', ", ']" yes'],
    ['"', "don't ", '" said'],
    ["'", "'a", "' b"],
    ["'", '"a', "' b"],
    ['`', "'a", '` b'],
    ["['", "a', '", "'] x"],
    ['', '.', 'x'],
    ['x', ' .', ' x'],
    ['', '! ', 'x'],
    ['(', 'a = ', ') x'],
    ['<a ', 'b="c" ', '> x'],
    ['1', ', 1:', 'x'],
    ['', 'a-b/', '- x'],
    ['', '{1,', '}a'],
    ['[', 'a-b', '! x'],
    ['p(a', '|b', ' x'],
    ['', '?a=', ' x'],
    ['', '...a', ' x'],
    ['@media ', 'a (', ' x'],
    ['', 'ab-', '(x'],
    ['[ "', 'a$', ' x'],
    ['--', 'a-', '=x'],
    ['', '!', 'x'],
    ["5'", "1'", 'x'],
    ['5°', " 1'", '='],
    ["5'", '1 ', '"'],
    ['5"', '"\'', 'x'],
  ];
  for (const [start, part, end] of texts) {
    for (let length = 20; length <= 200; length += 10) {
      const text = start + part.repeat(length).slice(0, length - start.length - end.length) + end;
      const began = spent();
      assert.ok(!sameText(text, 'left join'));
      if (length <= 80) assert.ok(!sameText('left join', text) && !sameText(`${text}-`, text));
      assert.ok(spent() - began < 100, `${Math.round(spent() - began)} ms for ${text}`);
    }
  }
});

// Every choice of three lessons that are not in this repository, and how its options are set.
const LESSONS = {
  'tides far-side 1': ['reading', "It sinks, because the Moon's side took the water", 'It piles up too, in a second bulge', 'It stays flat, because the Moon cannot reach it'],
  'tides far-side 1 again': ['reading', 'Nowhere: all the extra water is below the Moon', 'In a ring all the way round Earth', 'On the opposite side of Earth'],
  'tides high-to-low 1': ['reading', 'Earth turned and carried your beach out of the bulge', 'The Moon went halfway round Earth and took the bulge along', 'The bulge drained away into the deep sea for a while'],
  'tides high-to-low 1 again': ['reading', 'The Moon comes back over the beach', 'Earth turns the beach into the far bulge', 'A new bulge grows at the beach'],
  'tides next-high-tide 1': ['reading', 'The Moon passes over every beach twice in one day', 'The Sun pulls up the second high tide on its own side', 'There is a far bulge too, and beaches turn through both'],
  'joins count-join 1': ['reading', '3', '4', '7', '12'],
  'joins count-join 1 again': ['reading', '2', '3', '5', '15'],
  'joins left-join 1': ['reading', '3', '4', '5', '7'],
  'joins left-join 1 again': ['reading', '4', '5', '7', '9'],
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
  'python-basics': { 'check 1': 'reading', 'check 2': 'code', 'check 2 again': 'code', 'check 3': 'code', 'check 4': 'reading', 'practice 3': 'code', 'practice 3 again': 'reading' },
  quicksort: { 'check 1': 'reading', 'check 1 again': 'reading' },
};
const setIn = (options) => (looksLikeCode(options) ? 'code' : 'reading');

test('the options of six lessons: words and numbers in reading type, Python values in code type', async () => {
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

test('an apostrophe is not code, nor is a number, alone or in words; a value, a string or a sum is', () => {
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
    ['-1', '0', '1'],
    ['1', '1.0'],
    ['3', '4', 'None of these'],
    ['1 2 3 5, 6 7 8 9', '1 2 3 5 6 7 8 9'],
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
    ['4', 'len(x)'],
  ];
  for (const options of reading) assert.ok(!looksLikeCode(options), options.join(' / '));
  for (const options of code) assert.ok(looksLikeCode(options), options.join(' / '));
});
