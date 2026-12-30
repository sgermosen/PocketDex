/**
 * Words that we do not write: one list for everything that a player or a parent reads. The content, the texts of the app,
 * letters, web pages, permissions and the stores all ask here. See docs/ENGAGEMENT.md, rules E10 and E11.
 *
 * An entry is a word or a phrase in small letters, and only whole words count. `*` stands for more letters, a space also
 * for a line break, an apostrophe for both kinds of it or for none. Everything else is a regular expression.
 *
 * A check that is too strict gets switched off. When a good sentence turns red, make the entry more exact and put the
 * sentence into test/words.test.ts. Never make an exception for one file.
 */
export type Why = 'otherGames' | 'pressure' | 'guilt' | 'secrets';

/** How a message goes on after the word: "hurry up" puts pressure on people. */
export const WHY_NOT: Record<Why, string> = {
  otherGames: 'is a word of other games',
  pressure: 'puts pressure on people',
  guilt: 'makes people feel guilty',
  secrets: 'speaks about secrets',
};

const oneOf = (...entries: string[]): string => `(${entries.join('|')})`;
/** What follows counts only when none of these words stands before it. */
const notAfter = (words: string): string => `(?<!(${words}) )`;
const notBefore = (words: string): string => `(?! (${words})(?!\\p{L}))`;
/** The sentence ends here, or pauses. */
const END = '(?=( )?([.,:;!?…]|$))';
/** The sentence begins here, so nobody else does it: "Hurry!" is an order, "Count Hurry" is a person. */
const START = '(?<=(^|[.:!?¡¿…"“])( )?)';

const NUMBER = '(\\d+|\\{*\\})';
const DAYS_EN = `(a|two|three|many|${NUMBER}) (day|week|month)s?`;
const DAYS_ES = `(un|una|dos|tres|muchos|muchas|${NUMBER}) (días?|semanas?|mes(es)?)`;

/** What a countdown counts: "2 hours", "a few more days", "{time}". A festival has a date instead. */
const TIME_LEFT = '\\{(time|duration|seconds|minutes|hours|days|weeks)\\}';
const LEFT_EN = oneOf(`(a|an|one|two|three|a few|${NUMBER})( more)? (second|minute|hour|day|week)s?`, TIME_LEFT);
const LEFT_ES = oneOf(`(un|una|dos|tres|unos|unas|pocos|pocas|${NUMBER})( pocos| pocas)? (segundo|minuto|hora|día|semana)s?`, TIME_LEFT);

/** "Nobody minds if you did not come" is what we want to say. */
const NOT_KINDLY_EN = notAfter('(if|nobody|no one)( [^.!?]{0,60})?');
const NOT_KINDLY_ES = notAfter('(si|aunque|nadie)( [^.!?]{0,60})?');

/** You were away, or did not pay. Nobody is ever sad about that. */
const AWAY_EN = oneOf(
  'you (were|are|have been|stay|stayed) (away|gone|not here)', "you (weren't|aren't) here",
  'you (left|leave|quit|(go|went) (away|home)|want to (go|leave|stop)|stopped (playing|coming|walking)|forg[eo]t (us|me|them|him|her|it))',
  "you (did not|didn't|do not|don't|have not|haven't|never) ((come|came|return|visit|play|walk|buy|bought|pay|paid)*|open* the (game|app))",
);
const AWAY_ES = oneOf(
  'no (me |nos |l[aeo]s? )?(estás|estabas|estuviste|vienes|viniste|vuelves|volviste|has (venido|vuelto|jugado)|regresas(te)?|juegas|jugaste|caminas(te)?|visitas(te)?|compras(te)?|pagas(te)?|(abres|abriste) (el juego|la aplicación))',
  'no (vinieron|volvieron|regresaron|jugaron|caminaron|compraron|pagaron)',
  'te (vas|fuiste|has ido)', 'se fueron', 'desapareciste', 'quieres (irte|salir)', 'dejaste de (jugar|venir|caminar)',
  '(me|nos|l[aeo]s?) (dejas|dejaste|olvidas|olvidaste|abandonas|abandonaste)', 'te (olvidas|olvidaste) de',
);

/** Somebody is sad. Not nobody, which is what we want to say, and not you, who may well be asked about it. */
const SAD_EN = `${notAfter("(nobody|no one|not|never|you('re)?)( \\p{L}+){0,2}")}(sad|lonely|unhappy|disappointed|heartbroken|cry|cries|cried|crying)`;
const SAD_ES = `${notAfter('(nadie|nunca|no|estás|estabas|te (pon|sient)es?)( \\p{L}+){0,2}')}(tristes?|solit[ao]s?|decepcionad[ao]s?|desconsolad[ao]s?|llor(a|an|ó|aron|aba|aban|ando|ará|arán))`;

