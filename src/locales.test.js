import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGES, translate, pick, detectLang } from './locales.js';
import * as config from './config.js';

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('chaque langue a les mêmes clés et les mêmes variables', () => {
  const [ref, ...others] = Object.keys(MESSAGES);
  for (const lang of others) {
    assert.deepEqual(Object.keys(MESSAGES[lang]).sort(), Object.keys(MESSAGES[ref]).sort(), lang);
    for (const k of Object.keys(MESSAGES[ref])) assert.equal(placeholders(MESSAGES[lang][k]), placeholders(MESSAGES[ref][k]), `${lang} ${k}`);
  }
});

test('tous les libellés bilingues de la configuration sont complets', () => {
  const walk = (v, path) => {
    if (v && typeof v === 'object' && ('fr' in v || 'en' in v)) {
      for (const lang of Object.keys(MESSAGES)) assert.ok(typeof v[lang] === 'string' && v[lang], `${path}.${lang}`);
      return;
    }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(config, 'config');
});

test('variables, pluriels, repli', () => {
  assert.equal(translate('fr', 'session.cycles', { n: 1 }), '1 cycle');
  assert.equal(translate('fr', 'session.cycles', { n: 0 }), '0 cycle');
  assert.equal(translate('en', 'session.cycles', { n: 0 }), '0 cycles');
  assert.equal(translate('en', 'profile.update', { name: 'Morning' }), 'Update “Morning”');
  assert.equal(pick('en', { fr: 'Neige', en: 'Snow' }), 'Snow');
  assert.equal(pick('de', { fr: 'Neige', en: 'Snow' }), 'Neige');
});

test('langue : choix enregistré, sinon navigateur, sinon anglais', () => {
  assert.equal(detectLang('en', ['fr-FR']), 'en');
  assert.equal(detectLang(null, ['fr-CA', 'en']), 'fr');
  assert.equal(detectLang(null, ['de-DE']), 'en');
});
