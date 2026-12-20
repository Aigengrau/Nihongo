// The dictionary of the language being studied. Each pack brings its own —
// JMdict with Japanese deinflection, Wiktionary with an Arabic analyser — and
// they answer the same questions, so no screen needs to know which it has.
import { L } from './lang/index.js';

const d = L.dict;

export const load = d.load;
export const isLoaded = d.isLoaded;
export const ready = d.ready;
export const extend = d.extend;
export const lookup = d.lookup;
export const lookupExact = d.lookupExact;
export const explain = d.explain;
