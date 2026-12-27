// Relevance filtering and automatic categorisation (transparent keyword scoring, no paid AI).

export const CATEGORIES = [
  { slug: 'church-news', name: 'Church News', blurb: 'Congregations, denominations and parish life around the world.' },
  { slug: 'persecution', name: 'Christian Persecution', blurb: 'Violence, detention and pressure facing Christians because of their faith.' },
  { slug: 'religious-freedom', name: 'Religious Freedom', blurb: 'Laws, rulings and rights shaping freedom of belief and worship.' },
  { slug: 'leaders', name: 'Christian Leaders', blurb: 'Popes, patriarchs, bishops, pastors and ministry leaders.' },
  { slug: 'missions', name: 'Evangelism & Missions', blurb: 'Missionaries, evangelism, Bible translation and church planting.' },
  { slug: 'events', name: 'Christian Events', blurb: 'Synods, assemblies, conferences, pilgrimages and gatherings.' },
  { slug: 'education', name: 'Christian Education', blurb: 'Schools, universities, seminaries and theological education.' },
  { slug: 'humanitarian', name: 'Humanitarian', blurb: 'Christian relief, development and care for the vulnerable.' },
  { slug: 'government', name: 'Christianity & Government', blurb: 'Policy, legislation, courts and politics affecting Christians.' },
  { slug: 'global', name: 'Global Developments', blurb: 'Trends, research and movements shaping world Christianity.' },
];

export const SECTIONS = [
  { slug: 'opinion', name: 'Opinion & Editorials', blurb: 'Commentary, columns and analysis published by Christian and religion outlets. Views are those of the original authors.' },
  { slug: 'history', name: 'Christian History', blurb: 'Anniversaries, archaeology, heritage and the long story of the Church.' },
  { slug: 'global-church', name: 'Global Church Updates', blurb: 'Official news from churches, denominations and world Christian bodies.' },
  { slug: 'special-reports', name: 'Special Reports', blurb: 'In-depth investigations, explainers and the most widely reported developments.' },
];

// Terms that make a story about Christianity. [regex, weight]
const STRONG = [
  /\bchristians?\b/i, /\bchristianity\b/i, /\bchurch(es)?\b/i, /\bcatholics?\b/i, /\bpope\b/i, /\bpontiff\b/i, /\bvatican\b/i,
  /\b(arch)?bishops?\b/i, /\bcardinals?\b(?! (baseball|football|fans|game|win|lose|beat))/i, /\bpastors?\b/i, /\bpriests?\b/i, /\bnuns?\b/i,
  /\bclergy\b/i, /\bevangelicals?\b/i, /\bprotestants?\b/i, /\borthodox (church|christians?|patriarch|believers|faithful|easter|christmas)\b/i,
  /\bpatriarch(ate)?\b/i, /\banglicans?\b/i, /\bbaptists?\b/i, /\bmethodists?\b/i, /\blutherans?\b/i, /\bpresbyterians?\b/i,
  /\bpentecostals?\b/i, /\badventists?\b/i, /\bmennonites?\b/i, /\bquakers?\b/i, /\bepiscopal(ian)?\b/i, /\bcoptic\b/i, /\bmaronite\b/i,
  /\bchaldean\b/i, /\bdiocese\b/i, /\barchdiocese\b/i, /\bparish(es|ioners?)?\b/i, /\bseminar(y|ies|ians?)\b/i, /\bgospel\b/i,
  /\bbible\b/i, /\bjesus\b/i, /\bchrist\b/i, /\bmissionar(y|ies)\b/i, /\bevangeli(sm|st|stic|zation)\b/i, /\becumenical\b/i,
  /\bsynod(al|ality)?\b/i, /\bcathedral\b/i, /\bbasilica\b/i, /\bmonaster(y|ies)\b/i, /\bmonks?\b/i, /\bapostolic\b/i, /\bdeacons?\b/i,
  /\bsalvation army\b/i, /\bworship(pers)?\b/i, /\bcongregations?\b/i, /\bministr(y|ies)\b(?! of)/i, /\bbelievers\b/i, /\bmass\b(?! (shooting|grave|deportation|layoffs|production|media|market|transit|casualt|killing|murder|protest|exodus))/i,
  /\bholy see\b/i, /\bcuria\b/i, /\bnuncio\b/i, /\bjesuits?\b/i, /\bfranciscans?\b/i, /\bcatechis/i, /\bsacrament/i, /\beucharist/i,
  /\bmartyr(s|dom)?\b/i, /\bpilgrim(s|age)\b/i, /\bchristmas\b/i, /\beaster\b(?! island)/i, /\bnativity\b/i, /\bhymns?\b/i,
];
const WEAK = [/\bfaith\b/i, /\breligio(n|us)\b/i, /\bprayer\b/i, /\bpersecution\b/i, /\bblasphemy\b/i, /\bsaints?\b/i, /\badvent\b/i, /\blent\b/i, /\bgod\b/i];

