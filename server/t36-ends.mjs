// The way out tried: the same check with the full stops of these scripts counted as ends of a sentence.
import { readFileSync } from 'node:fs';
import * as now from './new/src/lesson/plain.js';
import * as ends from './new/src/lesson/plain-ends.js';
const texts = readFileSync('./t10.out', 'utf8').split('\n== ').slice(1, 8).map((x) => { const [name, text] = x.split('\n'); return [name, text]; });
texts.push(['Chinese, a longer note', '植物自己做食物。它们用根吸水，用叶子吸空气，用阳光当力气。叶子里有绿色的小工厂，小工厂里有叶绿素，它抓住阳光。水被拆开，氧气跑出来，氢留下来。然后，空气里的碳被抓住，和氢拼在一起，变成糖。糖给植物力气，也变成木头，也变成果子。我们吃果子，也呼吸氧气，所以我们离不开植物。晚上没有阳光，工厂停工，植物也要呼吸。']);
for (const [name, text] of texts) { const l = { topic: 't', goal: 'g', blocks: [{ type: 'note', id: 'n', title: 't', text, sources: [1] }] }; console.log(name.padEnd(42), 'now:', now.hardSentences(l, {}).map((h) => h.why[0]).join() || 'nothing', '| with the ends:', ends.hardSentences(l, {}).map((h) => h.why[0]).join() || 'nothing'); }
