# The three branches of the day put together in a scratch repository: python3 -I join.py; then npm test in join/.
import re, subprocess, shutil, os
T = '/tmp/claude-0/s/187930985799/scratchpad/trials/notes2'
J = f'{T}/join'
shutil.rmtree(J, ignore_errors=True); os.makedirs(J)
def git(*a, ok=True):
    r = subprocess.run(['git', *a], cwd=J, capture_output=True, text=True)
    if ok and r.returncode: raise SystemExit(f'git {a}: {r.stdout}{r.stderr}')
    return r.stdout
git('init', '-q'); git('config', 'user.name', 'Claude'); git('config', 'user.email', 'noreply@anthropic.com')
git('fetch', '-q', '/home/user/visualize-mcp', '+refs/remotes/origin/claude/rh-eli5:refs/heads/eli5', '+refs/remotes/origin/claude/rh-small:refs/heads/small', '+refs/heads/claude/rh-notes:refs/heads/notes')
git('checkout', '-q', '-b', 'all', 'notes')
os.symlink('/home/user/visualize-mcp/node_modules', f'{J}/node_modules')
open(f'{J}/.git/info/exclude', 'a').write('node_modules\n')
IMPORT = "from './research/brief.js'"
def learn(a, b):
    if 'plainNotes(lesson, brief)' in a and 'timeNote(lesson, brief)' in b: return "      ...(practice ? [] : [timeNote(lesson, brief), ...lessonNotes(lesson), ...plainNotes(lesson, brief)].filter(Boolean)),\n"
    if IMPORT in a:  # the notes' imports, and those of the other branch from files they don't name
        have = {l.split(' from ')[-1] for l in a.splitlines()}
        return a + ''.join(l + '\n' for l in b.splitlines() if l.split(' from ')[-1] not in have)
    if 'Tutor, don' in a and 'Tutor, don' in b: return next(l for l in b.splitlines() if 'Tutor, don' in l) + '\n' + ''.join(l + '\n' for l in a.splitlines() if 'Tutor, don' not in l)
    if 'function researchPlan' in a: return a.replace('const few = minutes < 8;', 'const few = isFew(minutes);').replace('From 8 to 14', 'From 8 (isFew) to 14')
    if 'isFew(brief.minutes)' in b and 'cleanBrief(brief)' in a: return a + '    const few = isFew(brief.minutes);\n'
    return a + b
def docs(a, b):
    if a.startswith('- One goal'): return b.replace(', and each term explained in plain words the first time it appears', '') + a.splitlines(True)[-1]
    if '**Photos.**' in a: return a.rsplit('**Photos.**', 1)[0] + b
    return a + b
WAYS = {
  'src/learn.js': learn,
  'src/research/brief.js': lambda a, b: a.replace("'prerequisites'])", "'prerequisites', 'minutes'])"),
  'docs/lesson-format.md': docs,
}
for branch in ('eli5', 'small'):
    git('merge', '-q', '--no-edit', branch, ok=False)
    for f in git('diff', '--name-only', '--diff-filter=U').split():
        s = open(f'{J}/{f}', encoding='utf8').read()
        out, n = re.subn(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n', lambda m: WAYS.get(f, lambda a, b: a + b)(m.group(1), m.group(2)), s, flags=re.S)
        open(f'{J}/{f}', 'w', encoding='utf8').write(out)
        print(branch, f, n, 'clashes'); git('add', f)
    git('commit', '-q', '-m', f'join {branch}', ok=False)
# A lesson outside a chat names the sources in the message to Claude: a part of the student's notes has no address.
p = f'{J}/src/page/lesson.js'
s = open(p, encoding='utf8').read()
assert s.count('(${s.url})') == 1, 'the list of sources in the message reads another way now'
open(p, 'w', encoding='utf8').write(s.replace('(${s.url})', '(${isYours(s) ? `my ${ownName(s.type, [s.part])}` : s.url})'))
git('commit', '-q', '-am', "outside a chat, a part of the student's notes goes by its page")
print(git('log', '--oneline', '-3'), git('status', '--short'))
