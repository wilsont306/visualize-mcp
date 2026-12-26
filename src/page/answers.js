// How a typed answer is read and compared: as the student meant it, whatever keyboard typed it. A phone types curly
// quotes for straight ones and, in many countries, a comma for the decimal point; a maths keyboard types a minus sign
// for a hyphen. (No document here: the unit tests read it in Node.)

// The quotes a phone or a word processor types in place of the straight ones: the straight one, then how to find them.
const CURLY = [
  ["'", /[‘’‚‛]/, /[‘’‚‛]/g],
  ['"', /[“”„‟]/, /[“”„‟]/g],
];
// The typed text with its curly quotes made straight, where the answer it is checked against has none of that kind:
// a phone types ‘kiwi’ for 'kiwi'. Where the answer has curly quotes of its own, the typed ones stay as they are.
export function straighten(typed, answer) {
  let s = String(typed);
  for (const [straight, has, all] of CURLY) if (!has.test(String(answer))) s = s.replace(all, straight);
  return s;
}
// Output as it is compared: lines without trailing spaces, no blank lines at the end. A prediction is compared more
// loosely, ignoring all spaces, since "[1,2]" and "[1, 2]" mean the same to a student, and with the curly quotes a
// phone types as the straight ones Python printed. Capitals count: Python prints what it prints.
export const sameOutput = (a, b) => tidyOut(a) === tidyOut(b);
export const samePrediction = (typed, out) => tidyOut(straighten(typed, out)).replace(/\s+/g, '') === tidyOut(out).replace(/\s+/g, '');
function tidyOut(s) {
  const lines = String(s).replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd());
  while (lines.length && !lines.at(-1)) lines.pop();
  return lines.join('\n');
}

// ---- A typed answer against one the lesson accepts ----
// The same answer is right however it was typed. But in code, a sum or a time, one sign or one space can be all that a
// wrong answer has wrong, so each rule names what it must not let through.

