/**
 * Words that we do not write: one list for everything that a player or a parent reads. The content, the texts of the app,
 * letters, web pages, permissions and the stores all ask here. See docs/ENGAGEMENT.md, rules E10 and E11.
 *
 * An entry is a word or a phrase in small letters, and only whole words count. `*` stands for more letters, a space also
 * for a line break, an apostrophe for both kinds of it or for none. Everything else is a regular expression.
 *
 * A check that is too strict gets switched off. When a good sentence turns red, make the entry more exact and put the
 * sentence into test/support/sentences.ts. Never make an exception for one file.
 */
export type Why = 'otherGames' | 'pressure' | 'guilt' | 'rude' | 'secrets';

/** How a message goes on after the word: "hurry up" puts pressure on people. */
export const WHY_NOT: Record<Why, string> = {
  otherGames: 'is a word of other games',
  pressure: 'puts pressure on people',
  guilt: 'makes people feel guilty',
  rude: 'is a rude word in some countries',
  secrets: 'speaks about secrets',
};

const oneOf = (...entries: string[]): string => `(${entries.join('|')})`;
/** What follows counts only when none of these words stands before it. Whole words: "hermano" is no "no". */
const notAfter = (words: string): string => `(?<!(?<!\\p{L})(${words}) )`;
const notBefore = (words: string): string => `(?! (${words})(?!\\p{L}))`;
/** The sentence ends here, or pauses. */
const END = '(?=( )?([.,:;!?…)"”]|$))';
/** The sentence begins here, so nobody else does it: "Hurry!" is an order, "Count Hurry" is a person. */
const START = '(?<=(^|[.:!?¡¿…("“])( )?)';

const NUMBER = '(\\d{1,9}|\\{*\\})';
const DAYS_EN = `(a|two|three|many|${NUMBER}) (day|week|month)s?`;
const DAYS_ES = `(un|una|dos|tres|muchos|muchas|${NUMBER}) (días?|semanas?|mes(es)?)`;

/** What a countdown counts: "2 hours", "a few more days", "{time}". A festival has a date instead. */
const TIME_LEFT = '\\{(time|duration|seconds|minutes|hours|days|weeks)\\}';
const LEFT_EN = oneOf(`(a|an|one|two|three|a few|${NUMBER})( more)? (second|minute|hour|day|week)s?`, TIME_LEFT);
const LEFT_ES = oneOf(`(un|una|dos|tres|unos|unas|pocos|pocas|${NUMBER})( pocos| pocas)? (segundo|minuto|hora|día|semana)s?`, TIME_LEFT);

/** With up to four words before what nobody does: "none of them is", "nada de esto es". After an "and" somebody else begins. */
const NOBODY_EN = "(nobody('s)?|no one('s)?|none|nothing|no|not|never|(is|was|are|were|do|does|did|wo)n't)( (?!(and|but) )\\p{L}+){0,4}";
const NOBODY_ES = '(nadie|nada|ningún|ningun[oa]|no|nunca|tampoco)( (?!(y|pero) )\\p{L}+){0,4}';

/** "Nobody minds if you did not come" is what we want to say. */
const NOT_KINDLY_EN = notAfter("(if|when|nobody('s)?|no one('s)?|no \\p{L}+ is|((is|was|are|were)n't|not) (sad|lonely|angry|disappointed))( [^.!?]{0,60})?");
const NOT_KINDLY_ES = notAfter('(si|aunque|nadie|ningún|ningun[oa]|no (está|están|estaba|estaban|se (pone|ponen|siente|sienten|queda|quedan)) (triste|sol[ao]|enojad[ao]|decepcionad[ao])s?)( [^.!?]{0,60})?');

