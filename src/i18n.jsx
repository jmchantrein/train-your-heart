import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { translate, pick, detectLang } from './locales';

const LANG_KEY = 'coherence-lang';
const I18n = createContext(null);

const readStored = () => { try { return localStorage.getItem(LANG_KEY); } catch (e) { return null; } };

export const I18nProvider = ({ children }) => {
  const [lang, setLang] = useState(() => detectLang(readStored(), navigator.languages || [navigator.language]));
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* stockage indisponible */ }
  }, [lang]);
  const value = useMemo(() => ({
    lang,
    setLang,
    t: (key, vars) => translate(lang, key, vars),
    L: (label) => pick(lang, label),
  }), [lang]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
};

// { lang, setLang, t(clé, variables), L(libellé bilingue) }
export const useI18n = () => useContext(I18n);