export const FORBIDDEN_WORDS: Record<string, Record<Why, readonly string[]>> = {
  en: {
    otherGames: [
      'catch(es|ing|ers?)?', 'caught', 'gotcha', 'captur*', 'hunt*', 'lur(es?|ed|ing)', 'raids?',
      'fight*', 'fought', 'battl*', 'attack*', 'damag*', 'enem(y|ies)', 'kill*', 'monsters?',
      '(?!*index)*dex', 'evol*', 'trainers?', 'gyms?', 'shiny', 'stardust', 'purif*',
    ],
    pressure: [
      'hurry up', `${START}hurry(?=( )?([,!…]|$))`, 'last chances?', 'now or never', "before it('s| is) too late", 'time is running out',
      "(don't|do not) (miss|wait any longer)", "you('ll|'re| will| are)? miss(ing)? out", `${NOT_KINDLY_EN}you('ve| have)? missed (yesterday|${DAYS_EN})`,
      '(buy|claim|download)( it| this| them| yours?)? now', `${START}(get|grab) (it|one|this|them|yours?) (now|today)`, `${notAfter('in')}order now`, 'act now',
      'limited( |-)(time|offers?|editions?)', "only (today|tonight)(?!'s)", `(today|tonight|this week|this weekend|this month) only${END}`,
      '(offer|sale|deal|discount)s? (ends?|expires?)', "((daily|today's) (offer|deal)|(offer|deal) of the (day|week))s?", 'end(s|ing) soon', 'while (stocks?|supplies) lasts?',
      `${LEFT_EN} (left|remaining|to go)`, `ends? in ${LEFT_EN}`, `${START}(last|final) (days?|hours?|minutes?|call)${END}`, `only ${NUMBER} left${END}`, `before (it is|it's|they are|they're) (all )?gone${END}`,
      'come back (tomorrow|every day|each day|daily) (for|to (get|collect|claim))',
      'your( \\p{L}+)? streaks?', 'day streaks?', '(daily|log( |-|)in) (reward|bonus)*',
    ],
    guilt: [
      // somebody is sad about you
      `${SAD_EN}( (and|or) \\p{L}+)? (because|since|that|when|while|whenever|if|as) ${AWAY_EN}`,
      `${AWAY_EN}\\P{L}+(\\p{L}+\\P{L}+){0,5}?${SAD_EN}`,
      `${SAD_EN} until you`, '(sad|sorry) to see you (go|leave)',
      `(${SAD_EN}|alone|empty|dark|quiet|boring|bored|lost|no fun|(not|nothing is) the same)( here)? without you`,
      'without you,? (nothing is the same|(it|they|everybody|everyone|the \\p{L}+) (is|are|feels?) (so )?(sad|lonely|empty|dark|boring))',
      "(can't|cannot|can not|won't|doesn't|does not) (sleep|eat|smile|laugh|shine|glow|be happy) without you",
      // somebody misses you, or has waited all the time
      'miss(es|ed|ing)? you', "(did|do|don't|have) you miss(ed)? (us|me)", 'miss(es|ed|ing)? (its|his|her|their) keepers?',
      'been waiting( \\p{L}+){0,3} for you', 'waited( \\p{L}+){0,3} for you', "(is|are|he's|she's|it's|they're) still waiting for you",
      'wait(s|ing)? for you (all|every|since|for) (day|night|morning|evening|week|days|weeks|hours|so long|yesterday)',
      '(days|weeks|months|so long) since (you (played|came|visited|walked|were here|opened the (game|app))|your last (visit|walk|outing)|we( last)? saw you)',
      // you should have been here
      'where (were you|have you been)(?=\\?| (all|so long|lately|yesterday))', "why (did not|didn't|have not|haven't) you (come|visit|play|return)*",
      `${NOT_KINDLY_EN}you (did not|didn't|never) (come|came|show up|showed up)( back| yesterday| today)?${END}`, 'you should have (come|been here|visited)',
      'you (left|leave) (us|me) (alone|behind|waiting)', 'you left (them|him|her|it) (all alone|waiting)', 'you (have )?(abandoned|neglected|forgotten) (us|me|them|him|her|your)',
      "you('ve| have)? let (us|me|them|him|her|everybody|everyone|your \\p{L}+) down", "(don't|do not) let (us|me|them|him|her|everybody|everyone|your \\p{L}+) down",
      `${notAfter('(nobody|no one|not|never)( \\p{L}+){0,2}')}disappointed (in|with|by) you`, "you('ve| have)? disappoint(ed)? (us|me|them|him|her|your)", "(is|was|it's|that's)( all)? your fault",
      // please stay
      `please (don't|do not) (go|leave)( us| me)?${END}`, "don't go (yet|so soon)", "(don't|do not) (forget|abandon) (us|me)", "don't you (like|love|remember|care about) (us|me)",
      `please,? come back${notBefore('in|later|to|tomorrow|when')}`, 'come back,? please',
    ],
    secrets: ['secrets?', 'secretly'],
  },
  es: {
    otherGames: [
      'capt[uú]r*', 'atr[aá]p*', 'c[aá]za*', 'cacerías?', 'cebos?', 'señuelos?', 'incursi(ón|ones)',
      'pel[eé][aeoó]*', 'luch[aeó]*', 'batall*', 'combat*', 'at[aá](c|qu)*', 'dañ*', 'enemig*', `${notAfter('una|mi|tu|cada|esta')}m[aá]t(ar|a|an|aron|ó|al[ao]s?)`, 'monstruos?',
      '(?!*index)*dex', 'evol*', 'entrenador*', 'gimnasios?', 'shiny', 'polvos? (de estrellas?|estelar)', 'purific*',
    ],
    pressure: [
      '(date|dense|dese) prisa', '(ap[úu]r|apres[úu]r)[ae](te|nse|se)', 'últimas? oportunidad(es)?', 'ahora o nunca', 'antes de que sea demasiado tarde', 'se (te |nos )?(acaba|agota|termina) el tiempo',
      'no (te|se) l[ao]s? pierd(as|an?)', 'no te pierdas (est[aeo]s?|el|la|los|las|nuestr*|nada)', 'te l[ao]s? (vas a perder|estás perdiendo)', `${NOT_KINDLY_ES}te perdiste (ayer|${DAYS_ES})`,
      `${notAfter('la|tu|su|una|esta|cada')}(compra|descarga) (ya|ahora)`, '(cómpra|descárga|recláma|consígue|lléva(te)?)l[ao]s? (ya|ahora|hoy)', `${notAfter('a|de|para|que|sin')}comprar (ya|ahora)`, 'no esper(es|en) más',
      '(tiempo|ofertas?|edición|ediciones) limitad[ao]s?', 's[oó]lo (hoy|esta noche|esta semana|este fin de semana|este mes)', '¡s[oó]lo por hoy',
      '(oferta|promoción|promocione|rebaja|descuento)s? (se )?(termina|acaba|vence|caduca)n?', 'ofertas? del? (día|hoy|la semana)', 'aprovech(a|e|en) (la|las|esta|estas|nuestr*) (ofertas?|promoción|promociones|oportunidad)', 'hasta agotar (existencias|stock|unidades)',
      `${notAfter('se')}quedan? (s[oó]lo |solamente |apenas )?${LEFT_ES}`, `(termina|acaba)n? en ${LEFT_ES}`, `${START}últim[ao]s? (días?|horas?|minutos?)${END}`, `s[oó]lo quedan? ${NUMBER}${END}`, `antes de que se (acaben?|agoten?)${END}`,
      '(vuelve|regresa) (mañana|cada día|todos los días|a diario) (por|para)',
      'tus? rachas?', `rachas? de ${NUMBER} días`, '(recompensa|premio|bono)s? diari[ao]s?',
    ],
    guilt: [
      // somebody is sad about you
      `(${SAD_ES}|(est[áa]n?|estaban?|qued(a|an|ó|aron)|muy|tan) sol[ao]s?)( (y|o) \\p{L}+)? (porque|desde que|cuando|mientras|si|ya que|de que|pues|como) ${AWAY_ES}`,
      `${AWAY_ES}\\P{L}+(\\p{L}+\\P{L}+){0,5}?${SAD_ES}`,
      `${SAD_ES} hasta que (vuelvas|vengas|regreses|juegues)`, '(pena|tristeza|tristes?|lament*) (verte ir|que te (vayas|fueras))',
      `(${SAD_ES}|sol[ao]s?|vac[ií][ao]s?|oscur[ao]s?|a oscuras|aburrid[ao]s?|perdid[ao]s?|nada es igual|no es lo mismo)( aquí)? sin ti`,
      'sin ti,? (nada es igual|no es lo mismo|(todo )?(est[áa]n?|es|se sienten?) (muy |tan )?(triste|sol[ao]|vacío|oscuro|aburrido)s?)',
      'no (puede|pueden|puedo|podemos) (dormir|comer|sonreír|reír|brillar|ser feli(z|ces)) sin ti',
      // somebody misses you, or has waited all the time
      'te extrañ[aoáéó]*', 'te (he|ha|hemos|han|va a|van a|vamos a|voy a) (extrañ|ech)a(do|r)( de menos)?', 'extrañ(ar|ándo)te', '(te|nos|me) ech[aoáéó]*( \\p{L}+)? de menos', 'ech(ar|ándo)te( \\p{L}+)? de menos', '(nos|me) extrañaste',
      'llev[ao]*( \\S+){0,4} esperándote', 'esperándote (desde|hace|todo|toda|días|horas)', 'te (está|están|estamos|estoy|estuvo|estuvieron|estuvimos) esperando (desde|hace|todo|toda|días|horas)',
      '(todavía|aún) te (esperan?|está esperando|están esperando)', 'te (sigue|siguen|seguimos|sigo) esperando', 'te (ha|han|hemos) esperado', 'te esper(ó|aron|amos|é|aba|aban) (todo|toda|en vano|ayer)', 'te esperan? (cada|todos los|todas las) (días?|noches?|tardes?|mañanas?)',
      'hac(e|ía) (\\S+ )?(días|semanas|meses|tiempo|mucho|tanto) que no (juegas|vienes|abres|entras|caminas|te (vemos|veo|ven?))',
      // you should have been here
      'dónde (estabas|estuviste|andabas|has estado|te (metiste|habías metido))(?=\\?| (todo|tanto|toda|ayer))', 'por qué (no jugaste|(nos|me) (dejaste|olvidaste))',
      `${NOT_KINDLY_ES}no (me |nos |l[aeo]s? )?(viniste|volviste|has venido|has vuelto|regresaste|apareciste)${notBefore('sol[ao]s?')}`, 'debiste (venir|volver|estar)',
      '(me|nos) dejas(te)? (sol[ao]s?|atrás|esperando|plantad[ao]s?)', 'l[aeo]s? dejaste (sol[ao]s?|esperando|plantad[ao]s?)', '(me|nos|l[aeo]s?|a tus? \\p{L}+) (has )?(abandona|descuida)(ste|do)', 'te (olvidaste|has olvidado) de (nosotr[ao]s|mí|ell[ao]s?|él|tus? (brumigos?|amig[ao]s?))',
      '(me|nos|l[aeo]s?|a tus? \\p{L}+) (has )?(decepciona|falla)(ste|do)', '(abandona|descuida|decepciona|falla)(ste|do) a tus? \\p{L}+', 'no (me|nos|l[aeo]s?) (falles|decepciones)', `${notAfter('(nadie|no|nunca)( \\p{L}+){0,2}')}decepcionad[ao]s? (contigo|de ti)`,
      `${notAfter('no|nunca')}(es|fue|será) (toda )?(tu culpa|culpa tuya)`, 'por tu culpa', 'la culpa es tuya',
      // please stay
      `por favor,? no te vayas${END}`, 'no te vayas (todavía|aún|tan pronto)', 'no (me|nos) (dejes|dejen) (sol[ao]s?|atrás)', 'no (me|nos) (olvides|olviden|abandones|abandonen)', 'ya no (me|nos) (quieres|recuerdas)',
      `por favor,? (vuelve|regresa)${notBefore('a')}`, '(vuelve|regresa),? por favor',
    ],
    secrets: ['secret[ao]s?', 'secretamente', 'a escondidas'],
  },
};