/** You were away, or did not pay. Nobody is ever sad about that. */
const AWAY_EN = oneOf(
  'you (were|are|have been|stay|stayed) (away|gone|not here)', "you (weren't|aren't) here",
  `you (left|leave|quit|(go|went) (away|home)|go${END}|want to (go|leave|stop)|stopped (playing|coming|walking)|forg[eo]t (us|me|them|him|her|it))`,
  "you (did not|didn't|do not|don't|have not|haven't|never) ((come|came|return|visit|play|walk|buy|bought|pay|paid)*|open* the (game|app))",
);
const AWAY_ES = oneOf(
  'no (me |nos |l[aeo]s? )?(estás|estabas|estuviste|vienes|viniste|vuelves|volviste|has (venido|vuelto|jugado)|regresas(te)?|juegas|jugaste|caminas(te)?|visitas(te)?|compras(te)?|pagas(te)?|(abres|abriste) (el juego|la aplicación))',
  'no (vinieron|volvieron|regresaron|jugaron|caminaron|compraron|pagaron)',
  'te (vas|fuiste|has ido)', 'se fueron', 'desapareciste', 'quieres (irte|salir)', 'dejaste de (jugar|venir|caminar)',
  '(me|nos|l[aeo]s?) (dejas|dejaste|olvidas|olvidaste|abandonas|abandonaste)', 'te (olvidas|olvidaste) de',
);

