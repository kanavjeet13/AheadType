import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCodeWords,
  generateCustomDrillWords,
  generateStandardWords,
  generateWeakSpotWords,
} from './drillGenerator';

test('generateStandardWords returns requested count without consecutive duplicates', () => {
  const words = generateStandardWords(50);
  assert.equal(words.length, 50);
  for (let i = 1; i < words.length; i++) {
    assert.notEqual(words[i], words[i - 1]);
  }
});

test('generateWeakSpotWords prioritizes user missed pairs and g/h words', () => {
  const profile = {
    missedPairs: { qu: 12, th: 5 },
    confusedKeys: { 'g→h': 4 },
  };
  const { words, targetedPairs } = generateWeakSpotWords(30, profile);
  assert.equal(words.length, 30);
  assert.ok(targetedPairs.includes('qu'));
  assert.ok(
    words.some((w) => w.includes('qu') || w.includes('gh')),
    'Weak spots drill should include words matching missed pairs or g/h'
  );
});

test('generateCustomDrillWords expands 2-letter pairs and keeps custom words', () => {
  const words = generateCustomDrillWords('qu customword', 20);
  assert.equal(words.length, 20);
  assert.ok(words.some((w) => w === 'customword' || w.includes('qu')));
});

test('generateCodeWords yields C syntax tokens with brackets, pointers, and semicolons', () => {
  const tokens = generateCodeWords(40);
  assert.equal(tokens.length, 40);
  const joined = tokens.join(' ');
  assert.ok(/[;{}()\[\]*&]/.test(joined), 'C code drill should contain C syntax punctuation');
});