/** What a list of entries means as a regular expression. */
export const pattern = (entries: readonly string[]): RegExp => {
  const written = entries.map((entry) => entry.replaceAll('*', '\\p{L}*').replaceAll("'", "['’]?").replaceAll(' ', '\\s+'));
  return new RegExp(`(?<!\\p{L})(?:${written.join('|')})(?!\\p{L})`, 'iu');
};

const compiled = new Map<string, RegExp>();
function patternFor(language: string, why: Why): RegExp {
  const list = FORBIDDEN_WORDS[language];
  if (!list) throw new Error(`There is no list of forbidden words for "${language}". It belongs into packages/content/src/words.ts`);
  const key = `${language} ${why}`;
  if (!compiled.has(key)) compiled.set(key, pattern(list[why]));
  return compiled.get(key)!;
}

/** Secrets only count where somebody speaks with a child: a secret sauce is fine, "tell me your secret" is not. */
const EVERYWHERE: readonly Why[] = ['otherGames', 'pressure', 'guilt'];

/** The first word that we do not write, or null. `whys` = only these reasons. */
export function forbiddenWord(text: string, language: string, whys: readonly Why[] = EVERYWHERE): { word: string; why: Why } | null {
  let first: { at: number; word: string; why: Why } | null = null;
  for (const why of whys) {
    const found = patternFor(language, why).exec(text);
    if (found && (!first || found.index < first.at)) first = { at: found.index, word: found[0].replace(/\s+/g, ' '), why };
  }
  return first && { word: first.word, why: first.why };
}
