// What teach says of good, short sentences in languages other than English, and how long it takes the lesson to be.
import { server } from './lib.mjs';
import { secondsOf, minutesSaid } from './new/src/lesson/time.js';
const s = await server('new');
const brief = (topic) => ({ topic, kind: 'concept', summary: 'x y z', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i}.`, sources: [i] })), misconceptions: [{ text: 'A wrong idea.', sources: [1] }] });
const notes = {
  'Hindi: five sentences of 6 to 8 words': 'पौधे अपना खाना खुद बनाते हैं। वे जड़ों से पानी लेते हैं। वे पत्तों से हवा लेते हैं। सूरज की रोशनी उन्हें ताकत देती है। इस तरह पत्तों में शक्कर बनती है।',
  'Urdu: four short sentences': 'پودے اپنا کھانا خود بناتے ہیں۔ وہ جڑوں سے پانی لیتے ہیں۔ وہ پتوں سے ہوا لیتے ہیں۔ سورج کی روشنی انہیں طاقت دیتی ہے۔ یوں پتوں میں شکر بنتی ہے۔',
  'Bengali: five short sentences': 'গাছ নিজের খাবার নিজে তৈরি করে। তারা শিকড় দিয়ে জল নেয়। তারা পাতা দিয়ে বাতাস নেয়। সূর্যের আলো তাদের শক্তি দেয়। এভাবে পাতায় চিনি তৈরি হয়।',
  'Arabic: a question and answers': 'هل تصنع النباتات طعامها بنفسها؟ نعم، فهي تأخذ الماء من الجذور؟ وتأخذ الهواء من الأوراق؟ وتأخذ القوة من ضوء الشمس؟ وهكذا يتكون السكر في الأوراق الخضراء كل يوم؟',
  'Armenian: five short sentences': 'Բույսերն իրենց սնունդը պատրաստում են։ Նրանք ջուր են վերցնում արմատներից։ Նրանք օդ են վերցնում տերևներից։ Արևի լույսը նրանց ուժ է տալիս։ Այսպես տերևներում շաքար է առաջանում։',
  'English: five short sentences': 'Plants make their own food. They take water in through their roots. They take air in through their leaves. Light from the sun gives them the push. That is how sugar is made in a leaf.',
  'Chinese: five short sentences': '植物自己做食物。它们用根吸水。它们用叶子吸空气。阳光给它们力量。这样叶子里就有了糖。',
};
for (const [name, text] of Object.entries(notes)) {
  const id = (await s.call('save_research', brief(name))).data.research;
  const r = await s.call('teach', { research: id, lesson: { topic: name, goal: 'G', keyPoints: ['a', 'b'], blocks: [{ type: 'note', id: 'n', title: 't', text, sources: [1] }] } });
  console.log(`\n== ${name}\n${text}\n${r.refused ? r.text : r.text.split('\n').filter((l) => /Hard to follow|^- blocks/.test(l)).join('\n') || 'nothing to remark'}`);
}
// the same five sentences ten times over, as ten notes: how long is it said to take?
const thai = 'พืชสร้างอาหารของตัวเองได้ รากดูดน้ำจากดินขึ้นมา ใบรับอากาศเข้าไป แสงแดดให้พลังงานแก่ใบ แล้วใบก็สร้างน้ำตาลขึ้นมา';
const khmer = 'រុក្ខជាតិបង្កើតអាហារដោយខ្លួនឯង។ ឫសស្រូបទឹកពីដី។ ស្លឹកយកខ្យល់ចូល។ ពន្លឺព្រះអាទិត្យផ្តល់ថាមពល។ ដូច្នេះស្លឹកបង្កើតស្ករ។';
const lesson = (text) => ({ topic: 'T', goal: text.slice(0, 40), blocks: Array.from({ length: 10 }, (_, i) => ({ type: 'note', id: `n${i}`, title: 't', text: `${text} ${text}`, sources: [1] })) });
console.log('\n== Ten notes that say the same, in minutes of reading (the page\'s and teach\'s own reckoning)');
for (const [name, t] of [['English', notes['English: five short sentences']], ['Chinese', notes['Chinese: five short sentences']], ['Thai', thai], ['Khmer', khmer], ['Hindi', notes['Hindi: five sentences of 6 to 8 words']]]) { const all = secondsOf(lesson(t)).all; console.log(`${name.padEnd(8)} ${(all / 60).toFixed(1)} min, said as ${minutesSaid(all)}`); }
process.exit(0);