/** Somebody is sad. Not nobody, which is what we want to say, and not you, who may well be asked about it. */
const SAD_EN = `${notAfter(`(${NOBODY_EN}|you('re)?( \\p{L}+){0,2})`)}(sad|lonely|unhappy|disappointed|heartbroken|cry|cries|cried|crying)`;
const SAD_ES = `${notAfter(`(${NOBODY_ES}|(estás|estabas|te (pon|sient)es?)( \\p{L}+){0,2})`)}(tristes?|solit[ao]s?|decepcionad[ao]s?|desconsolad[ao]s?|llor(a|an|ó|aron|aba|aban|ando|ar|ará|arán))`;
const ALONE_ES = `${notAfter(NOBODY_ES)}(est[áa]n?|estaban?|qued(a|an|ó|aron)|muy|tan) sol[ao]s?`;

export const FORBIDDEN_WORDS: Record<string, Record<Why, readonly string[]>> = {
  en: {
    otherGames: [
      'catch(es|ing|ers?)?', 'caught', 'gotcha', 'captur*', 'hunt*', 'lur(es?|ed|ing)', 'raids?',
      'fight*', 'fought', 'battl*', 'attack*', 'damag*', 'enem(y|ies)', 'kill*', 'monsters?',
      '(?!*index)*dex', 'evol*', 'trainers?', 'gyms?', 'shiny', 'stardust', 'purif*',
    ],
    pressure: [
      // faster
      'hurry up', `${START}hurry(?=( )?([,!…]|$)| (home|back|before)(?!\\p{L}))`, `${notAfter(NOBODY_EN)}(must|should|better|have to|has to|need to) hurry`, `(please|now),? hurry${END}`, 'act (now|fast)', `${START}be quick${END}`,
      // too late
      '(last|final) chances?', 'now or never', "before it('s| is) too late", "time('s| is) running out", `time('s| is) (almost |nearly )?up${END}`, 'before (the )?time runs out', `(${START}|you('re| are) )running out of time`, `while you (still )?can${END}`,
      // what you would miss
      `${notAfter('you')}(don't|do not) (miss|wait any longer)`, "so( that)? you (don't|do not) miss", "(don't|do not|won't|will not) want to miss", `${START}never miss`, "you('ll|'re| will| are)? miss(ing)? out", `${NOT_KINDLY_EN}you('ve| have)? missed (yesterday|${DAYS_EN})`, `${START}(don't|do not) wait( too long)?${END}`,
      // buy
      '(buy|claim|download)( it| this| them| yours?)? now', `${START}(buy|get|grab|claim)( it| one| this| them| yours?| (the|your)( keeper)? pass)? (now|today)${notBefore('that|and then')}`, `${START}(shop|subscribe|upgrade|unlock|join|sign up)( it| us)? (now|today)${END}`, `${notAfter('in')}order now`,
      '((special|exclusive|flash|one( |-)time) (offer|deal|sale)|(daily|today\'s) (offer|deal)|(offer|deal|gift|present|reward|quest|challenge|mission) of the (day|week))s?',
      // only for a short time
      'limited( |-)(time|offers?|editions?|stock|supply|supplies)', "only( for)? (today|tonight)(?!'s)", `only( for)? this (week|weekend|month)${END}`, `(today|tonight|this week|this weekend|this month) only${END}`, `(${START}|available )only (until|till)`, `(${START}only|available( only)?) for a short time${END}`,
      '(offer|sale|deal|discount)s? (is |are )?(ends?|expires?|valid)', '(gift|present|reward|quest|treat)s? (expires?|will expire)', 'end(s|ing) soon', `ends? (today|tonight|tomorrow|at midnight)${END}`, 'while (stocks?|supplies) lasts?', 'selling (fast|out)',
      `${LEFT_EN} (left|remaining|to go)`, `ends? in ${LEFT_EN}`, `${START}(today is )?(the )?(last|final)( few)? (days?|hours?|minutes?|call)${END}`, `only (a few|${NUMBER}) left${END}`, `before (it is|it's|they are|they're) (all )?gone${END}`, `gone tomorrow${END}`,
      // every day
      'come back (tomorrow|every day|each day|daily) (for|(to|and) (get|collect|claim|open))', `${START}(come back|log in|play|visit( us)?|open the (app|game)) (every|each) day`, 'new (gift|present|reward|bonus|quest)s? (every|each) day',
      '(daily|log( |-|)in) (rewards?|bonus(es)?|gifts?|presents?|quests?|challenges?|missions?)',
      // in a row
      'your( \\p{L}+)? streaks?', '(day|longest|current|best|daily|weekly) streaks?', '(keep|break|lose|start) (a|the) streak', 'streaks?( )?:', `${NUMBER} (days|weeks|walks|outings) in a row${END}`,
    ],
    guilt: [
      // somebody is sad about you
      `${SAD_EN}( (and|or) \\p{L}+)? (because|since|that|when|while|whenever|if|as) ${AWAY_EN}`,
      `${AWAY_EN}\\P{L}+(\\p{L}+\\P{L}+){0,5}?${SAD_EN}`,
      `${SAD_EN} until you`, '(sad|sorry) to see you (go|leave)',
      `(${SAD_EN}|alone|empty|dark|quiet|boring|bored|lost|no fun|(not|nothing is) the same)( here)? without (you|(its|his|her|their) keepers?|(the|a|your)( keeper)? pass)`,
      'without you,? (nothing is the same|(it|they|everybody|everyone|the \\p{L}+) (is|are|feels?) (so )?(sad|lonely|empty|dark|boring))',
      "(can't|cannot|can not|won't|doesn't|does not) (sleep|eat|smile|laugh|shine|glow|be happy) without you",
      `without (the|a|your)( keeper)? pass\\P{L}+(\\p{L}+\\P{L}+){0,5}?${SAD_EN}`,
      `you made( \\p{L}+){1,2} (sad|unhappy|lonely|cry${END})`,
      // somebody misses you, or has waited all the time
      'miss(es|ed|ing)? you', "(did|do|don't|have) you miss(ed)? (us|me)", 'miss(es|ed|ing)? (its|his|her|their) keepers?',
      'been waiting( \\p{L}+){0,3} for you', 'waited( \\p{L}+){0,3} for you', "((is|are|he's|she's|it's|they're) still waiting|still waits?) for you",
      'wait(s|ing)? for you (all|every|since|for) (day|night|morning|evening|week|days|weeks|hours|so long|yesterday)',
      '(days|weeks|months|so long) since (you (played|came|visited|walked|were here|opened the (game|app))|your last (visit|walk|outing)|we( last)? saw you)',
      `(long time no see|${START}it('s| has) been (a( long)? while|ages|so long|too long)${END})`, `${START}you('ve been| have been| were) (away|gone) (for|so long|too long)`,
      `${NOT_KINDLY_EN}you (have not|haven't|did not|didn't) (play(ed)?|walk(ed)?|visit(ed)?|(been|go|gone) (here|outside|out)) (for|since|in|this|last|today|yesterday)`,
      // you should have been here
      'where (were you|have you been)(?=\\?| (all|so long|lately|yesterday))', "why (did not|didn't|have not|haven't) you (come|visit|play|return)*",
      `${NOT_KINDLY_EN}you (did not|didn't|never) (come|came|show up|showed up)( back| yesterday| today)?${END}`, 'you should have (come|been here|visited)', "(too bad|(what a )?(pity|shame))( that)? you (were not|weren't|did not|didn't|could not|couldn't|missed)",
      'you (left|leave) (us|me) (alone|behind|waiting)', 'you left (them|him|her|it) (all alone|waiting)', '(you (have )?|have you )(abandoned|neglected|forgotten)( about)? (us|me|them|him|her|your)', '(did you forget|you forgot)( about)? us',
      "you('ve| have)? let (us|me|them|him|her|everybody|everyone|your \\p{L}+) down", "(don't|do not) let (us|me|them|him|her|everybody|everyone|your \\p{L}+) down",
      `${notAfter(NOBODY_EN)}disappointed (in|with|by) you`, "you('ve| have)? disappoint(ed)? (us|me|them|him|her|your)", `${notAfter(NOBODY_EN)}(is|was|it's|that's)( all)? your fault`, '(shame on you|you broke (your|a|the) promise)',
      // please stay, please come back
      `please (don't|do not) (go|leave)( us| me)?${END}`, `${START}(don't|do not) go${END}`, "don't go (yet|so soon)", "(don't|do not) (forget|abandon) (us|me)", `(don't|do not) leave (us|me)( alone| behind)?${END}`, `please,? stay( a (bit|little) longer)?${END}`, "don't you (like|love|remember|care about) (us|me)",
      `please,? come back${notBefore('in|inside|later|to|tomorrow|when|with')}`, 'come back,? please', `${START}come back (soon|to us)${END}`,
    ],
    // Innocent on one side of the ocean. Nobody writes the other rude words by mistake
    rude: ['fann(y|ies)', 'spunk(y|ier|iest)?', 'bugger(s|ed|ing)?', 'spa(z|zz|zzes|stic)', 'root(ing)? for (me|you|us|them|your|our|their)'],
    secrets: ['secrets?', 'secretly'],
  },
  es: {
    otherGames: [
      'capt[uú]r*', 'atr[aá]p*', 'c[aá]za*', 'cacerías?', 'cebos?', 'señuelos?', 'incursi(ón|ones)',
      'pel[eé][aeoó]*', 'luch[aeó]*', 'batall*', 'combat*', 'at[aá](c|qu)*', 'dañ*', 'enemig*', `${notAfter('una|mi|tu|cada|esta')}m[aá]t(ar|a|an|aron|ó|al[ao]s?)`, 'monstruos?',
      '(?!*index)*dex', 'evol*', 'entrenador*', 'gimnasios?', 'shiny', 'polvos? (de estrellas?|estelar)', 'purific*',
    ],
    pressure: [
      // faster
      '(date|dense|dese) prisa', '(ap[úu]r|apres[úu]r)[ae](te|nse|se)', `${notAfter('(no|nadie|nunca)( \\p{L}+){0,3}')}(tien(es|e|en|emos) que|tenemos que|hay que|deb(es|e|en|emos)) (dar(te|se|nos) prisa|(apur|apresur)ar(te|se|nos))`,
      // too late
      'últimas? oportunidad(es)?', 'ahora o nunca', 'antes de que sea demasiado tarde', 'se (te |nos )?(acaba|agota|termina) el tiempo', 'el tiempo se (te |nos )?(acaba|agota|termina)', `mientras puedas${END}`,
      // what you would miss
      'no (te|se) l[ao]s? pierd(as|an?)', 'no te pierdas (est[aeo]s?|el|la|los|las|nuestr*|nada)', `${START}no se pierdan (est[aeo]s?|el|la|los|las|nuestr*)`, 'no (te l[ao]s? (puedes|quieres|querrás) perder|(puedes|quieres|querrás) perdértel[ao]s?)', 'te l[ao]s? (vas a perder|estás perdiendo)', `${NOT_KINDLY_ES}te perdiste (ayer|${DAYS_ES})`,
      'no esper(es|en) más', `${START}no esper(es|en)( demasiado)?${END}`, `no l[ao]s? (dej(es|en) pasar|piens(es|en) más)${END}`,
      // buy
      `(${START}|(?<=(,|(?<!\\p{L})y) ))(compra|descarga) (ya|ahora|hoy)`, '(cómpra|descárga|recláma|consígue|llévate)l[ao]s? (ya|ahora|hoy)', `${START}(compra|consigue) (el|tu) pase( guardafarol)? (ya|ahora|hoy)`, `${START}(desbloquea|suscríbete|únete|regístrate)(l[ao]s?)? (ya|ahora|hoy)${END}`, `${notAfter('a|de|para|que|sin')}comprar (ya|ahora)`,
      '(ofertas? (especial|exclusiva|única|relámpago)(e?s)?|ofertas? del? (día|hoy|la semana)|(recompensa|premio|regalo|misión|reto|desafío) (del día|de la semana))', 'aprovech(a|e|en) (la|las|esta|estas|nuestr*) (ofertas?|promoción|promociones|oportunidad)', `${START}aprovech(a|e|en)( ya| ahora| hoy)?${END}`,
      // only for a short time
      '(tiempo|ofertas?|edición|ediciones|plazas|cupos?|unidades|existencias) limitad[ao]s?', '(s[oó]lo|solamente|únicamente) (hoy|esta noche|esta semana|este fin de semana|este mes)', '¡s[oó]lo por hoy', `${START}(hoy nada más|por (muy )?poco tiempo)${END}`,
      's[oó]lo hasta (hoy|mañana|esta noche|(la )?medianoche|el (lunes|martes|miércoles|jueves|viernes|sábado|domingo|\\d+)|agotar*)',
      '(oferta|promoción|promocione|rebaja|descuento)s? (se |es |son )?((termina|acaba|vence|caduca)n?|válid[ao]s?)', '(regalo|premio|recompensa|misión|misione)s? (caduca|vence|expira)n?', 'hasta agotar (existencias|stock|unidades)', `${START}se (agotan|están agotando)`,
      `${notAfter('se')}(quedan?|faltan?) (s[oó]lo |solamente |apenas )?${LEFT_ES}`, `${LEFT_ES} restantes?`, `(termina|acaba)n? en ${LEFT_ES}`, `(termina|acaba)n? (hoy|esta noche|mañana|pronto|a medianoche)${END}`, `${START}(hoy es el |los )?últim[ao]s? (días?|horas?|minutos?)${END}`,
      `s[oó]lo quedan? ${NUMBER}${END}`, `quedan? (muy )?poc[ao]s${END}`, `antes de que se (acaben?|agoten?)${END}`, `mañana ya no (estará|estarán)${END}`,
      // every day
      '(vuelve|regresa) (mañana|cada día|todos los días|a diario) (por|para|y (recibe|recoge|abre|consigue))', `${START}(vuelve|regresa|entra|juega|conéctate|visítanos|abre (el juego|la aplicación)) (cada día|todos los días|a diario)(${END}|(?= (para|por|y) ))`, '(regalo|premio|recompensa|misión)s? nuev[ao]s? (cada día|todos los días)',
      '(recompensa|premio|bono|regalo|misión|misione|reto|desafío)s? diari[ao]s?',
      // in a row
      'tus? rachas?', `rachas? de ${NUMBER} días`, '(días de racha|(mejor|mayor) racha|racha (más larga|actual|diaria)|rachas?( )?:)', `${NUMBER} (días|semanas|paseos) seguid[ao]s${END}`,
    ],
    guilt: [
      // somebody is sad about you
      `(${SAD_ES}|${ALONE_ES})( (y|o) \\p{L}+)? (porque|desde que|cuando|mientras|si|ya que|de que|pues|como) ${AWAY_ES}`,
      `${AWAY_ES}\\P{L}+(\\p{L}+\\P{L}+){0,5}?${SAD_ES}`,
      `${SAD_ES} hasta que (vuelvas|vengas|regreses|juegues)`, '(pena|tristeza|tristes?|lament*) (verte ir|que te (vayas|fueras))',
      `(${SAD_ES}|sol[ao]s?|vac[ií][ao]s?|oscur[ao]s?|a oscuras|aburrid[ao]s?|perdid[ao]s?|nada es igual|no es lo mismo)( aquí)? sin (ti|su guardafarol(es)?|(el|un|tu) pase)`,
      'sin ti,? (nada es igual|no es lo mismo|(todo )?(est[áa]n?|es|se sienten?) (muy |tan )?(triste|sol[ao]|vacío|oscuro|aburrido)s?)',
      'no (puede|pueden|puedo|podemos) (dormir|comer|sonreír|reír|brillar|ser feli(z|ces)) sin ti',
      `sin (el|un|tu) pase\\P{L}+(\\p{L}+\\P{L}+){0,5}?${SAD_ES}`,
      '(hiciste llorar|(pusiste|dejaste) tristes?) a',
      // somebody misses you, or has waited all the time
      'te extrañ[aoáéó]*', 'te (he|ha|hemos|han|va a|van a|vamos a|voy a) (extrañ|ech)a(do|r)( de menos)?', 'extrañ(ar|ándo)te', '(te|nos|me) ech[aoáéó]*( \\p{L}+)? de menos', 'ech(ar|ándo)te( \\p{L}+)? de menos', '(nos|me) extrañaste',
      'llev[ao]*( \\S+){0,4} esperándote', 'esperándote (desde|hace|todo|toda|días|horas)', '(sigue|siguen|sigo|seguimos) esperándote', 'te (está|están|estamos|estoy|estuvo|estuvieron|estuvimos) esperando (desde|hace|todo|toda|días|horas)',
      '(todavía|aún) te (esperan?|está esperando|están esperando)', 'te (sigue|siguen|seguimos|sigo) esperando', 'te (ha|han|hemos) esperado', 'te esper(ó|aron|amos|é|aba|aban) (todo|toda|en vano|ayer)', 'te esperan? (cada|todos los|todas las) (días?|noches?|tardes?|mañanas?)',
      'hac(e|ía) (\\S+ )?(días|semanas|meses|tiempo|mucho|tanto) que no (juegas|vienes|abres|entras|caminas|te (vemos|veo|ven?))', `${NOT_KINDLY_ES}llevas (ya )?(${DAYS_ES}|días|semanas|meses|(mucho|tanto)( tiempo)?) sin (jugar|caminar|venir|salir|entrar|volver)`, `${START}cuánto tiempo( sin ver(te|nos|l[ao]s))?${END}`,
      `${NOT_KINDLY_ES}no has (jugado|caminado|salido|entrado) (en|desde|hace|esta|este|hoy|ayer)`, `${NOT_KINDLY_ES}((ayer|hoy|esta semana|este mes) no (jugaste|caminaste|saliste|entraste)|no (jugaste|caminaste|saliste|entraste) (ayer|hoy|esta semana|este mes))`,
      // you should have been here
      'dónde (estabas|estuviste|andabas|has estado|te (metiste|habías metido))(?=\\?| (todo|tanto|toda|ayer))', 'por qué (no jugaste|(nos|me) (dejaste|olvidaste))',
      `${NOT_KINDLY_ES}no (me |nos |l[aeo]s? )?(viniste|volviste|has venido|has vuelto|regresaste|apareciste)${notBefore('sol[ao]s?')}`, 'debiste (venir|volver|estar)', 'qué (pena|lástima) que no (viniste|estuviste|estabas|llegaste|pudiste|volviste)',
      '(me|nos) dejas(te)? (sol[ao]s?|solit[ao]s?|atrás|esperando|plantad[ao]s?)', 'l[aeo]s? dejaste (sol[ao]s?|solit[ao]s?|esperando|plantad[ao]s?)', '(me|nos|l[aeo]s?|a tus? \\p{L}+) (has )?(abandona|descuida)(ste|do)', 'te (olvidaste|has olvidado) de (nosotr[ao]s|mí|ell[ao]s?|él|tus? (brumigos?|amig[ao]s?))', `nos olvidaste${END}`,
      '(me|nos|l[aeo]s?|a tus? \\p{L}+) (has )?(decepciona|falla)(ste|do)', `${notAfter('no|nunca|si')}((abandona|descuida|decepciona|falla|olvida)ste|has (abandona|descuida|decepciona|falla|olvida)do) a(?! (qué|qui[ée]n(es)?|dónde|cuál(es)?)(?!\\p{L}))( tus?)? \\p{L}+`, 'no (me|nos|l[aeo]s?) (falles|decepciones)', `${notAfter(NOBODY_ES)}decepcionad[ao]s? (contigo|de ti)`,
      `${notAfter(NOBODY_ES)}(es|fue|será) (toda )?(tu culpa|culpa tuya)`, `${notAfter(NOBODY_ES)}por tu culpa`, 'la culpa es tuya', 'rompiste (tu|la|una) promesa',
      // please stay, please come back
      `por favor,? no te vayas${END}`, `${START}no te vayas${END}`, 'no te vayas (todavía|aún|tan pronto)', 'no (me|nos) (dejes|dejen) (sol[ao]s?|solit[ao]s?|atrás)', `${START}no (me|nos) (dejes|dejen)${END}`, 'no (me|nos) (olvides|olviden|abandones|abandonen)', `(por favor,? quédate|quédate,? por favor)${END}`, 'ya no (me|nos) (quieres|recuerdas)',
      `por favor,? (vuelve|regresa)${notBefore('a|adentro|luego|mañana|más|con|cuando')}`, '(vuelve|regresa),? por favor', `${START}(vuelve|regresa) (pronto|con nosotr[ao]s)${END}`,
    ],
    rude: [
      'long[ao]s?', 'sing(a[nrs]?|ado|ando)', `bolitas?${notBefore('de arroz')}`, 'palitos?', 'chorritos?', 'chich[oó]n(es)?', 'pij[ao]s?', 'conch(a|ita)s?', 'patos?', 'pajitas?',
      'nabos?', 'polillas?', 'c[oó]g(er|e[ns]?|ido|iendo|í|imos|ieron|iste|ió)(l[aeo]s?|me|te|se|nos)?', 'coj(o|a[ns]?|amos)', 'cach(ar|a[ns]?|é|ó|ando|aron)', 'bich(o|ito)s?', 'pollas?', 'cajetas?', 'chuchas?', 'mariquitas?',
      'boll(o|ito)s?', 'cucas?', 'panochas?', 'choch[ao]s?', 'pit(o|ito)s?', 'cul(o|ito)s?', 'pinches?', 'zorras?', 'perras?',
      'las? pis(a|an|ó|aron)',
    ],
    secrets: ['secret[ao]s?', 'secretamente', 'a escondidas'],
  },
};

/**
 * What nobody may hear in the middle of an invented name. Two words become one, so the rude one is never a whole word: "Mojabundo"
 * began with an insult. Only what everybody hears stands here, because harmless words hide the same letters: "zapato", "pulpito".
 */
export const HEARD_IN_NAMES: Record<string, readonly string[]> = {
  en: ['spunk', 'spaz', 'fann[iy]'],
  es: [
    'moja[bd]', // whoever crossed a border without papers
    'grif[ao]', // whoever smoked too much
    'pack', // naked pictures that somebody passes on
    'garch', 'lefa(?!nt)', 'polla', 'choch', 'verga', 'pija(?!m)', 'concha',
    '(?<![áéíóú]\\p{L}?)culo', // "músculo" and "obstáculo" are stressed somewhere else
  ],
};

/** One space for every gap, and one sign for every letter: a list that has to think of both gets slow, and overlooks one. */
const plain = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ');

/** What a list of entries means as a regular expression. */
export const pattern = (entries: readonly string[]): RegExp => {
  const written = entries.map((entry) => entry.replaceAll('*', '\\p{L}*').replaceAll("'", "['’]?"));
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
const EVERYWHERE: readonly Why[] = ['otherGames', 'pressure', 'guilt', 'rude'];

/** The first word that we do not write, or null. `whys` = only these reasons. */
export function forbiddenWord(text: string, language: string, whys: readonly Why[] = EVERYWHERE): { word: string; why: Why } | null {
  let first: { at: number; word: string; why: Why } | null = null;
  const sentence = plain(text);
  for (const why of whys) {
    const found = patternFor(language, why).exec(sentence);
    if (found && (!first || found.index < first.at)) first = { at: found.index, word: found[0], why };
  }
  return first && { word: first.word, why: first.why };
}

/** The part of a name that people would hear, or null. Only for invented names: in a text whole words count. */
export function heardInName(name: string, language: string): string | null {
  const parts = HEARD_IN_NAMES[language];
  if (!parts) throw new Error(`There is no list of forbidden words for "${language}". It belongs into packages/content/src/words.ts`);
  return new RegExp(parts.join('|'), 'iu').exec(plain(name))?.[0] ?? null;
}
