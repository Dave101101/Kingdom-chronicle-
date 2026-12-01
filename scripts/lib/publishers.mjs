// Readable publisher names for domains discovered through news search.
import { hostOf } from './text.mjs';

const KNOWN = {
  'bbc.co.uk': 'BBC News', 'bbc.com': 'BBC News', 'reuters.com': 'Reuters', 'apnews.com': 'Associated Press', 'aljazeera.com': 'Al Jazeera',
  'theguardian.com': 'The Guardian', 'nytimes.com': 'The New York Times', 'washingtonpost.com': 'The Washington Post', 'cnn.com': 'CNN',
  'foxnews.com': 'Fox News', 'nbcnews.com': 'NBC News', 'cbsnews.com': 'CBS News', 'abcnews.go.com': 'ABC News', 'npr.org': 'NPR',
  'abc.net.au': 'ABC News (Australia)', 'smh.com.au': 'The Sydney Morning Herald', 'theage.com.au': 'The Age', 'news.com.au': 'news.com.au',
  'rnz.co.nz': 'RNZ', 'nzherald.co.nz': 'NZ Herald', 'stuff.co.nz': 'Stuff', 'cbc.ca': 'CBC News', 'theglobeandmail.com': 'The Globe and Mail',
  'nationalpost.com': 'National Post', 'premiumtimesng.com': 'Premium Times', 'punchng.com': 'Punch', 'vanguardngr.com': 'Vanguard',
  'guardian.ng': 'The Guardian Nigeria', 'thecable.ng': 'TheCable', 'dailytrust.com': 'Daily Trust', 'channelstv.com': 'Channels TV',
  'nation.africa': 'Nation', 'standardmedia.co.ke': 'The Standard', 'the-star.co.ke': 'The Star (Kenya)', 'citizen.digital': 'Citizen Digital',
  'news24.com': 'News24', 'iol.co.za': 'IOL', 'timeslive.co.za': 'TimesLIVE', 'myjoyonline.com': 'MyJoyOnline', 'graphic.com.gh': 'Graphic Online',
  'monitor.co.ug': 'Daily Monitor', 'newvision.co.ug': 'New Vision', 'thecitizen.co.tz': 'The Citizen (Tanzania)', 'herald.co.zw': 'The Herald (Zimbabwe)',
  'timesofindia.indiatimes.com': 'The Times of India', 'indiatimes.com': 'The Times of India', 'thehindu.com': 'The Hindu', 'hindustantimes.com': 'Hindustan Times',
  'indianexpress.com': 'The Indian Express', 'ndtv.com': 'NDTV', 'dawn.com': 'Dawn', 'tribune.com.pk': 'The Express Tribune', 'thenews.com.pk': 'The News',
  'inquirer.net': 'Philippine Daily Inquirer', 'rappler.com': 'Rappler', 'philstar.com': 'Philstar', 'gmanetwork.com': 'GMA News', 'koreatimes.co.kr': 'The Korea Times',
  'koreaherald.com': 'The Korea Herald', 'scmp.com': 'South China Morning Post', 'straitstimes.com': 'The Straits Times', 'thestar.com.my': 'The Star (Malaysia)',
  'jakartapost.com': 'The Jakarta Post', 'timesofisrael.com': 'The Times of Israel', 'jpost.com': 'The Jerusalem Post', 'haaretz.com': 'Haaretz',
  'telegraph.co.uk': 'The Telegraph', 'independent.co.uk': 'The Independent', 'thetimes.co.uk': 'The Times', 'dailymail.co.uk': 'Daily Mail',
  'irishtimes.com': 'The Irish Times', 'independent.ie': 'Irish Independent', 'rte.ie': 'RTÉ', 'dw.com': 'Deutsche Welle', 'france24.com': 'France 24',
  'euronews.com': 'Euronews', 'kyivindependent.com': 'The Kyiv Independent', 'themoscowtimes.com': 'The Moscow Times', 'rferl.org': 'Radio Free Europe/Radio Liberty',
  'mercopress.com': 'MercoPress', 'batimes.com.ar': 'Buenos Aires Times', 'riotimesonline.com': 'The Rio Times', 'mexiconewsdaily.com': 'Mexico News Daily',
  'jamaica-gleaner.com': 'The Gleaner', 'jamaicaobserver.com': 'Jamaica Observer', 'trinidadexpress.com': 'Trinidad Express', 'newsday.co.tt': 'Newsday',
  'christianitytoday.com': 'Christianity Today', 'religionnews.com': 'Religion News Service', 'christianpost.com': 'The Christian Post',
  'catholicnewsagency.com': 'Catholic News Agency', 'ncregister.com': 'National Catholic Register', 'ncronline.org': 'National Catholic Reporter',
  'americamagazine.org': 'America Magazine', 'cruxnow.com': 'Crux', 'vaticannews.va': 'Vatican News', 'ucanews.com': 'UCA News', 'aciafrica.org': 'ACI Africa',
  'christiantoday.com': 'Christian Today', 'premierchristian.news': 'Premier Christian News', 'churchtimes.co.uk': 'Church Times', 'eternitynews.com.au': 'Eternity News',
  'baptistpress.com': 'Baptist Press', 'cbn.com': 'CBN News', 'christianheadlines.com': 'Christian Headlines', 'worldmag.com': 'WORLD', 'wng.org': 'WORLD',
  'thetablet.co.uk': 'The Tablet', 'catholicherald.co.uk': 'Catholic Herald', 'osvnews.com': 'OSV News', 'aleteia.org': 'Aleteia', 'angelusnews.com': 'Angelus News',
  'deseret.com': 'Deseret News', 'christiandaily.com': 'Christian Daily International', 'persecution.org': 'International Christian Concern',
  'morningstarnews.org': 'Morning Star News', 'opendoors.org': 'Open Doors', 'evangelicalfocus.com': 'Evangelical Focus', 'orthodoxtimes.com': 'Orthodox Times',
  'anglicannews.org': 'Anglican Communion News Service', 'oikoumene.org': 'World Council of Churches', 'fides.org': 'Agenzia Fides', 'asianews.it': 'AsiaNews',
  'licas.news': 'LiCAS.news', 'cbcpnews.net': 'CBCP News', 'catholicregister.org': 'The Catholic Register', 'catholicweekly.com.au': 'The Catholic Weekly',
  'mnnonline.org': 'Mission Network News', 'religionunplugged.com': 'Religion Unplugged', 'getreligion.org': 'GetReligion', 'relevantmagazine.com': 'RELEVANT',
};

export function publisherFromUrl(url) {
  const host = hostOf(url);
  if (!host) return 'Unknown publisher';
  if (KNOWN[host]) return KNOWN[host];
  const parts = host.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const tail = parts.slice(i).join('.');
    if (KNOWN[tail]) return KNOWN[tail];
  }
  return host;
}
