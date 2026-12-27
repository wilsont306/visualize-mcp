// Puts one of the sample models in the place of the drawing in the open step of a lesson page. For trying the look only.
import { mount } from './kit.js';
import { motor } from './motor.js';
import { sn2 } from './sn2.js';
import { hand } from './hand.js';
import { auto } from './auto.js';
const MODELS = { motor, sn2, hand, auto };
window.newLook = (name, o) => mount(document.querySelector('.step[data-state=now] .rig-stage'), MODELS[name], o);
