import { VOICES } from './dsp.js';
onmessage = ({ data: name }) => { const [voice, rate] = name.split('@'), list = VOICES[voice](+rate || undefined); postMessage({ name, list }, list.flatMap((n) => n.data.map((d) => d.buffer))); };
