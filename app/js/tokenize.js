// Cutting a sentence into tappable words, in the language being studied.
import { L } from './lang/index.js';

export const tokenize = L.tokenizer.tokenize;
export const splitAt = L.tokenizer.splitAt;
export const resetTokenizerCache = L.tokenizer.resetTokenizerCache;
