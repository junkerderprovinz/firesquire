// Each language keeps to the form of address GlimStone uses, so a page never greets the
// reader politely in one sentence and casually in the next. French, Russian and Ukrainian
// are polite, the rest familiar. The lists name common words of the other form and leave
// out words that also mean something else, such as Italian "lei".
const fs = require('fs');
const path = require('path');
const { DIR, ok, done } = require('./lib');

const OTHER_FORM = {
  cs: 'vás vám váš vaše vaši vašeho vašem vašich můžete chcete vyberte zadejte',
  el: 'σας εσάς εσείς μπορείτε θέλετε επιλέξτε διαλέξτε',
  es: 'usted ustedes seleccione introduzca pulse',
  fi: 'teidän teitä teille voitte valitkaa',
  fr: 'tu ton tes toi choisis veux peux',
  he: 'לכם שלכם אתכם אתם בחרו לחצו משלכם',
  hu: 'ön önt önnek önök válasszon kattintson próbálja',
  it: 'vostro vostra vostri vostre scelga inserisca',
  nl: 'uw uzelf',
  pl: 'państwo państwa możecie wybierzcie',
  pt: 'você vocês selecione introduza arraste compare recarregue',
  ro: 'dumneavoastră dvs puteți doriți alegeți introduceți',
  ru: 'ты тебя тебе твой твоя твоё твою твои твоего твоей твоих можешь хочешь выбери введи',
  tr: 'sizin sizi istiyorsanız isterseniz seçin',
  uk: 'ти тебе тобі твій твоя твоє твою твої твого твоєї твоїх можеш хочеш вибери введи',
};

const texts = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);

console.log('\nEach language keeps to one form of address');
const inWord = '[\\p{L}\\p{M}\\u200c]';
for (const [lang, words] of Object.entries(OTHER_FORM)) {
  const other = new RegExp(`(?<!${inWord})(?:${words.replaceAll(' ', '|')})(?!${inWord})`, 'giu');
  const table = JSON.parse(fs.readFileSync(path.join(DIR, 'lang', `${lang}.json`), 'utf8'));
  const found = Object.entries(table).flatMap(([key, v]) => texts(v).flatMap((s) => (s.replace(/\{\d+\}/g, '').match(other) || []).map((w) => `${key}: ${w}`)));
  ok(`${lang} speaks in one form`, !found.length, found.join(', '));
}

done();
