import { mount } from './kit.js'; import { hand } from './hand.js';
const MODELS = { hand };
window.newLook = (name, o) => mount(document.querySelector('.step[data-state=now] .rig-stage'), MODELS[name], o);
