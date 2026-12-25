// The copy check in other languages: a problem that is the source's own exercise word for word, and one that is not.
import { server } from './lib.mjs';
const base = (examples) => ({ topic: 'Movement', kind: 'concept', summary: 'Speed is distance over time.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about speed.`, sources: [i] })), misconceptions: [{ text: 'Faster means farther.', sources: [1] }], examples });
const sets = {
  'English, word for word': ['A train covers 180 km in 2 hours. What is its average speed in km per hour?', 'A train covers 180 km in 2 hours. What is its average speed in km per hour?', true],
  'Russian, word for word': ['Поезд прошёл 180 км за 2 часа. Какова его средняя скорость в километрах в час?', 'Поезд прошёл 180 км за 2 часа. Какова его средняя скорость в километрах в час?', true],
  'Chinese, word for word': ['一列火车2小时行驶180公里，它的平均速度是每小时多少公里？', '一列火车2小时行驶180公里，它的平均速度是每小时多少公里？', true],
  'Arabic, word for word': ['قطع قطار مسافة 180 كم في ساعتين. ما متوسط سرعته بالكيلومتر في الساعة؟', 'قطع قطار مسافة 180 كم في ساعتين. ما متوسط سرعته بالكيلومتر في الساعة؟', true],
  'Hindi, word for word': ['एक रेलगाड़ी 2 घंटे में 180 किमी चलती है। उसकी औसत चाल क्या है?', 'एक रेलगाड़ी 2 घंटे में 180 किमी चलती है। उसकी औसत चाल क्या है?', true],
  'Greek, no numbers': ['Γιατί το πλοίο επιπλέει ενώ μια σιδερένια βίδα βυθίζεται στο νερό;', 'Γιατί το πλοίο επιπλέει ενώ μια σιδερένια βίδα βυθίζεται στο νερό;', true],
  'Russian, another problem with the same three numbers in order': ['У Маши 3 яблока, 4 груши и 5 слив. Сколько всего фруктов?', 'Стороны треугольника равны 3 см, 4 см и 5 см. Чему равна его площадь?', false],
  'Russian, x = 1, 2, 3': ['Расставьте числа 1, 2, 3 по убыванию.', 'Найдите значения функции в точках 1, 2, 3.', false],
  'Chinese, 3 4 5': ['小明有3个苹果、4个梨和5个李子，一共有多少个水果？', '三角形的三条边是3厘米、4厘米和5厘米，它的面积是多少？', false],
  'English, another problem with the same three numbers': ['Maria has 3 apples, 4 pears and 5 plums. How many pieces of fruit is that?', 'The sides of a triangle are 3 cm, 4 cm and 5 cm. What is its area?', false],
  'French, word for word': ['Un train parcourt 180 km en 2 heures. Quelle est sa vitesse moyenne ?', 'Un train parcourt 180 km en 2 heures. Quelle est sa vitesse moyenne ?', true],
  'Polish, word for word': ['Pociąg przejechał 180 km w 2 godziny. Jaka jest jego średnia prędkość?', 'Pociąg przejechał 180 km w 2 godziny. Jaka jest jego średnia prędkość?', true],
};
for (const which of ['new', 'old']) {
  const s = await server(which);
  for (const [name, [example, q, copy]] of Object.entries(sets)) {
    const saved = await s.call('save_research', base([{ text: example, source: 1 }]));
    if (saved.refused) { console.log(which, name, saved.text); continue; }
    const r = await s.call('practice', { research: saved.data.research, sources: [1], problems: [{ kind: 'number', q, answer: 90, solution: ['180 / 2 = 90'] }] });
    const said = r.refused ? 'refused as a copy' : 'taken';
    const right = r.refused === copy;
    console.log(`${which}  ${right ? 'ok   ' : 'WRONG'} ${name.padEnd(62)} ${said}${r.refused && !/copies an exercise/.test(r.text) ? ' ' + r.text : ''}`);
  }
}
process.exit(0);