// The text as a plain keyboard types it, whichever apostrophe or dash is in it: "it’s", "1914–1918", "−5", "5′10″".
const plain = (s) => straighten(s, '').replace(/′/g, "'").replace(/″/g, '"').replace(/[‐‑–−]/g, '-').toLowerCase().replace(/\s+/g, ' ');
// The text without the quotes or backticks it stands in. Quotes that close before its end are its own, as in
// ' '.join(words), and so are a space just inside them and the backticks of a JavaScript template, `Hi ${name}`.
// Each quote has a half of the pattern to itself, so that a character fits in one way only. (In one for both, an apostrophe
// fitted in two, and a text with n of them took 2^n tries.)
const unwrapped = (s) => s.trim().replace(/^`((?!.*\$\{)[^`]+)`$/, '$1').replace(/^(?:"(?! )([^"]+)(?<! )"?|'(?! )((?:[^']|(?<=\p{L})'(?=\p{L}))+)(?<! )'?)$/u, '$1$2');
// Nor a sentence's marks round it. Its own stay: ".5" is not "5", "!x" is not "x", "./a" is not "/a", ".*a" is not "*a",
// "...list" is not "list", "?a=1" is not "a=1", "cd .." is not "cd", "sudo !!" is not "sudo", "a\." is not "a\?", and where
// there is no word, "n!" is not "n".
const START = /^(?:[\s;:]|[.,](?!\d|\.?\/|[*+{]|\.\. ?\p{L}\S*$))+/u;
const END = /( \.+| !!|\/\.\.|\\.)?[\s.,;:!?]*$/;
const END_OF_SUM = /( ?(?:!!?|\?)|\\.)?[\s.,;:!?]*$/;
function bare(s) {
  const t = unwrapped(s).replace(/\p{L}{2}/u.test(s) ? END : END_OF_SUM, '$1').replace(START, '');
  return t === s ? s : bare(t);
}
// The f or r of a string in Python, which is part of it. But in "f'(x) + r'(x)" they are functions.
const PREFIX = /(?<![\p{L}\p{N}_])(?:f(?=.[^'"]*\{)|r(?!'[^']*'\())/.source;
// Where no quote in the answer opens a string, each is a sign after a number or a letter: 5'10", 40° 26' 46", y''. There a " is
// two of ', and a space beside a unit, or before the last one, changes nothing. The last unit may be left out where another
// before it tells what it is, 5'10 or 9" by 13, but not in 1' = 12".
const PRIMES = new RegExp(`^(?!.*${PREFIX}'[^']*')${/(?:[^'"]*(?:\p{N}['"]+|[\p{L})]'+))+[^'"]*$/u.source}`, 'u');
const UNIT = /(?<=\p{N}) ?('+)(?: (?=[\p{L}\p{N}]))?| ('+)$/gu;
const TOLD = /\p{N}[°'][^=]*(?<![\p{L}_](?<!'x)\p{N}*)\p{N}('+)$/u;
function primed(t, a) {
  [t, a] = [t, a].map((s) => s.replace(/"/g, "''").replace(UNIT, '$1$2'));
  const last = a.match(TOLD)?.[1];
  return [last ? t.replace(/(?<=\p{N})[\s.,;:!?]*$/u, last) : t, a];
}
// What a typed answer still has round it goes too, where it is not the lesson's own: quotes, "?" or "..." in front, and marks
// after it, even after a mark of the lesson's own: "n!?" is "n!". But the same mark again is another answer: "n!!", or "x''"
// for "x'".
const BEFORE = /^(?:['"](?! )|(?:\?|\.{3})(?=.*[\p{L}\p{N}]))+/u;
const AFTER = /(?:[\s.,;:!?]|(?<! )['"])*$/;
function stripped(t, a) {
  if (!/^[.,!?'"]/.test(a)) t = t.replace(BEFORE, '');
  const own = a.match(AFTER)[0];
  const again = own.match(/['.!]$/)?.[0];
  return unwrapped(t.replace(AFTER, (marks) => (marks.startsWith(own) && marks[own.length] !== again ? own : marks)));
}

const anyOf = (...parts) => `(?:${parts.map((part) => part.source ?? part).join('|')})`;
// The words in front that one of the two may leave out: "the far bulge" is "far bulge", and "a T cell" is "T cell". But the "a"
// of "a 1" and "a b" is a letter.
const LEAD = /^(?:at )?(?:the |an |a (?=\p{L}[\p{L}-]|\p{N}.*\p{L}|\p{L}[\p{L}\p{N}+#♯♭]*(?: \p{L}{2}\S*)+$))?/u;
// Nor may the first word of these go: "at last" is not "last", and in a lesson on another language "a" is a word that the
// student has to know, and often the one they forget: "voy a comer". (Which language it is only shows in the answer: by an
// accent, or by a word English does not have.)
const NO_LEAD = new RegExp(
  `^(?:at )?${anyOf(
    /at (?:all|first|last|least|most|once)$|a (?:few|little)\b/,
    // Spanish, Italian and Czech: "a las dos", "a ella le gusta", "a domani", "a ty?".
    /a (?:las?|los|mis?|tus?|sus?|t[iy]|vy|ell[ao]s?|nosotr[ao]s|usted(?:es)?|quien|.+ (?:te|les?|nos) \p{L}+)\b/,
    /a (?:(?:clase|tiempo|veces|menudo|casa|scuola|destra|sinistra|domani|presto|dopo|piedi)\b|(?:juan|madrid|barcelona|roma|milano)$)/,
    /a (?:(?:com|beb|le|v|hac|corr|aprend)er|(?:estudi|trabaj|bail|cant|habl|viaj|compr|jug|nad|cocin|visit|descans|tom|cen)ar)\b/,
    /a (?:(?:sal|dorm|viv|escrib)ir|(?:mangi|studi|lavor|gioc)are|dormire|vedere)\b/,
    // French and Latin: "il a faim", "elle a fini", "a priori".
    /a (?:\p{N}+ ans|faim|soif|peur|froid|chaud|sommeil|raison|besoin|envie)\b|a .*[ß-öø-ž]/,
    /a (?:fini|choisi|dormi|servi|suivi|grandi|\p{L}*endu|perdu|eu|vu|lu|bu|pu|voulu|connu|couru|tenu|ouvert|offert|fait|pris|appris|compris|dit)\b/,
    /a (?:priori|posteriori|fortiori|cappella)\b/,
    /an (?:d|ein)/,
  )}`,
  'u',
);
// Nor the "a" of the lesson's answer where it is a name: in code or a sum, "a in b", "a DESC", "a JOIN b" or "a plus 1", or as a
// note or a blood group, "A minor", "A Bm E" or "A positive". (But "a left join" and "A negative number" have an article.)
const NAME = new RegExp(
  `^a ${anyOf(
    /(?:and|or|in|is|if|as|asc|desc|to the|not in|for \p{L} in|between \S+ and)\b|like ['"]/,
    /(?:(?:left|right|full|inner|outer|cross|natural) )*join \p{L}(?: |$)/,
    /(?:plus|minus|times|over|(?:divided |multiplied )?by|mod|div|equals|sub|cross|dot|to|vs|xor|implies|then|union|intersect|except) (?:\p{L}|\p{N}+)(?: |$)/,
  )}`,
  'u',
);
const NOTE = /^a (?:(?:flat |sharp )?(?:minor|major)|flat|sharp|natural|positive|negative)$/;
const CHORDS = /^A(?: [A-G](?:[#b♯♭]| flat| sharp)?(?:m|maj|min|dim|aug|sus)?\d*)+$/;
const isName = (want, a) => NAME.test(a) || CHORDS.test(want) || (NOTE.test(a) && want.startsWith('A'));

// A clock time, as a lesson writes one: with a colon, or with am or pm. In minutes, or as text where it could be in the
// morning or the evening ("6:35"), which only another such time is the same as. Null for anything else.
function clock(s) {
  const [, h, m = '00', half] = s.match(/^(?:at )?(\d\d?)(?:[:.](\d\d))?(?: ?([ap])\.? ?m)?$/) ?? [];
  if (!h || !(half || s.includes(':')) || h > 23 || m > 59 || (half === 'a' && h > 12)) return null;
  if (!half && h > 0 && h < 13) return `${+h}:${m}`;
  return (half ? (h % 12) + (half === 'p' ? 12 : 0) : +h) * 60 + +m;
}
// A typed time with its colon put in: "1835", "18.35", "635 pm".
const asClock = (s) => s.replace(/(\d\d)(\d\d)$|(\d\d?)\.(\d\d)$|(\d\d?) ?(\d\d)(?= ?[ap]\.? ?m)/, '$1$3$5:$2$4$6');

// Then the two may differ in their spaces, but only where one changes nothing. Elsewhere it makes another answer: "ls-la" is
// not "ls -la", nor "< p>" "<p>", "$ HOME" "$HOME", "div .note" "div.note", "a part" "apart".
// These stay as the lesson wrote them, and are one \0 in the rules below.
const SIZE = /(?<![\p{L}\p{N}.])\p{N}[\p{N}.]*(?:px|r?em|v[hw]|fr|deg)(?!\p{L})/.source;
const WHOLE = new RegExp(
  anyOf(
    // What is in quotes, as split(' ') is not split('').
    `(?:${PREFIX}|(?<![\\p{L}\\p{N}]))${/(?:'[^']*'|"[^"]*"|`[^`]*`)/.source}`,
    // In CSS a sum, which one space less breaks, "calc(100%-20px)", a colour, "#" and its digits, and the sizes in "0 16px",
    // "1px solid" and "rotate(45deg)", which a space breaks. (But "12 px" alone is "12px".)
    /calc\([^)]*\)|#[\da-f]{3,8}/,
    `(?<=(?:\\p{N}[\\p{L}%]*,?|\\() ?)${SIZE}|${SIZE}(?=,? \\p{N}| (?:solid|dashed|dotted|auto)\\b)`,
    // In HTML the code of a sign, "&lt;".
    /&(?:#\w+|lt|gt|amp|quot|apos|nbsp|copy)(?:;|$)/,
    // The start of "name='Ana'", "name=$1", "dir=/tmp" and "--color=auto": a shell takes no space there.
    /^(?:local )?[\p{L}_][\p{L}\p{N}_]*=(?:-?\$[\p{L}\p{N}_]*|(?=['"`/]))|^--[\p{L}\p{N}-]+=/,
    // A regular expression between slashes, "split(/, /)", and a web address, or the part of one that asks for something, "?q=cats",
    // or has a sign written as a number in it, "hello%20world".
    /(?<=^|[([{=,:;!?&|] ?|return )\/[^/*][^/]*\/|(?:https?:\/\/|www\.)[^\s'"`(),;<>]+|[^\s'"`()]*\?[\p{L}_]+=(?!=)[^\s'"`(),;]*|[^\s'"`(),%]*%(?:\d[\da-f]|[a-f]\d)(?=[\p{L}%])[^\s'"`(),]*/,
  ),
  'gu',
);
// An operator with no space round it: "x=5", "n-1", "3:1", "x[i:j]". But between letters a - or / may be in a name or a path,
// "<b>" is a tag, "a:hover" and "h1:hover" have a colon of their own, and "cat|dog" is a regular expression.
const OPERATOR = anyOf(
  /[=!]==|[=!<>+\-*/%&|:]=|[-=]>|\*\*|\/\/|&&|\|\||\?\?|<<|>>|<>|[=+*%&^×÷·⋅±≈≡≤≥≠→⇒⇔↔⇌∈∉∪∩⊂⊆∧∨⊕]/,
  /(?<=\P{L})[-/]|[-/](?=\P{L})/,
  /<(?!\/?\p{L}[^<>&|]*>)|(?<!<\/?\p{L}[^<>&|]*)>/,
  /(?<=\p{N}):(?!:?\p{L}{2})|(?<=[[{(][^\]})]*):/,
);
// Between a number and a letter or its sign: "10 kg", "CO 2", "50 %", "20 °C". But "file1 file2" are two names, and "LIMIT5" and
// "1AND" are no SQL.
const NUMBER_AND_UNIT = anyOf(
  /(?<!\p{L}\p{N}*)(?<=\p{N}) (?=\p{L})(?!(?:and|or|offset|then|else|end|as|from|auto)\b)|(?<=\p{N})(?=\p{L})|(?<=\p{N}) ?(?=[%°‰\p{Sc}])|(?<=°) ?|(?<=\p{L})(?=\p{N})/,
  /(?<=\p{L})(?<!(?<![\p{L}\p{N}])(?:select|limit|offset|top|between|(?:order|group) by|first|next|interval|and|or|not|in|is|if|elif|elsif|unless|while|until|when|then|else|return|yield|void|case|goto|assert|print|puts|echo)) (?=\p{N})/,
);
// Not after the colon of a CSS declaration, "width: 12px" ("6:35 pm" has none, nor "std::max" or "x := 5"), nor in "@media screen
// and (".
const NOT_IN_CSS = /(?<!(?:\p{L} ?:(?![:=])|^@media ).*)/.source;
// The name in a selector like ":not(.a)", also where bare() took its colon.
const PSEUDO = /(?:(?<!:):\p{L}[\p{L}-]*|^(?:not|is|where|has)(?=\([.#[:]))/.source;
// Every place where a typed answer may have a space or not.
const FREE = new RegExp(
  anyOf(
    // Round a sign with a space on both sides: "x = 5", "a -> b". (Not the last star of "0 9 * * 1", nor the unit in "5 € - 3 €".)
    /(?<! \*)(?! [%°\p{Sc}] [-+±] ) [^\p{L}\p{N}\s_.,;()[\]{}\\\0]+ (?=(?:[-+±] ?[√|.\p{Sc}]?|[!*&\p{Sc}@~¬√|.#\\])?[\p{L}\p{N}_([{\0])/,
    `${/(?<=[\p{L}\p{M}\p{N}_)\]}\0′])/.source}${OPERATOR}${/(?=(?:[-+±][√|\p{Sc}]?|[!*&\p{Sc}@~¬√|\\])?[\p{L}\p{N}_([{\0])/.source}`,
    // Beside a comma, and round the colon of "a: b" and the bar of "P(A|B)".
    / ?[,;] ?| ?: |(?<=pr?\([^()]*) ?\| ?(?=[^()]*\)(?:\*?pr?\(|(?![\p{L}+*?{])))/,
    // Inside brackets, and before them: "print (x)". But "[link] (address)" is no link, nor "a [href]" the CSS "a[href]", nor
    // ":not (.a)" its ":not(.a)", nor "{ { name } }" the "{{ name }}" of a template.
    /(?<=[({])(?<!(?<!= ?)\{(?=\{[^{}]*\}\})) ?|(?<!(?<!= ?)\{\{[^{}]*\}) ?(?=[)}])|(?<=\[)|(?=\])|(?<=[\p{L}\p{M}\p{N}_)}]) ?(?=\[(?!\p{L}{2}))|(?<=[\p{L}\p{M}\p{N}_)}\]*]) ?(?=\{)/,
    `${NOT_IN_CSS}(?<=[\\p{L}\\p{M}\\p{N}_)}′])(?<!${PSEUDO}|\\p{L}{2}-\\p{L}+) ?(?=\\()`,
    // After them: "(int) x", "} else", "[Ne] 3s2". But ":not(.a) p" and "$(ls) a" are not ":not(.a)p" and "$(ls)a".
    `(?<=\\))(?<!(?:\\$|${PSEUDO})\\(.*) ?(?=[\\p{L}\\p{N}_])`,
    /(?<=\}) ?(?=(?:else|catch|finally|while)\b)|(?<=^\[(?:he|ne|ar|kr|xe|rn)\]) ?/,
    // CSS wants its numbers as they are, too: "12px", "0 auto".
    `${NOT_IN_CSS}${NUMBER_AND_UNIT}`,
    // After the sign of a number, "$ 5" or "√ x", and after the minus of one, "- 3", "3 and - 3", "x = - b" or "f(- x)" (but "(- x)" may
    // be Lisp, "(-d $dir)" asks for a folder in Perl, and "[-g]" is an option).
    /(?<=\p{Sc}) ?(?=\p{N})|(?<=[√¬]) ?|(?<=(?:^|[([{,;=<≤>≥≠≈→∈*×·/÷^+] ?|(?:-|and|or|to|from|than|is) )[-+±]) ?(?=[\p{N}\p{Sc}.(√|])/,
    /(?<=[,=<≤>≥≠≈→∈×·÷] [-±]) ?(?=\p{L})|(?<=\([-±])(?=\p{L}(?! [./~$\0\p{L}]))/,
    /(?<=^[-±])(?=\p{L}(?![\p{L}.])|\p{L}+ ?[/+·×^]|(?:sin|cos|tan|ln|log)(?!\p{L}))/,
    // After a sign at the start, "=SUM(A1:A5)", "!x" or "+ C", and before one at the end, "n!" or "i++", or "i++)" in a loop.
    /(?<=^(?:[=!>]|\.{3})) ?(?=[\p{L}\p{N}(])|(?<=^\+) ?(?=c(?!\p{L}))|(?<=[\p{L}\p{N})]) ?(?=[!?]$)|(?<=[\p{L}\p{N}])(?=(?:\+\+?|--?|#)$|(?:\+\+|--)[;,)\]])/,
    // In a tag before its end, and just inside or between tags: "<br />", "<h1> Title </h1>". And before what only looks like one:
    // "List <String>" (but not "H <sub>2</sub>O").
    /(?<=<\/?\p{L}[^<>&|]*) ?(?=\/?>)|(?<=<\p{L}[^<>&|]*>)|(?=<\/\p{L})|(?<=>)(?=<)|(?=<\p{L}[^<>&|]*>(?!.*<\/))/,
    // In a comment: "//note", "/* note */", or HTML's, but "/**" and "///" are one sign. (The page takes no code with an HTML
    // comment's start in it.)
    /(?<=^(?:<!-{2}|\/[/*])) ?(?!\/|\*(?!\/))| ?(?=(?:-{2}>|\*\/)$)/,
    // And where both ways are common: "int *p" and "int* p", "#include <stdio.h>", "J. K. Rowling".
    /(?<=^[^*&]*\p{L}) ?[*&] ?(?=\p{L}[^*&]*$)|(?<=#include) |(?<=\p{L}\.) |(?<=(?<!\p{L})\p{L}\.)(?=\p{L}\.)/,
  ),
  'gu',
);
// But in a shell's command a space ends a word, so it counts everywhere except round "|", "&&" or ">" and beside ";":
// "export X = 5", "chmod u + x a.sh", "head -n 5a.txt" and "cd my app" are all wrong. A command is known by its first word
// (but "ls = [1, 2]" is Python, "mv - mu" a sum and "ping pong" a game), by an option ("ls -l", "ls --color=auto", or "-a" alone, but
// "-x", "-b / 2a" and "return -x" are sums), by a test
// ([ "$a" = "$b" ]), by "2>" or ">&2", or by a list in braces that belongs to a word: "{a,b}.txt", "src/{a,b}", "{1..5}".
const SHELL = new RegExp(
  anyOf(
    /^(?:cd|ls|git|mkdir|rm|mv|cp|npm|npx|pip3?|brew|apt(?:-get)?|sudo|docker|chmod|chown|umask|(?:alias|kill|sleep|ping|exit)(?=.*[^\p{L} ])) (?!=|(?:[-+/^·×÷±≤≥≠≈→∈]|[<>!]=) [\p{L}\p{N}(√])|^export \S+=/,
    /(?<=(?:\p{L}\p{N}*|[./~"'[!]) )(?<!(?<!\p{L})(?:return|else|and|or|not) )--?\p{L}|^-(?!(?:x|sin|cos|tan|ln|log)(?!\p{L}))[a-z]+(?:\d*$|, ?--| (?:["'./~$](?! )|[\p{L}\p{N}]))/,
    /\[ "?\w*\$| [12]>|>&\d/,
    /[./]\{[^\s(}]*,|\{(?:[\p{L}\p{N}]+\.\.|[^\s(}]*,[^\s(}]*\}[./\p{L}][^\s(]*(?!\S))/,
  ),
  'u',
);
const FREE_IN_SHELL = / [|&<>]{1,2} | ?; ?|(?<= [12]>>?) ?(?!&)/gu;
// And in a regular expression every space counts: "[a-z ]+", "\d{2, 4}" and "(ab )+" find something else than "[a-z]+",
// "\d{2,4}" and "(ab)+". It is known by "\d" or "\.", by "(?:", by a "^" at its start, by "[^a]" or a range, unless that is an
// index ("x[n-k]"), and with no space in it by "cat|dog", "gr[ae]y", "(ab)+", "(ab){2}" or "a{2,}". So it does where a command
// puts one text for another, "s/1/2/", and in Lisp, where the sign comes first: "(* 2 x)" is not "(* 2x)", nor "(- 5)" "(-5)".
const REGEX = new RegExp(
  anyOf(
    /\\(?:[dwsb](?!\p{L})|[.+*?^])|\(\?[:=!<a-z]|^\^|^%?s\/[^/]*\/[^/]*\//,
    /(?<![\p{L}\p{N}_)\]])\[(?:\^|[^\]\s=]*(?:(?<!\p{L})\p{L}-\p{L}(?!\p{L}(?!-))|\p{N}-\p{N})[^\]\s]*\])/,
    /\([-+*/<>] [\p{L}\p{N}][^\s(),]*(?:\)| (?![-+±*×·/÷^=<>] ))/,
    /^(?!pr?\()\S*(?:\p{L}\|\p{L}|[^[]\]\p{L}|[)\]](?:[+*](?:[)$]|$)|\{\d+[,}])|[\p{L}\p{N}.]\{\d+,\d*\}|\{\d+,\})\S*$/,
  ),
  'u',
);
// "km / h" is "km/h" and "x - y" is "x-y", but "docs/ plan.md" is not "docs/plan.md".
const JOINT = /(?<=\p{L})\/(?=\p{L})|(?<=(?<!\p{L})\p{L})-(?=\p{L}(?!\p{L}))/gu;
// In an answer of plain words, a hyphen between two is a space: "left-join".
const PLAIN = /^[\p{L}\p{M}\p{N} '′,-]+$/u;
const HYPHEN = /(?<=\p{L}{2})[ -](?=\p{L})|(?<=\p{L})[ -](?=\p{L}{2})/gu;
// Is the typed text the accepted answer, but for such spaces? The answer is made a pattern, where \n is a space or none.
const escaped = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
function same(t, a, words) {
  if (t === a) return true;
  // Most wrong answers differ in more than spaces and hyphens, and need no pattern.
  if (t.replace(/[ -]/g, '') !== a.replace(/[ -]/g, '')) return false;
  const whole = a.match(WHOLE) ?? [];
  const rest = a.replace(WHOLE, '\0');
  if (REGEX.test(rest)) return false;
  const shell = SHELL.test(a);
  let pattern = escaped(rest.replace(shell ? FREE_IN_SHELL : FREE, (found) => `\n${found.trim()}\n`));
  if (!shell) pattern = pattern.replace(JOINT, '(?:$&| $& )');
  if (!shell && words) pattern = pattern.replace(HYPHEN, '[ -]');
  pattern = pattern.replace(/\n+/g, ' ?').replace(/\0/g, () => escaped(whole.shift() ?? '\0'));
  return new RegExp(`^${pattern}$`, 'u').test(t);
}
// A name in small letters has its number with it, as in code: "python 3" is not "python3" nor "Uint8 Array" "Uint8Array", while
// "CO 2" is "CO2", "Ca 2+" is "Ca2+", "cos 2x" is "cos2x" and the x in 8.5"x11" is no name. And "0xFF" and "1e-5" are numbers in
// one piece.
const NAMES =
  /(?<![\p{L}\p{N}]|\p{N}['"])(?:(?!(?:sin|cos|tan|ln)\p{N})\p{L}*\p{Ll}(?<!\p{Lu}\p{Ll})\d[\p{L}\d]*|0[xX](?:[\da-fA-F]{2,}|[a-fA-F])|0[bo]\d+|\d+(?:\.\d+)?[eE][-+]?\d+)/gu;
function hasNames(t, want) {
  let from = 0;
  return (want.match(NAMES) ?? []).every((name) => {
    const at = t.indexOf(name.toLowerCase(), from);
    from = at + name.length;
    return at >= 0;
  });
}

// An answer that is all signs, such as != or [], may have other spaces too, and quotes or a mark round it: "[ ]." is "[]". But
// where it is all marks, or dots and dashes as in Morse, each one counts: ";;" is not ";", nor "-." "-".
const EACH_COUNTS = /^(?:[\s.,;:!?'"]*|(?=.*[.-])[\s./-]*)$/;
function sameSigns(typed, accepted) {
  const [t, a] = [typed, accepted].map((s) => s.trim().replace(/^(?:(['"])((?:(?!\1).)*)\1|`([^`]+)`)$/, '$2$3'));
  if (t === a || t === accepted) return typed.trim() !== '';
  if (EACH_COUNTS.test(a)) return false;
  const own = a.replace(/(?<!\\);$/, '');
  return same(stripped(t.replace(/\s+/g, ' '), own), own, false);
}

// An accepted answer has 80 characters at most. One far longer is no answer, and the rules below would take their time with it.
const LONGEST = 200;
export function sameText(typed, accepted) {
  const want = String(accepted);
  if (want.length > LONGEST) return plain(typed).trim() === plain(want).trim();
  if (!/[\p{L}\p{N}]/u.test(want)) return sameSigns(straighten(typed, want), want);
  // An ending keeps its apostrophe: 's is not "s", nor "s'".
  const ending = plain(want).trim();
  if (/^'\p{L}{1,2}$/u.test(ending)) return plain(typed).replace(/^[\s"`]+|[\s"`.,;:!?]+$/g, '') === ending;
  let [t, a] = [typed, want].map((s) => bare(plain(s)));
  if (t === `'${a}'` || t === `"${a}"`) return true; // '6'' for 6'
  const primes = PRIMES.test(a);
  if (primes) [t, a] = primed(t, a);
  t = stripped(t, a);
  // The rules below are to see no string in 9'' by 13'', from one ' to the next.
  if (primes) [t, a] = [t, a].map((s) => s.replace(/'/g, '′'));
  const [at, due] = [clock(asClock(t)), clock(a)];
  if (at !== null && due !== null) return at === due;
  if (!hasNames(t, want)) return false;
  // ".card-title", ":first-child" and "--dry-run" are no words but names in code.
  const words = PLAIN.test(a) && !/^[-.:]/.test(unwrapped(plain(want)));
  if (same(t, a, words)) return true;
  if (isName(bare(want), a)) return false;
  const [front, lead] = [t, a].map((s) => (NO_LEAD.test(s) ? '' : s.match(LEAD)[0]));
  return front !== lead && (front.includes(lead) || lead.includes(front)) && same(t.slice(front.length), a.slice(lead.length), words);
}

// ---- What a keyboard does not have ----
// No ordinary keyboard types the ₂ of CO₂, and nobody is to be wrong for that. So an answer that has such a sign is also
// matched by what people type in its place. (sameText holds the two apart, as the server does: a question that asks how
// something is written names the plain spelling among its likely wrong answers, and then it stays one.)
const DIGIT = /\p{Nd}/u;
// The digits of any script as 0 to 9: they stand in rows of ten.
const counted = (text) =>
  text.replace(/(?![0-9])\p{Nd}/gu, (d) => {
    let n = 0;
    while (DIGIT.test(String.fromCodePoint(d.codePointAt(0) - n - 1))) n++;
    return n % 10;
  });
// Greek letters by their names, and each sign with what stands for it.
const NAMES_OF = Object.fromEntries('α alpha β beta γ gamma δ delta ε epsilon η eta θ theta λ lambda μ mu ν nu π pi ρ rho σ sigma τ tau φ phi χ chi ψ psi ω omega'.match(/\S+ \S+/g).map((pair) => pair.split(' ').reverse()));
const TYPED = [
  ['×', /\*|(?<=[\d) ])x(?=[\d( ])/gi],
  ['·', /\*/g],
  ['÷', /\//g],
  ['≤', /<=|=</g],
  ['≥', />=/g],
  ['≠', /!=|<>|=\/=/g],
  ['≈', /~=?/g],
  ['→', /-+>/g],
  ['∞', /\binf(?:inity)?\b/gi],
  ['√', /\bsqrt ?(?:\(([^()]*)\)|(?=[\p{L}\p{N}]))/giu, (_, inside = '') => `√${/^[\p{L}\p{N}]*$/u.test(inside) ? inside : `(${inside})`}`],
  ['°', / ?\bdeg(?:rees?)?\b ?|(?<=\d) ?(?=[CF]$)/gi],
];
const SMALL = Object.fromEntries([...'₀₁₂₃₄₅₆₇₈₉₊₋'].map((c, k) => [c, '0123456789+-'[k]]));
const spelled = (t) => t.replace(/(\d)?([¼-¾⅐-⅞])/gu, (_, n, part) => `${n ? `${n} ` : ''}${part.normalize('NFKC').replace('⁄', '/')}`);
// And the other way round, "NADPH₂" for "NADPH2", "H⁺" for "H+" and "cm²" for "cm2", where the small signs are a name's. x² is not
// x2, nor 10² or 10₂ 102.
const SMALL_IN_NAME = /(?<=[\p{L})\]])([₀-₉]*)([⁰¹²³⁴-⁹]*[⁺⁻]|[₊₋])?(?![\p{Nd}₀-₉⁰¹²³⁴-⁹])|(?<=(?<!\p{L})(?:[kcdmμn]?m|s))[²³](?![\p{Nd}⁰¹²³⁴-⁹⁺⁻])/gu;
const asKeyed = (s) => s.replace(SMALL_IN_NAME, (all) => [...all].map((c) => SMALL[c] ?? UP[c]).join(''));
export function sameTyped(typed, accepted) {
  if (sameText(typed, accepted)) return true;
  const keyed = asKeyed(String(typed));
  if (keyed !== String(typed) && sameText(keyed, accepted)) return true;
  let [t, a] = [typed, accepted].map(String);
  if (!/[^\0-\x7f]/.test(t + a)) return false;
  // Where digits are all there is to it, a lesson may ask for those of that script.
  t = counted(t);
  if (/\p{L}/u.test(a)) a = counted(a);
  for (const [sign, plainly, as = sign] of TYPED) if (a.includes(sign)) t = t.replace(plainly, as);
  if (/[α-ω]/i.test(a)) [t, a] = [t.replace(/(?<![a-z])[a-z]+(?![a-z])/gi, (word) => (Object.hasOwn(NAMES_OF, word.toLowerCase()) ? NAMES_OF[word.toLowerCase()] : word)), a].map((s) => s.replace(/ ?([α-ω]) ?/gi, '$1'));
  [t, a] = [t, a].map((s) => s.trim().replace(/^([≤≥≠≈]) /, '$1'));
  // x² is typed x^2 or x**2, x₁ x1 or x_1. A charge and the square of a metre are typed without the ^, too: Ca2+, cm2.
  if (/[₀-₋]/.test(a)) [t, a] = [t.replace(/_\{?([\d+-]+)\}?/g, '$1'), a].map((s) => s.replace(/[₀-₋]/g, (c) => SMALL[c]));
  const [up, high] = [t.replace(/\*\*/g, '^').replace(/\^[{(]([-+\d]+)[)}]/g, '^$1'), a].map((s) => spelled(raised(s)));
  if (sameText(up, high)) return true;
  const flat = high.replace(/\^(\d*[+-])(?!\d)/g, '$1').replace(/(?<!\p{L})([kcdmμn]?m|s)\^(?=[23](?!\d))/gu, '$1');
  return flat !== high && sameText(up.replace(/ (?=\d?[+-]$)/, ''), flat);
}
// A typed answer to a text problem is right where it is one of those accepted, or one of them as a keyboard has it, but not
// where the lesson names it as a wrong one. So is one of them in a few words that say nothing more. q: the question.
export function isAccepted(typed, { accept, wrong = [], q = '' }) {
  const isWrong = (t) => wrong.some((w) => sameText(t, w.answer));
  const isRight = (t) => accept.some((a) => sameText(t, a)) || (!isWrong(t) && accept.some((a) => sameTyped(t, a) || sameJoined(t, a)));
  return isRight(typed) || isInWords(String(typed), q, isRight, isWrong);
}
// In a name of some words it is all one whether two of them have a hyphen, a slash or a space between: "ribulose bisphosphate
// carboxylase/oxygenase". Not in one word alone, which may be a path, nor after "non", nor in code.
const JOINS = /(?<=\p{L}{4}) ?[-/] ?(?=\p{L}{4})/gu;
// Nor does it matter whether a word of four letters or more has a hyphen or a space beside a digit: "ribulose 1,5-bisphosphate",
// "glyceraldehyde 3 phosphate", "carbon 14". But one digit at the end may be a sum, "count-1", and a "/" with no space a path.
const BESIDE_DIGIT = /(?<=\p{L}{4})[ -](?=\d[\d,]*(?:[ -]?\p{L}|(?<=\d\d)(?![\p{N},-])))|(?<=\d)[ -](?=\p{L}{4})/gu;
const isWords = (s) => /^[\p{L}\p{N} ,'’()/-]+$/u.test(s);
const isPath = (s) => s.includes('/') && !s.trim().includes(' ');
const sameJoined = (t, a) => {
  if (SHELL.test(a) || ![t, a].every(isWords)) return false;
  const joins = [/\p{L}{4} \p{L}/u.test(a) && JOINS, ![t, a].some(isPath) && BESIDE_DIGIT].filter(Boolean);
  const [typed, want] = [t, a].map((s) => joins.reduce((x, join) => x.replace(join, ' '), s));
  return (typed !== t || want !== a) && sameText(typed, want);
};
// Whether an accepted answer is all that is left of the typed one once words go that say nothing more. Whatever else is there
// makes it another answer, so nothing has to be known of it: "not", "or", a second name, "a float".
// The start of a sentence, "it is S", "It prints 6.0". Not where the question has those words: it may ask for them.
const FRAME = /^(?:it(?: is|['’]s)|(?:the )?(?:answer|output|result) is|(?:it )?(?:prints|returns)):? (?=\S)/i;
// "The element hydrogen", "the list [1, 2]", "S configuration". No other kind here: "the string 6.0" is not 6.0.
const OF_A_KIND = [/^(?:the )?element (?=\p{L}+$)/iu, /^(?:the )?list (?=\[)/i, /(?<=^(?:the )?\(?[RSEZ]\)?) (?:configuration|enantiomer|isomer)$/i];
// What the question asks which of, and what that is a part of: "left side" for "Which side …", "chloroplast stroma" for "In
// which part of the chloroplast …", and "ionic bonds" or "the bond is ionic" for "Which type of bond …". Not a word that is no
// such kind ("What is …"), or that makes another answer: "root 2".
const ASKED = /\b(?:which|what) (?:(?:type|kind|sort)s? of (?:an? )?(\p{L}+?)s?(?!\p{L})|(\p{L}+)(?: of (?:the|an?) (\p{L}+))?)/giu;
// Of the short words and those that end in s only what are sure to be things: not "has", "log" or "makes".
const NO_KIND = /^(?!(?:gas|ion|war|law|sea|day|age|era|key|oil|ore|dye|bug|god|sex|egg|car|bus|art|act|map|tax|eye|ear|arm|leg|jaw|rib|toe)$|(?!minus|versus)\p{L}{3,}(?:ss|us|is)$)(?:\p{L}{1,3}|\p{L}+s|have|were|will|would|could|should|might|must|does|else|other|part|half|double|third|quarter|root|power|square|opposite|inverse|reverse|negative|string|number|value|type)$/iu;
function isInWords(typed, q, isRight, isWrong) {
  if (typed.length > LONGEST) return false;
  const asked = [...q.matchAll(ASKED)].flatMap(([, typeOf, kind, whole]) => [[typeOf ?? kind, true], [whole, false]]).filter(([word]) => word && !NO_KIND.test(word));
  const ways = [typed.trim().replace(/\s+/g, ' ').replace(/(?<=[^\s.])[.!]$/, '')];
  for (const t of ways) {
    if (isWrong(t)) return false;
    if (isRight(t)) return true;
    const frame = t.match(FRAME)?.[0];
    const less = [frame && !q.toLowerCase().includes(frame.trim().toLowerCase()) ? t.slice(frame.length) : t, ...OF_A_KIND.map((kind) => t.replace(kind, ''))];
    for (const [word, after] of asked) {
      const rest = t.replace(new RegExp(`^(?:the )?${word}${after ? '(?: is:?)?' : ''} `, 'iu'), '');
      less.push(...[rest, after ? t.replace(new RegExp(` ${word}s?$`, 'iu'), '') : t].filter((r) => /\p{L}/u.test(r) || /^year$/i.test(word)));
    }
    if (ways.length < 9) ways.push(...less.filter((r) => !ways.includes(r)));
    // The same answer twice, or a name with its first letter: "C6H10 (cyclohexene)", "hydrogen (H)".
    const [, name, beside] = t.match(/^(.+) \(([^()]+)\)$/) ?? [];
    if (name && isRight(name) && (isRight(beside) || (/^\p{Lu}$/u.test(beside) && /^\p{L}{2}/u.test(name) && name[0].toUpperCase() === beside))) return true;
  }
  return false;
}

// Whether a typed answer that is not right as it stands holds a right one: 'maybe' where an accepted answer is in it whole, with
// words the page can't judge, "stroma fluid"; 'denied' where one of them turns it down or sets another beside it, "not the
// stroma", "stroma and thylakoid"; '' where there is none in it. A test leaves a maybe to the student.
// A right one alone in brackets or after the last "=" is what the rest comes to, so that may speak of a wrong one, but not be
// one: "the fluid around the thylakoids (stroma)", "l + t = lt".
const DENIES = /(?<!\p{L})(?:not?|non|never|neither|nor|none|or|and|but|without|except|rather|instead|versus|vs|cannot|isnt|nicht|kein\p{L}*|oder|und|ohne|ou|et|pas|sans|sin|ni)(?!\p{L})|n['’]t(?!\p{L})|[&+](?!.*=)|≠/iu;
export function holdsRight(typed, { accept, wrong = [] }) {
  const spread = (s) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const said = String(typed).slice(0, LONGEST);
  const end = [...said.matchAll(/\(([^()]+)\)|=([^=]+)$/g)].find(([, inside, after]) => accept.some((a) => sameText(inside ?? after, a)));
  const whole = accept.filter((a) => (a.match(/\p{L}/gu) ?? []).length > 1 && spread(said).includes(spread(a))).sort((a, b) => b.length - a.length)[0];
  if (!end && whole === undefined) return '';
  // What stands round it, with the signs there are; and where its words are parted otherwise there, all of it.
  const around = end ? said.replace(end[0], () => (end[1] ? ' ' : ' =')) : said.replace(new RegExp(escaped(whole), 'iu'), ' ');
  const has = (w) => (end ? sameText(around.replace(/=$/, '').trim(), w) : spread(around).includes(spread(w)));
  return DENIES.test(around) || wrong.some((w) => letterful(w.answer) && has(w.answer)) ? 'denied' : 'maybe';
}
const letterful = (s) => /[\p{L}\p{N}]/u.test(s);

// ---- The look of a question's options ----
// Set in code type, all of them, where one is code. A number is not, alone or of things ("3 rows"), as one the student
// types is not, and an apostrophe is not a quote.
const CODE_SIGNS = /^(?:`[^`]+`|[\w[\]{}().,:'" +\-*/=<>!%]+)$/;
const CODE = [
  /^`/,
  /[[\]{}=]/, // [1, 2], x = 5
  /[\w\])]\((?!s\))|^[\w.]+\(s\)$/, // len(x), but not "3 row(s)"
  /^\((?:.*,.*)?\)$/, // (1, 2)
  /^(['"]).*\1(?!,? ?\w)|[+*%<>] ?['"]/, // 'gold', name + '!'
  /^(?=.*\d)[\w.()]+(?: [-+*/%<>!]+ [\w.()]+|[+*/%<>!]+[\w.()]+|(?<=\b\w)-\w\b)+$/, // n - 1
];
export function looksLikeCode(options) {
  const texts = options.map((t) => t.trim());
  return texts.every((t) => CODE_SIGNS.test(t)) && texts.some((t) => CODE.some((code) => code.test(t)));
}

// A number as it is typed: "2.5", "-3", "1,000", "1 000", "3 × 10^5". One comma and no point is a decimal point ("2,5"), as
// many phones type it, unless exactly three digits follow it ("1,000", but not "0,125"): then, as wherever there is more than
// one, commas group thousands.
const NUMBER = /[1-9]\d{0,2}(?:,\d{2,3})*,\d{3}(?![\d,])(?:\.\d*)?|[1-9]\d{0,2}(?:[ \u00a0\u202f’']\d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d*)?|[.,]\d+/.source;
const ONE = new RegExp(`^(?:(?:\\p{L} ?)?[=≈~] ?)?(\\p{Sc} ?)?([-+] ?)?(\\p{Sc} ?)?(${NUMBER})(?:(e[-+]?\\d+)| ?[×x*·] ?10\\^([-+]?\\d+))?(?![\\d.,]*\\d)(.*)$`, 'iu');
// A fraction is a number, too: "1/2" is 0.5, and "1 1/2" 1.5. But not one the question gives, which it asks to work out
// ("What is 1/2 as a decimal?", "Divide 7 by 2"), nor one that is a whole number: "12/4" is a sum still to do.
function divided(t, question) {
  // And so is a power of ten alone: "10^3" for 1000.
  const [power, minus, n] = t.match(/^(-?)10\^([-+]?\d{1,2})(?![\d.,^])/) ?? [];
  if (power && !raised(question).includes(`10^${n}`)) return `${minus}1e${n}${t.slice(power.length)}`;
  const [all, sign, whole = 0, a, b] = t.match(/^([-+]? ?)(?:(\d+) )?(\d+) ?\/ ?(\d+)(?![\d.,/])/) ?? [];
  if (!all || !(+b) || a % b === 0) return t;
  // Its two numbers side by side in the question, as in "2 of 5 marbles are red", are no fraction yet: that is the answer.
  const near = spelled(question).match(new RegExp(`(?<!\\d)${a}(?!\\d)(\\D{1,16})(?<!\\d)${b}(?!\\d)`))?.[1];
  if (near && (/^ ?[/÷:] ?$|^\}\{$|\bover\b|\bdivided\b/i.test(near) || (/\bby\b/i.test(near) && /\bdivide\b/i.test(question)) || /\bdecimal\b/i.test(question))) return t;
  return `${sign}${+whole + a / b}${t.slice(all.length)}`;
}
// Number words: after a number, or after one of these small words, they make it another one ("3 point five", "2 hundred fifty"),
// and so does "1 hour and a half".
const COUNT = 'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|thousand';
const MORE = new RegExp(`^[ -]*(?:(?:and|or|to|point|dot|comma|times|by|over|plus|minus) )?(?:${COUNT})s?(?!\\p{L})|\\b(?:below|under|minus) zero\\b|^below$|\\band a (?:half|quarter|third)\\b`, 'iu');
// A number in words, up to 999: "four", "forty-two", "a hundred", "two hundred and ten". It is one alone, with a unit, with the
// question's own words ("five eggs"), or before what inFull reads ("two million", "four and a half"). With any other word it stays as
// it is, which has the box ask again: "zero point five", "zero or one", "two in three".
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const IN_WORDS = new RegExp(`^(?:(an?|${ONES.slice(1, 10).join('|')}) hundred(?!\\p{L})(?: and(?= ))?)?(?: ?(?:(${TENS.join('|')})(?:[ -](${ONES.slice(1, 10).join('|')}))?|(${ONES.join('|')}))(?!\\p{L}))?`, 'iu');
function inDigits(t, unit, question) {
  const [all, hundreds, tens, ones, one] = t.match(IN_WORDS).map((w, k) => (k ? w?.toLowerCase() : w));
  if (!all || / and$/i.test(all)) return t;
  const n = 100 * (/^an?$/.test(hundreds ?? '') ? 1 : ONES.indexOf(hundreds ?? 'zero')) + (tens ? 10 * TENS.indexOf(tens) + 20 : 0) + ONES.indexOf(ones ?? one ?? 'zero');
  const rest = t.slice(all.length).replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, '');
  const words = rest.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const known = `${unit} ${question}`.toLowerCase();
  const isKnown = (w) => !/\p{N}|^(?:or|to|and|in|of|out|point|dot|comma|less|more|times|half|third|quarter)$/u.test(w) && !IN_WORDS.exec(w)[0] && new RegExp(`(?<!\\p{L})${w.replace(/(?<=\p{L}{2})s$/u, '')}`, 'u').test(known);
  const fits = !rest || unitOf(rest) !== null || rest === unit || rest === 'of them' || (n > 0 && GOES_ON.test(rest)) || (words.length > 0 && !MORE.test(rest) && words.every(isKnown));
  return fits ? `${n} ${rest}`.trim() : t;
}
// "f(3) = 9" is 9, where the question asks for f(3).
function asked(t, question) {
  const [all, name] = t.match(/^(\p{L}\(-?[\d.]+\)) ?= ?(?=-?\d)/u) ?? [];
  return all && question.includes(name) ? t.slice(all.length) : t;
}
const GOES_ON = /^(?:and a half|(?:dozen|thousand|million|billion|trillion)s?)(?!\p{L})/iu;
// "(-3)" is -3, and "10^(-5)" and "10^{-5}" are 10^-5.
const asPlain = (t) => t.replace(/^\(([^()]*)\)$/, '$1').replace(/\^(?:\(([-+]?\d+)\)|\{([-+]?\d+)\})/g, '^$1$2');
// "3 and a half" is 3.5, and "3 million" 3000000. But where the unit has that word, or the question asks "in millions", it is
// 3. Where they have another such word, nothing says which number is meant: '' has the box ask again.
const SCALE = { dozen: 12, hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const SCALED = new RegExp(`^((?:(?:\\p{L} ?)?[=≈~] ?)?(?:\\p{Sc} ?)?(?:[-+] ?)?(?:\\p{Sc} ?)?)(${NUMBER})( and a half\\b)?((?: (?:${Object.keys(SCALE).join('|')})s?\\b){0,2})(.*)$`, 'iu');
function inFull(t, unit, question) {
  t = signFirst(t, unit, question);
  const [, before, digits, half = '', scales, rest] = t.match(SCALED) ?? [];
  const words = (scales ?? '').toLowerCase().split(' ').filter(Boolean).map((w) => w.replace(/s$/, ''));
  if (!half && !words.length) return t;
  if (words.length && asksFor(words.at(-1), unit, question)) words.pop();
  else if (words.length && (IN_LETTERS.test(unit) || Object.keys(SCALE).some((w) => asksFor(w, unit, question)))) return '';
  const n = words.reduce((x, w) => x * SCALE[w], readNumber(digits) + (half ? 0.5 : 0));
  return `${before}${Number(n.toPrecision(15))}${rest}`;
}
// A sign in words or behind its number, put before it. "Minus 2", "minus two" and "negative 2" are -2; "minus zero" is no answer. And a charge
// is written "2-" and "3+": but only where the question's own words ask for a charge or an oxidation number, or its unit says
// so. Elsewhere a dash after a number is no minus.
const ASKS_CHARGE = /\b(?:(?:what|which)(?:['’]s| is| are| would be| will be)?|give|state|find|type|write|enter|calculate|determine|work out) (?:(?!(?:of|in|on|with|for|by|per|to|at|from|and|or|has|have|does|do|when|if|that)\b)[\p{L}'’-]+ ){0,4}?(?:charges?(?![- ]?(?:to|density|for)\b)|oxidation (?:number|state)s?)(?!\p{L})/iu;
const isCharge = (unit, question) => ASKS_CHARGE.test(question) || /^e$|\bcharges?\b/.test(unit.trim());
function signFirst(t, unit, question) {
  const below = t.match(/^(?:minus|negative) (?![-+]|zero(?!\p{L}))(.*[^\s+-])$/iu)?.[1];
  if (below) return `-${divided(inDigits(below, unit, question), question)}`;
  const [, n, sign] = t.match(/^\^?(\d+)\^? ?([-+])[\s.,;:!?]*$/) ?? [];
  return n && isCharge(unit, question) ? `${sign}${n}` : t;
}
// Whether the answer is a number of these: the unit says so, or the question, "how many dozen" or "in millions of dollars".
const asksFor = (word, unit, question) =>
  new RegExp(`(?<!\\p{L})${word}(?:f|ves|s)?(?!\\p{L})`, 'iu').test(unit) || new RegExp(`\\b(?:how many|in) (?:(?:ten|hundred)s of )?(?:\\p{L}{0,3}\\p{Sc} ?)?${word}(?:f|ves|s)?(?!\\p{L})`, 'iu').test(question);
// A unit with such a word in letters: "$M", "€ bn", "k$".
const IN_LETTERS = /\p{Sc} ?(?:[kmbt]|[mbt]n)(?!\p{L})|(?<!\p{L})(?:[kmbt]|[mbt]n) ?\p{Sc}/iu;
// Asked for a temperature, K is kelvin.
const KELVIN = /\bkelvins?\b|\bhow (?:warm|hot|cold)\b|\bwhat (?:[^\s?.]+ ){0,8}temperature\b/iu;
// A letter that can stand for a thousand, a million or a billion is a unit only where the question has that very letter as one.
const MULTIPLE = /^[kKMBGT]$/;
const isOwn = (letter, unit, question) => (letter === 'K' && KELVIN.test(`${unit} ${question}`)) || (letter === 'B' && /\bbytes?\b/i.test(`${unit} ${question}`)) || (unit ? unit.replace(/\\[a-z]+|[{}$\\]/gi, '').trim() === letter : new RegExp(`\\b(?:how many|in|In) ${letter}(?!\\p{L})`, 'u').test(question));
// The words after a number that are a part of it: "3 halves", "3 and a quarter". Not where they are what it is asked in.
const PART = /^(?:and an?|an? (?:half|third|quarter)|squared|cubed|to the|(?:mi(?:cro|lli)|nano|pico|centi|mega|giga|tera)|hal(?=f|ves)|third|fourth|quarter|fifth|sixth|seventh|eighth|ninth|tenth|\p{L}+(?:teen|tie)th|\p{L}*illion(?:th|en)?|ml[nd]|mio|mil|millones|milioni|grand|thousand(?:th)?|hundred(?:th)?|dozen|lakh|crore|bn)(?=(?:f|ves|s)?(?!\p{L}))/iu;
const isPart = (thing, unit, question) => PART.test(thing) && !asksFor(thing.match(PART)[0], unit, question);
// The one number that was typed. NaN where there is more than that, or none ("3 or 4", "2-3"), or where it comes with another
// unit than the lesson's, or than the one the question asks for ("20 metres" for cubic metres): then the box asks again, since
// to take the first number there would mark an answer nobody gave. "3 million" is read as written out. Words that are no
// unit the page knows change nothing ("20 comparisons"), but those that make it another number do ("3 halves"), and so does a
// sign or a lone letter: "5x" is not 5, and "5k" neither.
export function readNumber(text, { unit = '', question = '' } = {}) {
  const typed = inFull(divided(inDigits(asked(asPlain(raised(spelled(counted(String(text)).replace(/٫/g, '.').replace(/٬/g, ',')).trim().replace(/[−–]/g, '-'))), question), unit, question), question), unit, question).replace(/[\s.,;:!?]+$/, '');
  const [, before = '', sign = '', money = '', digits, e = '', ten, after] = typed.match(ONE) ?? [];
  if (!digits) return NaN;
  const things = [before + money, withoutFormula(after)].map((t) => t.trim()).filter(Boolean);
  const due = unit ? unitOf(unit) : askedIn(question);
  for (const thing of things) {
    // "8 units²", and what the question itself calls by a name with a number in it: "4 G3P".
    if (/^(?:square |cubic )?units?(?:\^[23])?$/i.test(thing) || (/^\p{L}+\d[\p{L}\d]*$/u.test(thing) && lowered(thing).length > 2 && ` ${lowered(question)} `.match(/[\p{L}\d]+/gu)?.includes(lowered(thing)))) continue;
    const own = unitOf(thing);
    if (MORE.test(thing) || isPart(thing, unit, question) || (MULTIPLE.test(thing) && !isOwn(thing, unit, question))) return NaN;
    if (own === null ? /[\d+*^=<>√]|^\p{L}$/u.test(thing) && thing !== unit : due !== null && own !== due && !(own === '°' && due.startsWith('°'))) return NaN;
  }
  return Number(`${sign.trim()}${ungrouped(digits)}${ten === undefined ? e : `e${ten}`}`);
}
// "18 O2", "18 molecules of O2": a formula after a number is the name of what is counted, and its digits no second number.
const ELEMENT = 'A[cglrstu]|B[aeir]?|C[adelorsu]?|F[er]?|G[ade]|H[efg]?|I[nr]?|Kr?|L[ai]|M[gno]|N[aei]?|Os?|P[bdt]?|R[abn]|S[bceinr]?|T[hi]|U|V|W|Xe|Y|Z[nr]';
const FORMULA = new RegExp(`^((?: ?\\p{L}+)*?)(?:^| )(?:of )?(?=\\p{L}*\\d)(?:(?:${ELEMENT})\\d{0,2}){1,8}[+-]?$`, 'u');
const withoutFormula = (t) => lowered(t).trim().replace(FORMULA, '$1');
// CO₂ and CO2 are one name.
const lowered = (t) => t.replace(/[₀-₋]/g, (c) => SMALL[c]);
// The digits of a number as a computer writes them: no spaces or commas between thousands, and a point for a decimal comma.
const ungrouped = (digits) => digits.replace(/[ \u00a0\u202f’']/g, '').replace(/,/g, /,\d{3}(?!\d)/.test(digits) && !/^0/.test(digits) ? '' : '.');
// Every number a text names, whatever its sign: with its power of ten, a fraction as what it comes to, and a percentage also as
// that part of one. Whether a worked solution comes to its answer goes by them.
const EACH = new RegExp(`(?<![\\d.,])(?:(\\d+) )?(\\d+) ?/ ?([1-9]\\d*)(?![\\d.,]*\\d)|(${NUMBER})(?:(e[-+]?\\d+)| ?[×x*·] ?10\\^([-+]?\\d+))?( ?%)?`, 'gi');
export function numbersIn(text) {
  const t = raised(spelled(counted(String(text)))).replace(/[−–]/g, '-').replace(/\^[{(]([-+]?\d+)[)}]/g, '^$1');
  const found = [];
  for (const [all, whole = 0, top, bottom, digits, e = '', ten] of t.matchAll(EACH)) {
    if (top) found.push(+whole + top / bottom, +top, +bottom);
    else if (digits) {
      const n = Number(`${ungrouped(digits)}${ten === undefined ? e : `e${ten}`}`);
      found.push(n, ...(all.endsWith('%') ? [n / 100] : []));
    }
  }
  for (const [, n] of t.matchAll(/(?<![\d.,]|[×x*·] ?)10\^([-+]?\d{1,3})/gi)) found.push(Number(`1e${n}`));
  return found;
}
// Whether two numbers are the same answer: the server tells right and wrong ones apart by this too.
// The slack is for the computer's own rounding, and goes by the size of the answer: 0 is not 4.5e-10.
export const isNear = (x, answer, tolerance = 0) => Math.abs(x - answer) <= tolerance + 1e-9 * (Math.abs(answer) + tolerance);
// Whether the question's own words say that it asks how much is lost, given off or fallen by: then 5 and -5 are the same answer.
// Not where the sign says something: a change, a charge, or what is left. "To what temperature does it fall?" asks for no loss.
const LOSS = /(?:los(?:e|es|t|ing)|giv(?:e|es|en|ing) (?:off|out)|releas(?:e|es|ed|ing)|fall(?:s|en)?|fell|drop(?:ped)?|decreas(?:e|es|ed)|shrinks?)/.source;
const HOW_MUCH = new RegExp(`(?<!\\bto )\\bhow (?:much|many)\\b(?:(?!\\b(?:left|remain\\w*|after|when|while|if|once|before|until|that|which|gain\\w*|have|has)\\b)[^.?!,;:])*?\\b${LOSS}\\b(?! to\\b)|\\b(?:loses?|falls?|drops?|decreases?|shrinks?) by how (?:much|many)\\b`, 'i');
const saysLoss = (q) => HOW_MUCH.test(q) && !/[Δ∆]|\b(?:chang\w*|charges?|sign|minus|negative|net)\b/i.test(q);
const PERCENT = /[%％٪]|\bper ?cent\b/i;
// Whether a number that was typed is the right one, given what readNumber made of it: also as a percentage where none was
// asked for, "50 %" for 0.5, as a loss with a minus or without, and as a fraction for a rounded answer, "1/3" for 0.33, which is the more exact of the two. An answer
// of one digit is not taken for a rounded one: 1/9 is not 0.1.
export function isRightNumber(typed, given, { answer, tolerance, unit = '', q = '', wrong = [] }) {
  if (isNear(given, answer, tolerance)) return true;
  if (saysLoss(q) && isNear(-given, answer, tolerance) && !wrong.some((w) => isNear(given, w.answer))) return true;
  if (PERCENT.test(typed)) return ![unitOf(unit), askedIn(q)].includes('%') && isNear(given / 100, answer, tolerance);
  const decimals = String(answer).match(/\.(\d+)$/)?.[1].length;
  return decimals > 0 && String(answer).replace(/^-?[0.]+|\./g, '').length > 1 && /\d ?\/ ?\d|[¼-¾⅐-⅞]/.test(typed) && given.toFixed(decimals) === String(answer);
}
// Whether a question asks for a share. What it asks for is named first after the question word: "The chance is 0.3 a day. What is
// the expected number of days?" asks for no chance. Without a question word, all of it is taken for what it asks.
const ASKS = /\b(?:what|which|how|find|give|calculate|work out)\b/i;
const SHARE = /\b(?:probabilit|chance|likel|risk|share|proportion|fraction|per ?cent)(?!\w* ratio)|\bP\(/i;
const OTHER = /\b(?:ratio|relative|odds|expect\w*|average|mean|number|many|much|long|often|times)\b/i;
function asksShare(q) {
  const asked = q.split(/[.?!](?=\s|$)/).filter((s) => ASKS.test(s)).map((s) => s.slice(s.search(ASKS)));
  return (asked.length ? asked : [q]).some((s) => SHARE.test(s) && !OTHER.test(s.slice(0, s.search(SHARE))));
}
// A share has two forms, and one is often typed where the other is asked: 0.442 for 44.2 %, or 44 for a chance of 0.44. Read
// that way the answer is right, and this is what to say of it: "0.442 is 44.2 %". Empty where that is no way to read it. So it
// is where the two could be mixed up: an answer below 1 %, a number the question gives ("Write 0.44 as a percentage"), or
// one that the lesson names among its wrong answers. And a number a hundred times too large is a form of the right one only
// where the question asks for a share: elsewhere a decimal point is in the wrong place.
export function otherForm(typed, given, { answer, tolerance = 0, unit = '', q = '', wrong = [] }) {
  const due = unit ? unitOf(unit) : askedIn(q);
  const percent = due === '%' || (due === null && !unit && /\b(?:what|which) per ?cent/i.test(q));
  const [size, own] = [Math.abs(given), Math.abs(answer)];
  if (PERCENT.test(typed) || (percent ? own < 1 || size >= 1 : unit || due !== null || !asksShare(q) || own < 0.01 || own >= 1 || size < 1)) return '';
  const times = percent ? 100 : 0.01;
  if (!isNear(given * times, answer, tolerance)) return '';
  if (wrong.some((w) => isNear(given, w.answer, tolerance / times))) return '';
  if ((q.match(/\d*[.,]?\d+/g) ?? []).some((n) => Number(n.replace(',', '.')) === size)) return '';
  const said = typed.match(/[-−]?(?:\d[\d.,]*)?[.,]?\d+(?: ?\/ ?\d+)?/)[0];
  const places = (n) => String(n).match(/\.(\d+)$/)?.[1].length ?? 0;
  const as = Number((given * times).toFixed(Math.max(places(answer), said.includes('/') ? 0 : places(given) + (percent ? -2 : 2))));
  return percent ? `${said} is ${as} %.` : `${said} % is ${as}.`;
}
// Whether a number marked wrong is the right one in another way to write it, which the page can't tell from another number: so
// the student says what they meant. A point where others put a comma ("1.250" for 1250), or a share in its other form where
// the two could be mixed up ("0.005" for 0.5 %). A number that is only close is another number, and so is one the question
// gives, or one with nothing but zeros before the point: 0.125 for 125 is a slip by a thousand. Also a more exact one that
// the solution itself comes to, where the test rounded it and named no tolerance: 311.6 for 312.
export function readsAnother(typed, given, { answer, tolerance = 0, unit = '', q = '', wrong = [], solution = [] }) {
  const size = Math.abs(given);
  const ways = (q.match(/\d[\d.,]*/g) ?? []).flatMap((n) => [Number(n.replace(/[.,]$/, '').replace(',', '.')), ...numbersIn(n)]);
  if ([...ways, ...numbersIn(q)].includes(size)) return false;
  if (/^\D*[1-9]\d{0,2}[.,]\d{3}\D*$/.test(typed) && isNear(given * (/,/.test(typed) ? 0.001 : 1000), answer, tolerance)) return true;
  const due = unit ? unitOf(unit) : askedIn(q);
  const percent = due === '%' || (due === null && !unit && /\b(?:what|which) per ?cent/i.test(q));
  if (!tolerance && isRounded(given, answer) && !/\b(?:round(?:ed)?|nearest|whole|integer)\b/i.test(q) && (unit || !/\bhow many\b/i.test(q)) && !wrong.some((w) => isNear(given, w.answer))) {
    const reached = solution.flatMap(numbersIn).flatMap((n) => (percent ? [n, 100 * n] : [n]));
    if (reached.some((n) => isRounded(n, Math.abs(answer)) && isSameRounded(n, size))) return true;
  }
  if (PERCENT.test(typed) || !(percent || (!unit && due === null && asksShare(q)))) return false;
  const times = percent ? 100 : 0.01;
  return answer !== 0 && isNear(given * times, answer, tolerance) && !wrong.some((w) => isNear(given, w.answer, tolerance / times));
}
const isRounded = (n, whole) => Number.isInteger(whole) && !isNear(n, Math.round(n)) && Math.sign(whole) * Math.round(Math.abs(n)) === whole && Math.sign(n) === Math.sign(whole);
// Whether two numbers are one, as far as the shorter of them goes: 66.7 and 66.67.
function isSameRounded(a, b) {
  const places = Math.min(...[a, b].map((n) => Math.min(9, String(n).match(/\.(\d+)$/)?.[1].length ?? 0)));
  return places > 0 && a.toFixed(places) === b.toFixed(places);
}
// A number as people write it: 6.02 × 10²³ where a computer has 6.02e+23.
export const shownNumber = (n) => String(n).replace(/e\+?(-?)(\d+)$/, (_, sign, power) => ` × 10${sign && '⁻'}${[...power].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('')}`);
// What still counts as a rounded answer, from the least to the most: "43.5 to 44.9" for 44.2 ± 0.7.
export function countsFrom(answer, tolerance) {
  const places = Math.max(...[answer, tolerance].map((n) => {
    const [digits, power = 0] = String(n).split('e');
    return Math.max(0, (digits.split('.')[1] ?? '').length - power);
  }));
  return [answer - tolerance, answer + tolerance].map((n) => shownNumber(Number(Number(n.toPrecision(15)).toFixed(Math.min(100, places))))).join(' to ');
}
// The number box is short of one number because there is more than one in it, or none; else it is what stands with it.
export const holdsOne = (text) => (String(text).match(/\d[\d.,]*/g) ?? []).length === 1;
// Whether all that is wrong with it is its unit, "20 metres" for cubic ones. (The k of "5k" is part of the number.)
export function hasOtherUnit(text) {
  const thing = String(text).trim().match(/^[-−–+]? ?\d[\d.,]* ?(\D.*)$/)?.[1] ?? '';
  return holdsOne(text) && !MULTIPLE.test(thing) && unitOf(thing) !== null;
}

// The units the page knows, by name and by sign, each by the one sign it is compared by: "cubic metres", "m^3" and "m³" are
// one, and so are "km per hour", "kph" and "km/h". ("Pounds" are money or a weight, so they are no unit here.)
const [NAMED, SIGNED] = [new Map(), new Map()];
{
  const sized = { m: 'metre meter', g: 'gram gramme', L: 'litre liter', s: 'second sec', N: 'newton', J: 'joule', W: 'watt', V: 'volt', A: 'ampere amp', Ω: 'ohm', Hz: 'hertz', Pa: 'pascal', mol: 'mole', B: 'byte', cal: 'calorie', eV: 'electronvolt' };
  const sizes = { '': '', k: 'kilo', c: 'centi', d: 'deci', m: 'milli', μ: 'micro', n: 'nano', p: 'pico', M: 'mega', G: 'giga', T: 'tera' };
  for (const [sign, names] of Object.entries(sized)) {
    for (const [size, prefix] of Object.entries(sizes)) {
      if (sign === 'B' && !'kMGT'.includes(size)) continue; // no thousandth of a byte
      SIGNED.set(size + sign, size + sign);
      for (const name of names.split(' ')) NAMED.set(prefix + name, size + sign);
    }
  }
  const others = { min: 'minute', h: 'hour hr', d: 'day', wk: 'week', mo: 'month', yr: 'year', K: 'kelvin', '°': 'degree deg', '°C': 'celsius centigrade', '°F': 'fahrenheit', '%': 'percent', $: 'dollar', '€': 'euro', '¢': 'cent', p: 'pence penny', ft: 'foot feet', in: 'inch inches', yd: 'yard', mi: 'mile', lb: 'lbs', oz: 'ounce', ha: 'hectare', kg: 'kilo', 'mi/h': 'mph', 'km/h': 'kmh kph' };
  for (const [sign, names] of Object.entries(others)) {
    SIGNED.set(sign, sign);
    for (const name of names.split(' ')) NAMED.set(name, sign);
  }
  for (const sign of ['£', '¥']) SIGNED.set(sign, sign);
}
SIGNED.set('C', '°C').set('F', '°F');
// Typed in other capitals a sign is still itself, "KG", "ml" or "hz", where it is not another's: mW is not MW.
const LOOSE = new Map([...SIGNED].reverse().map(([sign, own]) => [sign.toLowerCase(), own]));
const UP = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁻': '-', '⁺': '+' };
const raised = (t) => t.replace(/[⁰¹²³⁴-⁹⁺⁻]+/gu, (all) => `^${[...all].map((c) => UP[c]).join('')}`);
const wordSign = (w) => SIGNED.get(w) ?? NAMED.get(w.toLowerCase()) ?? (w.length > 2 && /s$/i.test(w) ? NAMED.get(w.slice(0, -1).toLowerCase()) ?? SIGNED.get(w.slice(0, -1)) ?? LOOSE.get(w.slice(0, -1).toLowerCase()) : undefined) ?? LOOSE.get(w.toLowerCase());
// A unit in that one form, or null where the text is not all units the page knows.
function unitOf(text) {
  const t = raised(text)
    .replace(/\$([^$]*)\$/g, '$1')
    .replace(/\\(?:text|mathrm|mathsf|operatorname)\b/g, '')
    .replace(/\^?\{?\\circ\}?|º/g, '°')
    .replace(/\\mu\b|µ/g, 'μ')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\cdot\b|[·⋅*]/g, ' ')
    .replace(/[`{}\\^]/g, '')
    .replace(/per cent/gi, 'percent')
    .replace(/\b(cubic|cu|square|sq)\.? (\p{L}+)/giu, (_, how, w) => `${w}${/^c/i.test(how) ? 3 : 2}`)
    .replace(/ (squared|cubed)\b/gi, (_, how) => (/^c/i.test(how) ? 3 : 2))
    .replace(/ (?:per|an?) | ?\/ ?/gi, '/')
    .replace(/^m ?s(?=-\d$)/, 'm s') // "ms⁻¹" after a number is a speed
    .replace(/ (\p{L}+)-(\d)$/u, (_, w, n) => `/${w}${n === '1' ? '' : n}`)
    .trim();
  if (!t) return null;
  let known = true;
  const signs = t.replace(/[\p{L}μΩ]+(?=\d?(?:[\s/.]|$))|[^\s/\d.]+/gu, (w) => wordSign(w.replace(/^°(?=\p{L})/u, '')) ?? ((known = false), w));
  if (!known || !/^[^\s\d/]+\d?(?:[ /]+[^\s\d/]+\d?)*$/u.test(signs)) return null;
  return signs.replace(/° ?°/g, '°').replace(/ +/g, '·');
}
// The unit a question asks for, by its words after "how many" or "in": the longest run of them that is one. Null for none.
function askedIn(question) {
  let found = null;
  for (const { index, 0: lead } of question.matchAll(/\b(?:how many|in) /gi)) {
    const words = question.slice(index + lead.length).split(/\s+/).slice(0, 4).map((w) => w.replace(/[?.,;:!)]+$/, ''));
    if (/^(?:an?|the|in)$/i.test(words[0])) continue;
    for (let n = words.length; n > 0; n--) {
      // "How many days in a week?" asks for days, and not for days times inches.
      if (words.slice(1, n).some((w, k) => /^in$/i.test(w) && !/^(?:cubic|cu|square|sq|per)\.?$/i.test(words[k]))) continue;
      const unit = unitOf(words.slice(0, n).join(' '));
      if (unit === null) continue;
      found = unit;
      break;
    }
  }
  return found;
}
// Asked "How many rounds does it take?", an answer of "20 rounds" is the 20 the lesson wants: the count without the word it
// counts, where the question has that word, and not only as a number of them given in it ("How many hours are 120 minutes?").
// Else what was typed, as it is.
export function countOnly(typed, question) {
  const [, count, thing] = String(typed).trim().match(/^([\d.,]*\d) ?(\p{L}[\p{L} -]*?)[.!]?$/u) ?? [];
  if (!thing) return typed;
  const words = (t) => ` ${raised(t).toLowerCase().replace(/ ?[/^] ?/g, ' per ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  // Metres are not what "How many cubic metres?" counts, nor "How many metres per second?". (Seats are, in seats per row.)
  const part = unitOf(thing) !== null;
  const counts = (noun) => words(question).split(words(noun)).some((before, k, all) => k < all.length - 1 && !/\p{N}$/u.test(before) && !(part && (/ (?:cubic|cu|square|sq)$/.test(before) || /^(?:per|squared|cubed) /.test(all[k + 1]))));
  // One of a thing is written without its s: "1 box" for "How many boxes?".
  return [thing, ...(count === '1' ? [`${thing}s`, `${thing}es`] : [])].some(counts) ? count : typed;
}

// The attributes that keep a phone from changing what is typed in a box: no capital to start it, no corrections, no
// spelling marks. Answers and code are not prose.
export function asTyped(field) {
  field.setAttribute('autocapitalize', 'off');
  field.setAttribute('autocorrect', 'off');
  field.spellcheck = false;
  return field;
}
