# For the release that brings "Learn from my notes": what README.md and the home page say about what is kept and about
# sources stops being true with it, and the branch claude/rh-notes may not edit them. Run on the joined tree, before it
# goes live:  python3 -I promise.py <root of the joined tree>
# It stops with an error when the promise is not where it was, so that nobody believes it was changed.
import sys, pathlib
root = pathlib.Path(sys.argv[1])
README, SITE, CHECK = root / 'README.md', root / 'site/index.html', root / 'site/tools/check.mjs'

MUST = [  # a promise about what is kept, which would be false
    (README, 'only the research briefs the model saves, which hold public web sources, under random 96-bit ids.',
     "only the research briefs the model saves, under random 96-bit ids. A brief holds public web sources and, for a lesson on the student's own notes, what those notes teach, in short. The model is told to leave out names and anything private."),
    (SITE, 'It keeps only the research briefs the model saves (public web sources) and has no sign-in.',
     'It keeps only the research briefs the model saves (public web sources and, for a lesson on your own notes, what they teach, in short) and has no sign-in.'),
]
MATERIAL = " When the student gives notes, slides, a chapter or a worksheet (`material`), the lesson is on exactly that: its parts are sources too, and 2 web pages check it."
ALSO = [  # what is true for a topic looked up on the web, and not for the student's own notes; each row changes whole or not at all
    [(README, '`research_plan({ topic, kind, minutes? })`', '`research_plan({ topic, kind, minutes?, material? })`')],
    [(README, '`research_plan({ topic, kind })`', '`research_plan({ topic, kind, minutes?, material? })`')],
    [(README, s, s + MATERIAL) for s in ['Every kind needs 3+ sources from 2+ websites and the mistakes learners make.']],
    [(README, s, s + MATERIAL) for s in ['Every kind needs 3+ sources from 2+ websites, misconceptions, and the exercises the sources use.']],
    [(README, 'and the page lists them with links at the end.', "and the page lists them at the end: web pages with links, the student's own notes by their page.")],
    # The home page's sentence, no longer than it was (a line more moves the lesson under it), and the test that holds its
    # numbers to the limits in the code.
    [(SITE, 'It needs at least 3 from 2 sites, or it makes no lesson.', 'It needs at least 3 from 2 sites, or your own notes and 2.'),
     (CHECK, 'from ${BRIEF_LIMITS.domains} sites, or it makes no lesson.`', 'from ${BRIEF_LIMITS.domains} sites, or your own notes and ${BRIEF_LIMITS.checks}.`')],
    [(SITE, 'Every written part links to the pages it came from.', 'Every written part says where it came from: a link, or the page of your notes.')],
]
texts = {p: p.read_text(encoding='utf8') for p in (README, SITE, CHECK)}
if MUST[0][2] in texts[README]: sys.exit(print('already changed'))
def change(row):
    here = all(texts[p].count(old) == 1 for p, old, _ in row)
    for p, old, new in row:
        if here: texts[p] = texts[p].replace(old, new)
        print(f"{'changed ' if here else 'not here'} {p.relative_to(root)}: {old[:70]}")
    return here
found = [change([m]) for m in MUST]
for row in ALSO: change(row)
left = [f'{p.relative_to(root)}: {l.strip()[:120]}' for p, t in texts.items() for l in t.split('\n') if 'public web sources' in l and 'notes' not in l]
if not found[0] or left: sys.exit('STOP, nothing written. The promise reads another way now, change it by hand:\n' + '\n'.join(left or ['README.md: "which hold public web sources" is not there']))
for p, t in texts.items(): p.write_text(t, encoding='utf8')
print('written')