// Non-news items common in Christian feeds.
const NOT_NEWS = [
  /\b(evangelio|evangelho|[ée]vangile) (del|do|du) d[ií]a|\b(santo|saint) (del|do|du) (d[ií]a|jour)|tagesevangelium|lecturas del d[ií]a|liturgia di[áa]ria|lectures du jour|meditaci[oó]n del d[ií]a/i,
  /^(homil[ií]a|hom[ée]lie|predigt)\b/i,
  /\b(daily|today'?s) (reading|readings|mass|devotional|gospel|meditation|prayer)\b/i, /\bsaint of the day\b/i, /\bgospel of the day\b/i,
  /\bword of the day\b/i, /\bprayer of the day\b/i, /^(podcast|episode|ep\.)\b/i, /\bpodcast:/i, /\bwebinar\b/i, /\bsponsored\b/i,
  /\bcrossword\b/i, /\bquiz\b/i, /\bhoroscope/i, /\bcoupon/i, /\bgiveaway\b/i, /\b(black friday|cyber monday) deals?\b/i, /^homily\b/i,
  /^(sunday|weekday) (reflection|homily)/i, /\bjob (opening|vacancy)\b/i, /\bwe('re| are) hiring\b/i, /\bobituaries\b/i, /^watch live\b/i,
  /\blive ?stream\b.*\b(mass|service)\b/i, /^(the )?week in pictures\b/i, /\bnewsletter\b/i, /\bdonate now\b/i,
];

// Common names that look like Christian terms ("Christian Pulisic", "New Orleans Saints").
const FALSE_FRIENDS = [
  /\bChristian (Pulisic|Dior|Horner|Bale|McCaffrey|Eriksen|Slater|Yelich|Louboutin|Lindner|Atsu|Siriano|Nodal|Kabasele|Vieri|Wood|Grey|Kirk|Watford|Benteke|Norgaard|Nørgaard|Fernsby|Laettner|Pulišić|Gonzalez|Walker|Braun|Mbilli|Koloko)\b/g,
  /\b(New Orleans )?Saints\b(?= (coach|quarterback|game|win|beat|lose|fans|roster|season))/g, /\bSt\.? Louis Cardinals\b/g, /\bArizona Cardinals\b/g,
  /\bChristian Science Monitor\b/g, /\bChurch Street\b/g, /\bChurchill\b/g, /\bBishop Sycamore\b/g, /\bGospel music awards\b/gi,
];

function count(res, text) {
  let n = 0;
  for (const re of res) if (re.test(text)) n++;
  return n;
}

/**
 * Decide whether an item is a Christian news story.
 * Dedicated Christian / church / advocacy sources only need to look like news;
 * general news searches need clear Christian terms, including one in the headline.
 */
export function relevance({ title = '', summary = '', kind = 'christian', lang = 'en' }) {
  if (lang !== 'en' && kind !== 'general') {
    if (NOT_NEWS.some((re) => re.test(title))) return { keep: false, reason: 'not-news', score: 0 };
    return { keep: title.length >= 12, reason: 'ok', score: 1 };
  }
  const full = `${title}\n${summary}`;
  if (NOT_NEWS.some((re) => re.test(title))) return { keep: false, reason: 'not-news', score: 0 };
  let t = title, s = summary;
  for (const re of FALSE_FRIENDS) { t = t.replace(re, ' '); s = s.replace(re, ' '); }
  const titleStrong = count(STRONG, t);
  const bodyStrong = count(STRONG, s);
  const weak = count(WEAK, `${t}\n${s}`);
  const score = titleStrong * 2 + bodyStrong + weak * 0.5;
  if (kind === 'general') {
    const keep = titleStrong >= 1 && score >= 3;
    return { keep, reason: keep ? 'ok' : 'off-topic', score };
  }
  // Dedicated outlets: keep unless the item is plainly unrelated to faith.
  if (title.length < 12) return { keep: false, reason: 'too-short', score };
  if (score === 0 && full.length > 0) {
    // Christian outlets sometimes publish general news; require at least a faith signal somewhere.
    return { keep: kind !== 'general' && /\b(faith|religio|believ|spiritual|moral|God)\b/i.test(full), reason: 'weak', score };
  }
  return { keep: true, reason: 'ok', score };
}

// Category signals: [regex, weight]. Title matches count double.
const RULES = {
  persecution: [
    [/\bpersecut(ed|ion|ing)\b/i, 4], [/\bmartyr(ed|s|dom)?\b/i, 3], [/\b(kill(ed|s|ing)?|murder(ed)?|massacre[ds]?|slaughter(ed)?)\b/i, 2],
    [/\b(abduct(ed|ion)|kidnap(ped|ping|s)?)\b/i, 3], [/\b(attack(ed|s)?|raid(ed)?|torched|burn(ed|t)|bomb(ed|ing)?)\b/i, 2],
    [/\b(jihadists?|militants?|islamists?|boko haram|fulani|iswap|al-shabaab|isis|islamic state|herdsmen|bandits)\b/i, 3],
    [/\b(imprison(ed|ment)?|jail(ed)?|detain(ed|ee)?|arrest(ed|s)?|sentenced|prison(er)?s?)\b/i, 2], [/\bblasphemy\b/i, 3],
    [/\bworld watch list\b/i, 4], [/\bopen doors\b/i, 2], [/\b(mob|violence|hostility|crackdown|raid)\b/i, 1], [/\bunderground church\b/i, 3],
    [/\bhouse church(es)?\b/i, 1], [/\bdisplac(ed|ement)\b/i, 1], [/\bforced conversion\b/i, 3],
  ],
  'religious-freedom': [
    [/\breligious (freedom|liberty|liberties)\b/i, 5], [/\bfreedom of (religion|belief|worship|conscience)\b/i, 5], [/\buscirf\b/i, 4],
    [/\banti-conversion\b/i, 4], [/\bblasphemy laws?\b/i, 3], [/\bconscience\b/i, 2], [/\bfirst amendment\b/i, 3], [/\bdiscriminat(ion|ed|ory)\b/i, 2],
    [/\b(church registration|registration of churches|unregistered)\b/i, 3], [/\bhuman rights\b/i, 2], [/\bfree speech\b/i, 2], [/\bban(s|ned)?\b/i, 1],
    [/\bpreach(ing)? (ban|restrictions?)\b/i, 3], [/\bbuffer zones?\b/i, 3], [/\bsilent prayer\b/i, 3],
  ],
  leaders: [
    [/\bpope\b/i, 3], [/\b(arch)?bishops?\b/i, 2], [/\bcardinals?\b/i, 2], [/\bpatriarch\b/i, 3], [/\bmoderator\b/i, 2], [/\bprimate\b/i, 2],
    [/\b(dies|died|death of|passed away|obituary|funeral|mourn)\b/i, 3], [/\b(elected|appointed|installed|consecrated|ordained|resign(s|ed|ation)?|retire(s|d|ment)?|succeed(s|ed)?|named)\b/i, 2],
    [/\b(leader|leaders|leadership|president of the|general secretary|presiding bishop|archbishop of canterbury)\b/i, 1],
    [/\b(pastor|evangelist|theologian|preacher)\b/i, 1], [/\binterview\b/i, 1], [/\bprofile\b/i, 1],
  ],
  missions: [
    [/\bmission(s|ary|aries)?\b/i, 3], [/\bevangeli(sm|st|stic|ze|zing|zation)\b/i, 3], [/\bbible translation\b/i, 5], [/\btranslat(ed|ion)\b.*\bbible\b/i, 3],
    [/\bunreached\b/i, 4], [/\bchurch plant(ing|s|er)?\b/i, 4], [/\brevival\b/i, 3], [/\bbaptiz(ed|es|ing)|baptisms?\b/i, 2], [/\bconver(ts|sions?|ted)\b/i, 2],
    [/\bgospel\b/i, 1], [/\boutreach\b/i, 2], [/\bcrusade\b/i, 2], [/\bjesus film\b/i, 4], [/\bwycliffe|\bimb\b|\bcru\b|\byouth with a mission|ywam/i, 3], [/\bsalvation(s)?\b/i, 1],
  ],
  events: [
    [/\bconference\b/i, 3], [/\bsynod\b/i, 2], [/\bsummit\b/i, 3], [/\b(general )?assembly\b/i, 3], [/\bfestival\b/i, 3], [/\bconvention\b/i, 2],
    [/\bcongress\b(?! (passes|votes|bill|members|lawmakers))/i, 1], [/\bjubilee\b/i, 3], [/\bpilgrimage\b/i, 3], [/\bworld youth day\b/i, 5], [/\bgathering\b/i, 2],
    [/\brally\b/i, 2], [/\bcelebrat(e|es|ed|ion|ions)\b/i, 1], [/\bconsistory\b/i, 4], [/\bconclave\b/i, 4], [/\bcanoniz(ation|ed)|beatif(ication|ied)\b/i, 3],
    [/\b(anniversary|centenary|bicentennial)\b/i, 1], [/\b(event|events|retreat|vigil|march for life|crusade|tour)\b/i, 1], [/\bapostolic (journey|visit|trip)\b/i, 4],
  ],
  education: [
    [/\bschools?\b/i, 3], [/\buniversit(y|ies)\b/i, 3], [/\bcolleges?\b/i, 3], [/\bseminar(y|ies|ians?)\b/i, 4], [/\bstudents?\b/i, 2],
    [/\beducation(al)?\b/i, 3], [/\btheolog(y|ical) (education|school|college)\b/i, 4], [/\bcampus(es)?\b/i, 2], [/\bscholarships?\b/i, 2],
    [/\bcurriculum\b/i, 2], [/\bteachers?\b/i, 2], [/\bbible college\b/i, 4], [/\bhomeschool/i, 3], [/\bgraduat(es|ion|ed)\b/i, 2], [/\bliteracy\b/i, 2],
  ],
  humanitarian: [
    [/\bhumanitarian\b/i, 5], [/\b(aid|relief)\b/i, 3], [/\brefugees?\b/i, 3], [/\b(famine|hunger|starv)/i, 3], [/\b(earthquake|flood(s|ing)?|hurricane|typhoon|cyclone|disaster|wildfire|drought)\b/i, 3],
    [/\bcaritas\b/i, 4], [/\bsamaritan'?s purse\b/i, 4], [/\bworld vision\b/i, 4], [/\bcompassion international\b/i, 4], [/\bcatholic relief services\b/i, 4], [/\btearfund\b/i, 4],
    [/\b(charity|charities|charitable)\b/i, 2], [/\bpoverty\b/i, 3], [/\b(food|meals?|water|wells?|shelter)\b/i, 1], [/\b(hospital|clinic|medical|health ?care)\b/i, 2],
    [/\bdisplaced\b/i, 2], [/\bmigrants?\b/i, 2], [/\b(orphans?|orphanage|vulnerable|homeless(ness)?)\b/i, 2], [/\bdonat(e|ed|ion|ions)\b/i, 1], [/\bvolunteers?\b/i, 1],
  ],
  government: [
    [/\bgovernment\b/i, 3], [/\bparliament(ary)?\b/i, 3], [/\b(law|laws|bill|legislation|legislat(ors|ive|ure))\b/i, 2], [/\b(supreme )?court\b/i, 2],
    [/\belect(ion|ions|oral)\b/i, 3], [/\bpolicy|policies\b/i, 2], [/\b(minister|ministry of)\b/i, 2], [/\b(senate|senator|congressman|congresswoman|lawmakers?)\b/i, 3],
    [/\b(ruling|ruled|judge)\b/i, 2], [/\bpoliti(cs|cal|cians?)\b/i, 3], [/\b(president|prime minister|governor|mayor)\b/i, 1], [/\bstate department\b/i, 3],
    [/\b(trump|white house|administration|regime|junta|kremlin)\b/i, 2], [/\b(vote|voters|voting|ballot|referendum)\b/i, 2], [/\b(tax|funding|budget)\b/i, 1], [/\bnationalism\b/i, 2],
  ],
  global: [
    [/\bglobal(ly)?\b/i, 3], [/\bworldwide\b/i, 3], [/\bworld christian/i, 4], [/\b(survey|poll|study|research|report|data|census)\b/i, 2], [/\bpew\b/i, 4], [/\bbarna\b/i, 4],
    [/\b(growth|grow(ing|s)?|decline|declining|shrink(ing|s)?|trend)\b/i, 2], [/\becumeni(cal|sm)\b/i, 3], [/\bchristian unity\b/i, 4], [/\bworld council of churches\b/i, 4],
    [/\blausanne\b/i, 4], [/\bworld evangelical alliance\b/i, 4], [/\b(millions? of|billion)\b/i, 1], [/\bacross the world|around the world\b/i, 2], [/\bstatistics\b/i, 3], [/\bgen z\b/i, 2],
  ],
};


// Additional English signals found by reviewing what fell into "Church News", and the main
// signals in French, German, Spanish and Portuguese for stories from non-English outlets.
const L = (src, w) => [new RegExp(src, 'iu'), w];
const EXTRA_RULES = {
  persecution: [
    L('\\bsentenc(e|es|ed|ing)\\b', 3), L('\\b(jails|jailing|imprisons|detains|abducts|kidnaps)\\b', 3), L('\\bcaptive(s)?\\b', 3), L('\\bhostage(s)?\\b', 3),
    L('\\b(church|churches) (attacked|burned|bombed|demolished|vandali[sz]ed|closed)\\b', 4), L('\\bdemolish(ed|es)?\\b', 2),
    L('persecu(ci[oó]n|ção|tion|tad|tados|idos|tés)|verfolg', 4), L('m[aá]rtir|martyr|märtyr', 3), L('asesinad|assassinad|tu[ée]s?\\b|getötet|ermordet', 3),
    L('secuestr|sequestr|enlev[ée]|entführ', 3), L('atentado|attentat|anschlag|ataque|attaque|angriff', 2), L('yihad|djihad|dschihad|islamista|islamiste', 3),
    L('encarcelad|preso\\b|presos\\b|emprisonn|inhaftiert|verhaftet|detenid|detid', 3), L('blasfemia|blasphème|blasphemie', 3),
  ],
  'religious-freedom': [
    L('\\brestrictions?\\b', 2), L('\\b(rights lawyer|human rights)\\b', 3), L('\\bbans?\\b.*\\b(church|worship|prayer|bible|christian)', 3), L('\\bconversion law', 4),
    L('libertad religiosa|liberdade religiosa|libert[ée] religieuse|religionsfreiheit|libertad de culto|liberdade de culto', 5),
    L('objeci[oó]n de conciencia|objeção de consciência|libert[ée] de conscience|gewissensfreiheit', 4), L('discrimina', 2), L('derechos humanos|direitos humanos|droits de l.homme|menschenrechte', 3),
  ],
  leaders: [
    L('\\b(appoints|elects|names|installs|ordains|consecrates)\\b', 2), L('\\b(funeral|dies|died)\\b', 2), L('\\bnew (bishop|archbishop|leader|president|moderator|pastor)\\b', 3),
    L('\\bpapa\\b|\\bpape\\b|\\bpapst', 3), L('obisp|bispo|[ée]v[êe]que|bisch[oö]f', 2), L('cardenal|cardeal|kardinal', 2), L('patriarca|patriarche', 3),
    L('nombrad|nomead|nomm[ée]|ernannt|elegid|eleito|[ée]lu\\b|gewählt', 2), L('falleci|faleceu|morreu|d[ée]c[ée]d|gestorben|verstorben|funeral|funérailles|beerdigung', 3),
  ],
  missions: [
    L('\\b(outreach|evangeli[sz]e|evangelistic|bible distribution|new believers|conversions?)\\b', 3), L('\\bmission (trip|field|agency|society)\\b', 4),
    L('misioner|mission[áa]ri|missionnaire|missionar', 3), L('evangeliza|[ée]vang[ée]lis|evangelisier', 3), L('bautism|batism|bapt[êe]me|taufe', 2),
  ],
  events: [
    L('\\b(christmas|easter|advent|lent) (mass|service|services|liturgy|celebration|celebrations|concert|vigil|procession|festival|market)\\b', 4),
    L('\\bcelebrat(ed|es)\\b', 2), L('\\b(feast|liturgy|procession|vigil|pilgrims?|ordination|enthronement|consecration)\\b', 2),
    L('congreso|congresso|congr[èe]s|kongress', 3), L('encuentro|encontro|rencontre|treffen|jornada', 2), L('peregrinaci|peregrinaç|p[èe]lerinage|wallfahrt|pilger', 3),
    L('s[ií]nodo|synode|synodal', 2), L('jubileo|jubileu|jubil[ée]|jubiläum', 3), L('celebra|c[ée]l[ée]br|feier|gottesdienst|missa\\b|misa\\b|messe\\b', 2),
  ],
  education: [
    L('escuela|escola|[ée]cole|schule', 3), L('universidad|universidade|universit[ée]|universität|hochschule', 3), L('seminario|seminário|s[ée]minaire|priesterseminar', 4),
    L('estudiantes|estudantes|[ée]tudiants|studenten|alumnos|alunos|[ée]l[èe]ves|schüler', 2), L('educaci[oó]n|educaç|[ée]ducation|bildung', 3), L('catequesis|catequese|cat[ée]ch[èe]se|katechese', 3),
  ],
  humanitarian: [
    L('\\b(warming cent(er|re)s?|food bank|soup kitchen|shelter|homeless)\\b', 3), L('\\b(gifts? (for|to) (children|families)|toy drive|winter coats)\\b', 3),
    L('humanit[áa]ri', 5), L('\\bayuda\\b|\\bajuda\\b|\\baide\\b|\\bhilfe\\b', 2), L('refugiad|r[ée]fugi[ée]|flüchtling|desplazad|deslocad|d[ée]plac[ée]', 3),
    L('hambre|\\bfome\\b|\\bfaim\\b|hungersnot', 3), L('terremoto|s[ée]isme|erdbeben|inundaci|inundaç|inondation|überschwemmung|hurac[aá]n|furac', 3),
    L('c[áa]ritas', 4), L('pobreza|pauvret[ée]|armut|pobres\\b|pauvres\\b|arme\\b', 2), L('migrant|inmigrant|imigrant|migration', 2),
  ],
  government: [
    L('\\b(pentagon|military|army|troops|governor|gov\\.|proclamation|prime minister|pm\\b|white house|president trump|lawmakers|congressman|senator|supreme court)\\b', 3),
    L('\\b(declares?|orders|signs|vetoes|passes) (a |an |the )?(law|bill|holiday|holidays|decree|order|ban)\\b', 3), L('\\bofficial (holiday|holidays|ban)\\b', 3), L('\\b(election|campaign|vote)\\b', 2),
    L('gobierno|governo|gouvernement|regierung', 3), L('parlamento|parlement|bundestag|congreso nacional', 3), L('\\bley\\b|\\blei\\b|\\bloi\\b|gesetz', 2),
    L('tribunal|gericht|corte suprema|supremo', 2), L('elecciones|eleições|[ée]lections|\\bwahl', 3), L('presidente|pr[ée]sident|bundeskanzler|ministro|ministre|minister', 2), L('pol[ií]tic|politique|politik', 3),
  ],
  global: [
    L('\\b(statistics|census|survey finds|study finds|report finds|trend|trends|year in review|in review)\\b', 3),
    L('mundial|mondial|weltweit', 3), L('encuesta|pesquisa|sondage|umfrage', 3), L('estudio|estudo|[ée]tude|studie|informe|relatório|rapport|bericht', 2), L('ecum[ée]ni|œcum[ée]ni|ökumen', 3),
  ],
};
for (const [cat, rules] of Object.entries(EXTRA_RULES)) RULES[cat].push(...rules);

const PRIORITY = ['persecution', 'religious-freedom', 'humanitarian', 'missions', 'government', 'education', 'events', 'leaders', 'global'];

export function categorize({ title = '', summary = '', source = {} }) {
  const scores = {};
  for (const [cat, rules] of Object.entries(RULES)) {
    let s = 0;
    for (const [re, w] of rules) {
      if (re.test(title)) s += w * 2;
      else if (re.test(summary)) s += w;
    }
    scores[cat] = s;
  }
  // Advocacy outlets primarily document persecution and religious freedom.
  if (source.kind === 'advocacy') scores.persecution += 2;
  const ranked = PRIORITY.map((c) => [c, scores[c]]).sort((a, b) => b[1] - a[1]);
  const [top, topScore] = ranked[0];
  if (topScore < 4) return { category: 'church-news', categories: ['church-news'], scores };
  const categories = [top, ...ranked.slice(1).filter(([, s]) => s >= 6 && s >= topScore * 0.6).map(([c]) => c).slice(0, 2)];
  return { category: top, categories, scores };
}

const OPINION_URL = /\/(opinion|opinions|commentary|column|columns|columnists?|editorials?|views|perspectives?|blogs?|analysis|voices|essays?)\//i;
const OPINION_TITLE = /^(opinion|commentary|column|editorial|analysis|perspective|viewpoint|guest column|letter|opini[oó]n|opini[aã]o|tribune|kommentar|meinung|editorial)\s*[:|–—-]/i;
// Reflections and argument pieces: letters to the editor, "why…" essays, devotional reflections.
const OPINION_HINTS = [/\bletter to the editor\b/i, /^why (must|should|do|does|did|we|i|christians|the church)\b/i, /^(\d+ )?reasons? (why|to)\b/i, /\b(reflection|meditation|devotional)\b/i,
  /^if you(['’]re| are)\b/i, /\b(we|you) (must|need to|should)\b/i, /\bis wrong\b/i, /^in defen[cs]e of\b/i, /^the case (for|against)\b/i];
const HISTORY = [/\bhistor(y|ic|ical|ian)\b/i, /\banniversar(y|ies)\b/i, /\bcentur(y|ies)\b/i, /\bcentenary|bicentenary|millennium\b/i, /\bancient\b/i,
  /\barchaeolog/i, /\bmanuscripts?\b/i, /\bdead sea scrolls\b/i, /\breformation\b/i, /\bnicaea|nicene\b/i, /\bearly church\b/i, /\bheritage\b/i,
  /\brelics?\b/i, /\b\d{2,4}(th|st|nd|rd)? (years|anniversary)\b/i, /\bchurch fathers\b/i, /\bmedieval\b/i];
const GLOBAL_CHURCH = [/\bgeneral synod\b/i, /\bgeneral conference\b/i, /\bgeneral assembly\b/i, /\bworld council of churches\b/i, /\blambeth\b/i,
  /\blutheran world federation\b/i, /\bbaptist world alliance\b/i, /\bworld communion\b/i, /\becumenical patriarch/i, /\bholy synod\b/i,
  /\bsynod(ality)? on\b/i, /\bbishops'? conference\b/i, /\banglican communion\b/i, /\bworld methodist\b/i, /\bwea\b|\bworld evangelical alliance\b/i,
  /\bsouthern baptist convention\b/i, /\bdenomination(s|al)?\b/i, /\bholy see\b/i, /\bvatican\b/i, /\bdicastery\b/i, /\bencyclical\b/i, /\bapostolic exhortation\b/i];
const REPORT = [/\bspecial report\b/i, /\binvestigat(ion|ive|es|ing)\b/i, /\bin-depth\b/i, /\bexplainer\b/i, /\bexplained\b/i, /\bexclusive\b/i,
  /\bdocumentary\b/i, /^inside\b/i, /\bwhat (we know|to know)\b/i, /\ba (closer )?look at\b/i, /\breport finds\b/i, /\bnew report\b/i, /\bdossier\b/i, /^analysis\b/i];

export function sectionsFor({ title = '', summary = '', url = '', source = {}, categories = [] }) {
  const out = new Set();
  if (source.section) out.add(source.section);
  if (OPINION_URL.test(url) || OPINION_TITLE.test(title) || OPINION_HINTS.some((re) => re.test(title))) out.add('opinion');
  const historyHits = HISTORY.filter((re) => re.test(title)).length * 2 + HISTORY.filter((re) => re.test(summary)).length;
  if (historyHits >= 2) out.add('history');
  if (source.kind === 'official' || GLOBAL_CHURCH.some((re) => re.test(title)) || (categories.includes('global') && GLOBAL_CHURCH.some((re) => re.test(summary)))) out.add('global-church');
  if (REPORT.some((re) => re.test(title))) out.add('special-reports');
  return [...out];
}

export const categoryName = (slug) => (CATEGORIES.find((c) => c.slug === slug) || {}).name || 'Church News';
export const sectionName = (slug) => (SECTIONS.find((c) => c.slug === slug) || {}).name || slug;
