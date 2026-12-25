// A whole small lesson in good, short Hindi: what teach says of it, and again after each named text was cut in two as asked.
import { server } from './lib.mjs';
import { hardSentences } from './new/src/lesson/plain.js';
const s = await server('new');
const id = (await s.call('save_research', { topic: 'बर्फ़ पानी पर क्यों तैरती है', kind: 'concept', summary: 'बर्फ़ पानी से हल्की होती है।', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `बर्फ़ पानी से नौ प्रतिशत ज़्यादा जगह लेती है। ${i}`, sources: [i] })), misconceptions: [{ text: 'बर्फ़ पानी से भारी होती है।', sources: [1] }] })).data.research;
const lesson = { topic: 'बर्फ़ पानी पर क्यों तैरती है', goal: 'समझाओ कि बर्फ़ पानी पर क्यों तैरती है।', keyPoints: ['बर्फ़ ज़्यादा जगह लेती है।', 'हल्की चीज़ पानी पर तैरती है।'], blocks: [
  { type: 'note', id: 'a', title: 'भरी हुई बोतल', sources: [1], text: 'पानी से भरी बोतल फ़्रीज़र में रखो। सुबह बोतल फूल जाती है। पानी जमकर बर्फ़ बन गया है। बर्फ़ को ज़्यादा जगह चाहिए। इसलिए वह बोतल को बाहर धकेलती है।' },
  { type: 'quiz', id: 'q', title: 'पहले अंदाज़ा लगाओ', sources: [1], questions: [{ kind: 'predict', q: 'बर्फ़ का टुकड़ा पानी में डालो तो क्या होगा?', options: ['वह तैरेगा', 'वह डूबेगा'], answer: 0, why: [null, 'लोहा डूबता है। बर्फ़ लोहे जैसी नहीं है। वह पानी से हल्की है। उसे नीचे जाने का ज़ोर नहीं मिलता। पानी उसे ऊपर धकेलता है।'], because: 'बर्फ़ उतनी ही जगह में पानी से हल्की है। पानी उसे ऊपर धकेलता है। इसलिए वह डूबती नहीं। वह ऊपर तैरती रहती है। नाव भी ऐसे ही तैरती है।' }] },
  { type: 'steps', id: 's', title: 'खुद करके देखो', sources: [1], items: [{ text: 'एक गिलास में पानी भरो।', why: 'पानी चारों ओर से धकेलता है। नीचे का धक्का सबसे ज़्यादा होता है। इसलिए चीज़ें ऊपर उठती हैं। भारी चीज़ें फिर भी डूब जाती हैं। हल्की चीज़ें ऊपर आ जाती हैं।' }, { text: 'उसमें बर्फ़ डालो और देखो।' }] },
] };
const r = await s.call('teach', { research: id, lesson });
console.log(r.refused ? r.text : r.text.split('\n').filter((l) => /Hard to follow|^- /.test(l)).join('\n'));
const english = structuredClone(lesson); // the same number of sentences, each ending with a full stop and a space
const flat = JSON.parse(JSON.stringify(lesson).replaceAll('।', '.'));
console.log('\nthe same lesson with "." for "।":', hardSentences(flat, {}).length, 'hard; with "।":', hardSentences(lesson, {}).length, 'hard');
// how long are its sentences really?
const all = JSON.stringify(lesson).match(/[^"।?]+[।?]/gu).map((x) => x.trim().split(/\s+/).length);
console.log('words in its sentences: at most', Math.max(...all), 'in', all.length, 'sentences');
const zh = '植物自己做食物。它们用根吸水，用叶子吸空气，用阳光当力气。叶子里有绿色的小工厂，小工厂里有叶绿素，它抓住阳光。水被拆开，氧气跑出来，氢留下来。然后，空气里的碳被抓住，和氢拼在一起，变成糖。糖给植物力气，也变成木头，也变成果子。我们吃果子，也呼吸氧气，所以我们离不开植物。晚上没有阳光，工厂停工，植物也要呼吸。';
const l2 = { ...lesson, blocks: [{ type: 'note', id: 'a', title: 't', text: zh, sources: [1] }] };
console.log('\nChinese, nine short sentences:', JSON.stringify(hardSentences(l2, {}).map((h) => h.why)));
process.exit(0);
