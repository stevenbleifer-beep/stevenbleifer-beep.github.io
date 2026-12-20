import { SETS, ALL_SET, setById } from './deck.js';
import { startApp } from './core.js';

startApp({
  SETS, ALL_SET, setById,
  key: 'steven-reg-study-v1',
  intro: all => `${all.cards.length} cards in six sets, one per Becker section, reworded in plain language. Flashcards, Learn, Test, and Match — progress saves in this browser.`,
  homeExtra: () => `<p class="crosslink">Have your Becker flashcard PDFs? <a href="../reg-exact/">Study the exact Becker wording →</a> (loads from your own files, stays on your device)</p>`,
});
