// Country / region detection from headline and summary text.
// Each entry: [Country name, region, [aliases: demonyms, capitals, major cities, regions]].
// Matching is case-sensitive (proper nouns), longest alias first, and matched spans are masked
// so that "Papua New Guinea" never also counts as "Guinea", "South Sudan" never as "Sudan", etc.

export const REGIONS = {
  africa: 'Africa',
  europe: 'Europe',
  'north-america': 'North America',
  'south-america': 'South America',
  asia: 'Asia',
  oceania: 'Oceania',
};

const US_STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida',
  'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts',
  'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island',
  'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'West Virginia', 'Wisconsin', 'Wyoming'];

export const COUNTRIES = [
  // ---------- Africa ----------
  ['Nigeria', 'africa', ['Nigerian', 'Nigerians', 'Abuja', 'Lagos', 'Kaduna', 'Plateau State', 'Benue', 'Borno', 'Kano', 'Enugu', 'Jos', 'Niger Delta', 'Zamfara', 'Katsina', 'Ibadan', 'Owerri', 'Onitsha', 'Port Harcourt', 'Kogi', 'Kwara', 'Adamawa', 'Taraba', 'Southern Kaduna']],
  ['Kenya', 'africa', ['Kenyan', 'Nairobi', 'Mombasa', 'Kisumu']],
  ['South Africa', 'africa', ['South African', 'Johannesburg', 'Cape Town', 'Pretoria', 'Durban', 'Soweto']],
  ['Ghana', 'africa', ['Ghanaian', 'Accra', 'Kumasi']],
  ['Uganda', 'africa', ['Ugandan', 'Kampala']],
  ['Tanzania', 'africa', ['Tanzanian', 'Dar es Salaam', 'Dodoma', 'Zanzibar']],
  ['Ethiopia', 'africa', ['Ethiopian', 'Addis Ababa', 'Tigray', 'Amhara']],
  ['Eritrea', 'africa', ['Eritrean', 'Asmara']],
  ['Egypt', 'africa', ['Egyptian', 'Cairo', 'Alexandria', 'Minya', 'Coptic Orthodox Church']],
  ['Libya', 'africa', ['Libyan', 'Tripoli', 'Benghazi']],
  ['Tunisia', 'africa', ['Tunisian', 'Tunis']],
  ['Algeria', 'africa', ['Algerian', 'Algiers']],
  ['Morocco', 'africa', ['Moroccan', 'Rabat', 'Casablanca']],
  ['Sudan', 'africa', ['Sudanese', 'Khartoum', 'Darfur', 'Nuba Mountains']],
  ['South Sudan', 'africa', ['South Sudanese', 'Juba']],
  ['Somalia', 'africa', ['Somali', 'Mogadishu', 'Somaliland']],
  ['Djibouti', 'africa', []],
  ['Democratic Republic of the Congo', 'africa', ['Democratic Republic of Congo', 'DR Congo', 'DRC', 'D.R. Congo', 'Congolese', 'Kinshasa', 'Goma', 'North Kivu', 'South Kivu', 'Ituri', 'Congo', 'Lubumbashi', 'Kivu']],
  ['Republic of the Congo', 'africa', ['Congo-Brazzaville', 'Brazzaville', 'Republic of Congo']],
  ['Cameroon', 'africa', ['Cameroonian', 'Yaoundé', 'Yaounde', 'Douala', 'Bamenda']],
  ['Central African Republic', 'africa', ['Bangui']],
  ['Chad', 'africa', ['Chadian', "N'Djamena", 'Chad']],
  ['Niger', 'africa', ['Niamey', 'Nigerien']],
  ['Mali', 'africa', ['Malian', 'Bamako']],
  ['Burkina Faso', 'africa', ['Burkinabe', 'Burkinabé', 'Ouagadougou']],
  ['Senegal', 'africa', ['Senegalese', 'Dakar']],
  ['Gambia', 'africa', ['Gambian', 'Banjul']],
  ['Guinea-Bissau', 'africa', ['Bissau']],
  ['Equatorial Guinea', 'africa', ['Malabo']],
  ['Guinea', 'africa', ['Conakry', 'Guinean']],
  ['Sierra Leone', 'africa', ['Freetown', 'Sierra Leonean']],
  ['Liberia', 'africa', ['Liberian', 'Monrovia']],
  ["Côte d'Ivoire", 'africa', ['Ivory Coast', "Cote d'Ivoire", 'Ivorian', 'Abidjan']],
  ['Togo', 'africa', ['Togolese', 'Lomé', 'Lome']],
  ['Benin', 'africa', ['Beninese', 'Cotonou']],
  ['Mauritania', 'africa', ['Mauritanian', 'Nouakchott']],
  ['Cape Verde', 'africa', ['Cabo Verde']],
  ['Gabon', 'africa', ['Gabonese', 'Libreville']],
  ['São Tomé and Príncipe', 'africa', ['Sao Tome']],
  ['Angola', 'africa', ['Angolan', 'Luanda']],
  ['Zambia', 'africa', ['Zambian', 'Lusaka']],
  ['Zimbabwe', 'africa', ['Zimbabwean', 'Harare', 'Bulawayo']],
  ['Malawi', 'africa', ['Malawian', 'Lilongwe', 'Blantyre']],
  ['Mozambique', 'africa', ['Mozambican', 'Maputo', 'Cabo Delgado']],
  ['Madagascar', 'africa', ['Malagasy', 'Antananarivo']],
  ['Mauritius', 'africa', ['Mauritian']],
  ['Seychelles', 'africa', []],
  ['Comoros', 'africa', []],
  ['Botswana', 'africa', ['Gaborone']],
  ['Namibia', 'africa', ['Namibian', 'Windhoek']],
  ['Lesotho', 'africa', ['Maseru']],
  ['Eswatini', 'africa', ['Swaziland']],
  ['Rwanda', 'africa', ['Rwandan', 'Kigali']],
  ['Burundi', 'africa', ['Burundian', 'Bujumbura']],

  // ---------- Europe ----------
  ['United Kingdom', 'europe', ['UK', 'U.K.', 'Britain', 'British', 'England', 'Scotland', 'Scottish', 'Wales', 'Welsh', 'Northern Ireland', 'London', 'Church of England', 'Church of Scotland', 'Canterbury', 'Archbishop of York', 'Manchester', 'Liverpool', 'Glasgow', 'Edinburgh', 'Belfast', 'Cardiff']],
  ['Ireland', 'europe', ['Irish', 'Dublin', 'Cork', 'Republic of Ireland']],
  ['France', 'europe', ['French', 'Paris', 'Lyon', 'Marseille', 'Notre-Dame', 'Notre Dame de Paris', 'Lourdes']],
  ['Germany', 'europe', ['German', 'Berlin', 'Munich', 'Cologne', 'Hamburg', 'Frankfurt', 'Synodal Way', 'Bavaria', 'Bavarian']],
  ['Italy', 'europe', ['Italian', 'Rome', 'Milan', 'Naples', 'Venice', 'Florence', 'Turin', 'Assisi', 'Sicily']],
  ['Vatican City', 'europe', ['Vatican', 'Holy See', "St. Peter's Square", "St Peter's Basilica", "St. Peter's Basilica", 'Sistine Chapel', 'Roman Curia']],
  ['Spain', 'europe', ['Spanish', 'Madrid', 'Barcelona', 'Seville', 'Valencia', 'Santiago de Compostela', 'Catalonia', 'Catalan', 'Andalusia', 'Basque Country']],
  ['Portugal', 'europe', ['Portuguese', 'Lisbon', 'Our Lady of Fatima', 'Our Lady of Fátima', 'Porto']],
  ['Netherlands', 'europe', ['Dutch', 'Amsterdam', 'The Hague', 'Rotterdam']],
  ['Belgium', 'europe', ['Belgian', 'Brussels', 'Antwerp']],
  ['Luxembourg', 'europe', []],
  ['Switzerland', 'europe', ['Swiss', 'Geneva', 'Zurich', 'Bern', 'Lausanne']],
  ['Austria', 'europe', ['Austrian', 'Vienna', 'Salzburg']],
  ['Poland', 'europe', ['Polish', 'Warsaw', 'Krakow', 'Kraków', 'Częstochowa']],
  ['Czech Republic', 'europe', ['Czechia', 'Czech', 'Prague']],
  ['Slovakia', 'europe', ['Slovak', 'Bratislava']],
  ['Hungary', 'europe', ['Hungarian', 'Budapest']],
  ['Romania', 'europe', ['Romanian', 'Bucharest']],
  ['Moldova', 'europe', ['Moldovan', 'Chisinau']],
  ['Bulgaria', 'europe', ['Bulgarian']],
  ['Greece', 'europe', ['Greek', 'Athens', 'Thessaloniki', 'Mount Athos']],
  ['Cyprus', 'europe', ['Cypriot', 'Nicosia']],
  ['Malta', 'europe', ['Maltese', 'Valletta']],
  ['Serbia', 'europe', ['Serbian', 'Belgrade']],
  ['Croatia', 'europe', ['Croatian', 'Zagreb']],
  ['Bosnia and Herzegovina', 'europe', ['Bosnia', 'Bosnian', 'Sarajevo', 'Medjugorje', 'Međugorje']],
  ['Slovenia', 'europe', ['Slovenian', 'Ljubljana']],
  ['Montenegro', 'europe', ['Montenegrin', 'Podgorica']],
  ['North Macedonia', 'europe', ['Macedonia', 'Macedonian', 'Skopje']],
  ['Albania', 'europe', ['Albanian', 'Tirana']],
  ['Kosovo', 'europe', ['Pristina']],
  ['Ukraine', 'europe', ['Ukrainian', 'Ukrainians', 'Kyiv', 'Kiev', 'Kharkiv', 'Odesa', 'Lviv', 'Zaporizhzhia', 'Donetsk', 'Mariupol']],
  ['Russia', 'europe', ['Russian', 'Moscow', 'Kremlin', 'St. Petersburg', 'Saint Petersburg', 'Patriarch Kirill', 'Siberia']],
  ['Belarus', 'europe', ['Belarusian', 'Minsk']],
  ['Lithuania', 'europe', ['Lithuanian', 'Vilnius']],
  ['Latvia', 'europe', ['Latvian', 'Riga']],
  ['Estonia', 'europe', ['Estonian', 'Tallinn']],
  ['Finland', 'europe', ['Finnish', 'Helsinki']],
  ['Sweden', 'europe', ['Swedish', 'Stockholm']],
  ['Norway', 'europe', ['Norwegian', 'Oslo']],
  ['Denmark', 'europe', ['Danish', 'Copenhagen']],
  ['Iceland', 'europe', ['Icelandic', 'Reykjavik']],

  // ---------- Asia (incl. Middle East, Caucasus, Central Asia) ----------
  ['India', 'asia', ['Indian', 'New Delhi', 'Delhi', 'Mumbai', 'Kerala', 'Manipur', 'Odisha', 'Orissa', 'Chhattisgarh', 'Uttar Pradesh', 'Madhya Pradesh', 'Tamil Nadu', 'Karnataka', 'Goa', 'Kolkata', 'Chennai', 'Bengaluru', 'Bangalore', 'Jharkhand', 'Assam', 'Nagaland', 'Mizoram', 'Rajasthan', 'Gujarat', 'Hyderabad']],
  ['Pakistan', 'asia', ['Pakistani', 'Islamabad', 'Lahore', 'Karachi', 'Punjab', 'Faisalabad', 'Peshawar', 'Jaranwala']],
  ['Bangladesh', 'asia', ['Bangladeshi', 'Dhaka']],
  ['Sri Lanka', 'asia', ['Sri Lankan', 'Colombo']],
  ['Nepal', 'asia', ['Nepali', 'Nepalese', 'Kathmandu']],
  ['Bhutan', 'asia', ['Bhutanese']],
  ['Maldives', 'asia', []],
  ['Afghanistan', 'asia', ['Afghan', 'Kabul', 'Taliban']],
  ['China', 'asia', ['Chinese', 'Beijing', 'Shanghai', 'Guangzhou', 'Shenzhen', 'Wuhan', 'Xinjiang', 'Tibet', 'Chengdu', 'CCP', 'Early Rain Covenant Church']],
  ['Hong Kong', 'asia', []],
  ['Taiwan', 'asia', ['Taiwanese', 'Taipei']],
  ['Japan', 'asia', ['Japanese', 'Tokyo', 'Osaka', 'Nagasaki', 'Hiroshima']],
  ['North Korea', 'asia', ['North Korean', 'Pyongyang', 'DPRK']],
  ['South Korea', 'asia', ['South Korean', 'Seoul', 'Busan', 'Korea', 'Korean']],
  ['Mongolia', 'asia', ['Mongolian', 'Ulaanbaatar']],
  ['Philippines', 'asia', ['Philippine', 'Filipino', 'Filipinos', 'Manila', 'Mindanao', 'Cebu', 'Davao', 'Luzon']],
  ['Indonesia', 'asia', ['Indonesian', 'Jakarta', 'Papua', 'Bali', 'Java', 'Sumatra', 'Aceh']],
  ['Malaysia', 'asia', ['Malaysian', 'Kuala Lumpur', 'Sabah', 'Sarawak']],
  ['Singapore', 'asia', ['Singaporean']],
  ['Brunei', 'asia', []],
  ['Thailand', 'asia', ['Thai', 'Bangkok']],
  ['Vietnam', 'asia', ['Vietnamese', 'Hanoi', 'Ho Chi Minh City']],
  ['Cambodia', 'asia', ['Cambodian', 'Phnom Penh']],
  ['Laos', 'asia', ['Lao', 'Laotian', 'Vientiane']],
  ['Myanmar', 'asia', ['Burma', 'Burmese', 'Yangon', 'Naypyidaw', 'Chin State', 'Kachin', 'Karenni', 'Karen State']],
  ['Timor-Leste', 'asia', ['East Timor', 'Dili', 'Timorese']],
  ['Holy Land', 'asia', ['Jerusalem', 'Holy Sepulchre', 'Holy Land']],
  ['Israel', 'asia', ['Israeli', 'Tel Aviv', 'Haifa', 'Nazareth', 'Galilee']],
  ['Palestine', 'asia', ['Palestinian', 'Palestinians', 'Gaza', 'West Bank', 'Bethlehem', 'Ramallah', 'Jenin', 'Taybeh']],
  ['Lebanon', 'asia', ['Lebanese', 'Beirut', 'Maronite']],
  ['Syria', 'asia', ['Syrian', 'Damascus', 'Aleppo', 'Homs', 'Idlib']],
  ['Iraq', 'asia', ['Iraqi', 'Baghdad', 'Mosul', 'Erbil', 'Nineveh', 'Nineveh Plains', 'Kurdistan', 'Qaraqosh', 'Chaldean Catholic']],
  ['Iran', 'asia', ['Iranian', 'Tehran', 'Persia', 'Persian']],
  ['Jordan', 'asia', ['Jordanian', 'Amman', 'Jordan']],
  ['Saudi Arabia', 'asia', ['Saudi', 'Riyadh', 'Jeddah']],
  ['United Arab Emirates', 'asia', ['UAE', 'Emirati', 'Dubai', 'Abu Dhabi']],
  ['Qatar', 'asia', ['Qatari', 'Doha']],
  ['Kuwait', 'asia', ['Kuwaiti']],
  ['Bahrain', 'asia', ['Bahraini', 'Manama']],
  ['Oman', 'asia', ['Omani', 'Muscat']],
  ['Yemen', 'asia', ['Yemeni', "Sana'a", 'Sanaa', 'Aden']],
  ['Turkey', 'asia', ['Türkiye', 'Turkish', 'Istanbul', 'Ankara', 'Constantinople', 'Nicaea', 'Iznik', 'Turkey']],
  ['Armenia', 'asia', ['Armenian', 'Yerevan', 'Nagorno-Karabakh', 'Artsakh']],
  ['Azerbaijan', 'asia', ['Azerbaijani', 'Baku']],
  ['Georgia', 'asia', ['Tbilisi', 'Georgian Orthodox']],
  ['Kazakhstan', 'asia', ['Kazakh', 'Astana', 'Almaty']],
  ['Uzbekistan', 'asia', ['Uzbek', 'Tashkent']],
  ['Kyrgyzstan', 'asia', ['Kyrgyz', 'Bishkek']],
  ['Tajikistan', 'asia', ['Tajik', 'Dushanbe']],
  ['Turkmenistan', 'asia', ['Turkmen', 'Ashgabat']],

  // ---------- North America (incl. Central America & Caribbean) ----------
  ['United States', 'north-america', ['U.S.', 'US', 'USA', 'U.S.A.', 'America', 'American', 'Americans', 'Washington, D.C.', 'D.C.', 'White House', 'Capitol Hill', 'Supreme Court of the United States', 'Southern Baptist Convention', 'Southern Baptist', 'Southern Baptists', 'Los Angeles', 'Chicago', 'Houston', 'Dallas', 'Atlanta', 'Nashville', 'Philadelphia', 'Boston', 'San Francisco', 'Seattle', 'Detroit', 'Denver', 'Miami', 'Minneapolis', 'Native American', 'American Indian', ...US_STATES]],
  ['Canada', 'north-america', ['Canadian', 'Canadians', 'Ottawa', 'Toronto', 'Montreal', 'Vancouver', 'Quebec', 'Québec', 'Alberta', 'Ontario', 'British Columbia', 'Manitoba', 'Saskatchewan', 'Calgary', 'Winnipeg', 'Nova Scotia']],
  ['Mexico', 'north-america', ['Mexican', 'Mexico City', 'Guadalajara', 'Chiapas', 'Oaxaca', 'Monterrey', 'Guadalupe']],
  ['Guatemala', 'north-america', ['Guatemalan']],
  ['Honduras', 'north-america', ['Honduran', 'Tegucigalpa']],
  ['El Salvador', 'north-america', ['Salvadoran', 'San Salvador']],
  ['Nicaragua', 'north-america', ['Nicaraguan', 'Managua', 'Ortega regime']],
  ['Costa Rica', 'north-america', ['Costa Rican', 'San José']],
  ['Panama', 'north-america', ['Panamanian']],
  ['Belize', 'north-america', []],
  ['Cuba', 'north-america', ['Cuban', 'Havana']],
  ['Haiti', 'north-america', ['Haitian', 'Port-au-Prince']],
  ['Dominican Republic', 'north-america', ['Santo Domingo']],
  ['Jamaica', 'north-america', ['Jamaican', 'Kingston']],
  ['Puerto Rico', 'north-america', ['Puerto Rican', 'San Juan']],
  ['Trinidad and Tobago', 'north-america', ['Trinidad', 'Port of Spain']],
  ['Bahamas', 'north-america', ['Bahamian', 'Nassau']],
  ['Barbados', 'north-america', ['Barbadian', 'Bajan']],
  ['Grenada', 'north-america', []],
  ['Saint Lucia', 'north-america', ['St. Lucia']],
  ['Antigua and Barbuda', 'north-america', ['Antigua']],
  ['Dominica', 'north-america', []],

  // ---------- South America ----------
  ['Brazil', 'south-america', ['Brazilian', 'Brasília', 'Brasilia', 'São Paulo', 'Sao Paulo', 'Rio de Janeiro', 'Amazon', 'Amazonia', 'Bahia', 'Salvador da Bahia']],
  ['Argentina', 'south-america', ['Argentine', 'Argentinian', 'Buenos Aires', 'Córdoba']],
  ['Chile', 'south-america', ['Chilean', 'Santiago de Chile', 'Santiago']],
  ['Colombia', 'south-america', ['Colombian', 'Bogotá', 'Bogota', 'Medellín', 'Medellin', 'Cali']],
  ['Peru', 'south-america', ['Peruvian', 'Lima', 'Cusco', 'Chiclayo']],
  ['Venezuela', 'south-america', ['Venezuelan', 'Caracas']],
  ['Ecuador', 'south-america', ['Ecuadorian', 'Quito', 'Guayaquil']],
  ['Bolivia', 'south-america', ['Bolivian', 'La Paz', 'Santa Cruz de la Sierra']],
  ['Paraguay', 'south-america', ['Paraguayan', 'Asunción', 'Asuncion']],
  ['Uruguay', 'south-america', ['Uruguayan', 'Montevideo']],
  ['Guyana', 'south-america', ['Guyanese']],
  ['Suriname', 'south-america', ['Surinamese', 'Paramaribo']],

  // ---------- Oceania ----------
  ['Australia', 'oceania', ['Australian', 'Australians', 'Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Canberra', 'Hobart', 'New South Wales', 'Queensland', 'Tasmania', 'Western Australia', 'South Australia']],
  ['New Zealand', 'oceania', ['Aotearoa', 'Auckland', 'Wellington', 'Christchurch', 'Kiwi', 'Māori', 'Maori']],
  ['Papua New Guinea', 'oceania', ['PNG', 'Port Moresby', 'Bougainville']],
  ['Fiji', 'oceania', ['Fijian', 'Suva']],
  ['Samoa', 'oceania', ['Samoan', 'Apia']],
  ['Tonga', 'oceania', ['Tongan', "Nuku'alofa"]],
  ['Vanuatu', 'oceania', ['Port Vila']],
  ['Solomon Islands', 'oceania', ['Honiara']],
  ['Kiribati', 'oceania', []],
  ['Tuvalu', 'oceania', []],
  ['Nauru', 'oceania', []],
  ['Micronesia', 'oceania', []],
  ['Marshall Islands', 'oceania', []],
  ['Palau', 'oceania', []],
];

// Regional phrases used when no specific country is named.
const REGION_ALIASES = [
  ['Sub-Saharan Africa', 'africa'], ['West Africa', 'africa'], ['East Africa', 'africa'], ['North Africa', 'africa'],
  ['Sahel', 'africa'], ['Horn of Africa', 'africa'], ['African', 'africa'], ['Africa', 'africa'],
  ['European', 'europe'], ['Europe', 'europe'], ['Balkans', 'europe'], ['Scandinavia', 'europe'],
  ['Middle East', 'asia'], ['Middle Eastern', 'asia'], ['Central Asia', 'asia'], ['Southeast Asia', 'asia'], ['South Asia', 'asia'], ['Asian', 'asia'], ['Asia', 'asia'],
  ['Latin America', 'south-america'], ['Latin American', 'south-america'], ['South America', 'south-america'], ['South American', 'south-america'], ['Amazonian', 'south-america'],
  ['North America', 'north-america'], ['North American', 'north-america'], ['Central America', 'north-america'], ['Central American', 'north-america'], ['Caribbean', 'north-america'],
  ['Oceania', 'oceania'], ['Pacific Islands', 'oceania'], ['Pacific island', 'oceania'], ['South Pacific', 'oceania'], ['Melanesia', 'oceania'], ['Polynesia', 'oceania'],
];

// Phrases that contain a place name but do not refer to that place.
const MASKS = [
  /\bMichael Jordan\b/g, /\bJordan River\b/g, /\bRiver Jordan\b/g, /\bChad [A-Z][a-z]+/g, /\bJordan [A-Z][a-z]+/g,
  /\bTurkey (dinners?|drives?|giveaways?|trot|day|sandwich)/gi, /\bSydney [A-Z][a-z]+/g,
  /\bGeorgia (Baptist|Tech|State|Bulldogs)/g, /\bIndiana Jones\b/g, /\bAmerican Bible Society\b/g,
  /\bPersian Gulf\b/g, /\bAmazon\.com\b/g, /\bAmazon (Prime|Web)\b/g, /\bLima beans?\b/g,
  /\bNew England\b/g, /\bWashington Post\b/g, /\bNew York Times\b/g, /\bLos Angeles Times\b/g,
  /\bRoman (Catholic|Missal|Rite|Curia|Empire|Canon)\b/g, /\bSaint Paul\b/g, /\bLatin Mass\b/g,
  /\bGerman Shepherd\b/g, /\bFrench (fries|toast)\b/gi, /\bCARE\b/g, /\bCalifornia Baptist University\b/g,
];

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Build matcher list: [{ re, country, region, len }]
const MATCHERS = [];
for (const [name, region, aliases] of COUNTRIES) {
  const all = new Set(name === 'Georgia' ? aliases : [name, ...aliases]);
  for (const alias of all) {
    // Letters-only boundaries that work with accented and dotted aliases.
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(alias)}(?![\\p{L}\\p{N}])`, 'gu');
    MATCHERS.push({ re, country: name, region, len: alias.length });
  }
}
// "Georgia" alone is overwhelmingly the US state in English-language Christian news.
MATCHERS.push({ re: /(?<![\p{L}])Georgia(?![\p{L}])/gu, country: 'United States', region: 'north-america', len: 7 });

for (const [alias, region] of REGION_ALIASES) {
  MATCHERS.push({ re: new RegExp(`(?<![\\p{L}])${escapeRe(alias)}(?![\\p{L}])`, 'gu'), region, country: null, len: alias.length });
}
MATCHERS.sort((a, b) => b.len - a.len);

const COUNTRY_INDEX = new Map(COUNTRIES.map(([n, r]) => [n, r]));

export function regionOfCountry(country) {
  return COUNTRY_INDEX.get(country) || null;
}

function scan(text, weight, scores, regionScores) {
  if (!text) return;
  let t = ' ' + text + ' ';
  for (const m of MASKS) t = t.replace(m, (s) => ' '.repeat(s.length));
  for (const { re, country, region } of MATCHERS) {
    re.lastIndex = 0;
    t = t.replace(re, (s) => {
      if (country) scores.set(country, (scores.get(country) || 0) + weight);
      else regionScores.set(region, (regionScores.get(region) || 0) + weight);
      return ' '.repeat(s.length);
    });
  }
}

/**
 * Detect the country and region a story is about.
 * @returns {{country: string, region: string, countries: string[]}}
 *   country is 'International' (region 'global') when nothing can be determined.
 */
const SAVIOUR = [
  /\b(?:el|o|del|do|nuestro|nosso|un|um|al|ao|nuestra|divino|divin)\s+Salvador\b/gu,
  /(?<!\b(?:en|de|desde|para|em|a|in|of) )\b(?:El|O) Salvador(?=\s+\p{Ll})/gu,
];
export function detectPlace({ title = '', summary = '', hintCountry, hintRegion, homeCountry, focusCountry, lang = 'en' } = {}) {
  if (lang === 'es' || lang === 'pt') for (const re of SAVIOUR) { title = title.replace(re, ' '); summary = summary.replace(re, ' '); }
  const scores = new Map();
  const regionScores = new Map();
  scan(title, 3, scores, regionScores);
  scan(summary, 1, scores, regionScores);
  const bump = (c, n) => { if (regionOfCountry(c)) scores.set(c, (scores.get(c) || 0) + n); };
  // A papal headline with no other place named is Vatican news.
  if (/\b(Pope|Pontiff|Holy Father|Papa|Pape|Papst|Santo Padre|Saint-Père|Heilige Vater)\b/.test(title)) bump('Vatican City', 1.5);
  // Single-country monitors (e.g. a desk covering Iran) report on that country unless the headline says otherwise.
  if (focusCountry && scores.size) bump(focusCountry, 2);

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length) {
    const [country] = ranked[0];
    const countries = ranked.filter(([, s]) => s >= Math.max(2, ranked[0][1] / 2)).map(([c]) => c).slice(0, 4);
    if (!countries.includes(country)) countries.unshift(country);
    return { country, region: regionOfCountry(country), countries };
  }
  const rRanked = [...regionScores.entries()].sort((a, b) => b[1] - a[1]);
  if (rRanked.length) return { country: REGIONS[rRanked[0][0]], region: rRanked[0][0], countries: [] };
  for (const c of [hintCountry, homeCountry]) {
    if (c && regionOfCountry(c)) return { country: c, region: regionOfCountry(c), countries: [c] };
  }
  if (hintRegion && REGIONS[hintRegion]) return { country: REGIONS[hintRegion], region: hintRegion, countries: [] };
  return { country: 'International', region: 'global', countries: [] };
}

// ISO 3166 codes, used to show country names in the reader's language (Intl.DisplayNames).
export const COUNTRY_ISO = {
  Nigeria: 'NG', Kenya: 'KE', 'South Africa': 'ZA', Ghana: 'GH', Uganda: 'UG', Tanzania: 'TZ', Ethiopia: 'ET', Eritrea: 'ER', Egypt: 'EG', Libya: 'LY',
  Tunisia: 'TN', Algeria: 'DZ', Morocco: 'MA', Sudan: 'SD', 'South Sudan': 'SS', Somalia: 'SO', Djibouti: 'DJ', 'Democratic Republic of the Congo': 'CD',
  'Republic of the Congo': 'CG', Cameroon: 'CM', 'Central African Republic': 'CF', Chad: 'TD', Niger: 'NE', Mali: 'ML', 'Burkina Faso': 'BF', Senegal: 'SN',
  Gambia: 'GM', 'Guinea-Bissau': 'GW', 'Equatorial Guinea': 'GQ', Guinea: 'GN', 'Sierra Leone': 'SL', Liberia: 'LR', "Côte d'Ivoire": 'CI', Togo: 'TG', Benin: 'BJ',
  Mauritania: 'MR', 'Cape Verde': 'CV', Gabon: 'GA', 'São Tomé and Príncipe': 'ST', Angola: 'AO', Zambia: 'ZM', Zimbabwe: 'ZW', Malawi: 'MW', Mozambique: 'MZ',
  Madagascar: 'MG', Mauritius: 'MU', Seychelles: 'SC', Comoros: 'KM', Botswana: 'BW', Namibia: 'NA', Lesotho: 'LS', Eswatini: 'SZ', Rwanda: 'RW', Burundi: 'BI',
  'United Kingdom': 'GB', Ireland: 'IE', France: 'FR', Germany: 'DE', Italy: 'IT', 'Vatican City': 'VA', Spain: 'ES', Portugal: 'PT', Netherlands: 'NL', Belgium: 'BE',
  Luxembourg: 'LU', Switzerland: 'CH', Austria: 'AT', Poland: 'PL', 'Czech Republic': 'CZ', Slovakia: 'SK', Hungary: 'HU', Romania: 'RO', Moldova: 'MD', Bulgaria: 'BG',
  Greece: 'GR', Cyprus: 'CY', Malta: 'MT', Serbia: 'RS', Croatia: 'HR', 'Bosnia and Herzegovina': 'BA', Slovenia: 'SI', Montenegro: 'ME', 'North Macedonia': 'MK',
  Albania: 'AL', Kosovo: 'XK', Ukraine: 'UA', Russia: 'RU', Belarus: 'BY', Lithuania: 'LT', Latvia: 'LV', Estonia: 'EE', Finland: 'FI', Sweden: 'SE', Norway: 'NO',
  Denmark: 'DK', Iceland: 'IS', India: 'IN', Pakistan: 'PK', Bangladesh: 'BD', 'Sri Lanka': 'LK', Nepal: 'NP', Bhutan: 'BT', Maldives: 'MV', Afghanistan: 'AF',
  China: 'CN', 'Hong Kong': 'HK', Taiwan: 'TW', Japan: 'JP', 'North Korea': 'KP', 'South Korea': 'KR', Mongolia: 'MN', Philippines: 'PH', Indonesia: 'ID',
  Malaysia: 'MY', Singapore: 'SG', Brunei: 'BN', Thailand: 'TH', Vietnam: 'VN', Cambodia: 'KH', Laos: 'LA', Myanmar: 'MM', 'Timor-Leste': 'TL', Israel: 'IL',
  Palestine: 'PS', Lebanon: 'LB', Syria: 'SY', Iraq: 'IQ', Iran: 'IR', Jordan: 'JO', 'Saudi Arabia': 'SA', 'United Arab Emirates': 'AE', Qatar: 'QA', Kuwait: 'KW',
  Bahrain: 'BH', Oman: 'OM', Yemen: 'YE', Turkey: 'TR', Armenia: 'AM', Azerbaijan: 'AZ', Georgia: 'GE', Kazakhstan: 'KZ', Uzbekistan: 'UZ', Kyrgyzstan: 'KG',
  Tajikistan: 'TJ', Turkmenistan: 'TM', 'United States': 'US', Canada: 'CA', Mexico: 'MX', Guatemala: 'GT', Honduras: 'HN', 'El Salvador': 'SV', Nicaragua: 'NI',
  'Costa Rica': 'CR', Panama: 'PA', Belize: 'BZ', Cuba: 'CU', Haiti: 'HT', 'Dominican Republic': 'DO', Jamaica: 'JM', 'Puerto Rico': 'PR', 'Trinidad and Tobago': 'TT',
  Bahamas: 'BS', Barbados: 'BB', Grenada: 'GD', 'Saint Lucia': 'LC', 'Antigua and Barbuda': 'AG', Dominica: 'DM', Brazil: 'BR', Argentina: 'AR', Chile: 'CL',
  Colombia: 'CO', Peru: 'PE', Venezuela: 'VE', Ecuador: 'EC', Bolivia: 'BO', Paraguay: 'PY', Uruguay: 'UY', Guyana: 'GY', Suriname: 'SR', Australia: 'AU',
  'New Zealand': 'NZ', 'Papua New Guinea': 'PG', Fiji: 'FJ', Samoa: 'WS', Tonga: 'TO', Vanuatu: 'VU', 'Solomon Islands': 'SB', Kiribati: 'KI', Tuvalu: 'TV',
  Nauru: 'NR', Micronesia: 'FM', 'Marshall Islands': 'MH', Palau: 'PW',
};

// ---------------------------------------------------------------- other languages
// Country names in French, German, Spanish and Portuguese (from the standard Intl.DisplayNames
// tables), plus common regional phrases, so stories from non-English outlets are placed too.
const EXTRA_ALIASES = {
  'Vatican City': ['Vaticano', 'Santa Sede', 'Saint-Siège', 'Vatikan', 'Heiliger Stuhl', 'Cidade do Vaticano', 'Ciudad del Vaticano'],
  'United States': ['EE.UU.', 'EEUU', 'EUA', 'USA', 'États-Unis', 'Etats-Unis', 'Estados Unidos', 'Vereinigte Staaten', 'estadounidense', 'norte-americano', 'américain', 'amerikanisch'],
  'United Kingdom': ['Reino Unido', 'Royaume-Uni', 'Großbritannien', 'Inglaterra', 'Angleterre', 'England'],
  'Holy Land': ['Tierra Santa', 'Terra Santa', 'Terre sainte', 'Heiliges Land', 'Jerusalén', 'Jérusalem'],
  'Brazil': ['brasileiro', 'brasileira', 'brasileiros', 'Brasília', 'São Paulo', 'Rio de Janeiro', 'Minas Gerais', 'Bahia', 'Pernambuco', 'Paraná', 'Amazônia', 'Belo Horizonte', 'Fortaleza', 'Recife', 'Manaus', 'Porto Alegre', 'Curitiba', 'Aparecida'],
  'Portugal': ['português', 'portuguesa', 'portugueses', 'Lisboa', 'Fátima', 'Braga', 'Coimbra', 'Madeira', 'Açores'],
  'Spain': ['español', 'española', 'españoles', 'Madrid', 'Barcelona', 'Sevilla', 'Valencia', 'Toledo', 'Cataluña', 'Andalucía'],
  'Mexico': ['mexicano', 'mexicana', 'Ciudad de México', 'Guadalajara'],
  'Argentina': ['argentino', 'argentina', 'Buenos Aires'],
  'Colombia': ['colombiano', 'colombiana', 'Bogotá'],
  'Peru': ['peruano', 'peruana', 'Lima'],
  'Venezuela': ['venezolano', 'venezolana', 'Caracas'],
  'Nicaragua': ['nicaragüense', 'Managua'],
  'France': ['français', 'française', 'Paris', 'Lyon', 'Marseille', 'Lourdes', 'Bretagne', 'Normandie', 'Notre-Dame'],
  'Germany': ['deutsch', 'deutsche', 'deutschen', 'Deutschland', 'Köln', 'München', 'Berlin', 'Hamburg', 'Bayern', 'Freiburg', 'Limburg', 'Mainz', 'Trier', 'Aachen', 'Paderborn', 'Fulda', 'Würzburg', 'Regensburg'],
  'Austria': ['österreichisch', 'Österreich', 'Wien', 'Salzburg'],
  'Switzerland': ['Schweiz', 'Suisse', 'suisse', 'Genf', 'Genève', 'Zürich'],
  'Italy': ['italiano', 'italiana', 'italien', 'italienne', 'italienisch', 'Roma', 'Rome', 'Rom', 'Milán', 'Milão', 'Asís', 'Assis', 'Assise'],
  'Ukraine': ['ucraniano', 'ucraniana', 'ukrainien', 'ukrainienne', 'ukrainisch', 'Kiev', 'Kyiv', 'Kiew'],
  'Russia': ['ruso', 'russo', 'russe', 'russisch', 'Moscú', 'Moscou', 'Moskau'],
  'Democratic Republic of the Congo': ['DR Kongo', 'Kongo', 'RD Congo', 'RDC', 'R.D. Congo', 'República Democrática del Congo', 'République démocratique du Congo', 'Demokratische Republik Kongo'],
  'Nigeria': ['nigeriano', 'nigeriana', 'nigérian', 'nigérianne', 'nigerianisch', 'Nigéria'],
  'India': ['Índia', 'Inde', 'Indien', 'indio', 'indiano', 'indien'],
  'China': ['Chine', 'chino', 'chinês', 'chinois', 'chinesisch'],
  'Cuba': ['cubano', 'cubana', 'cubanos', 'cubain', 'kubanisch', 'Kuba', 'La Habana', 'Havane'],
};
const LANG_REGIONS = [
  ['América Latina', 'south-america'], ['Latinoamérica', 'south-america'], ['Amérique latine', 'south-america'], ['Lateinamerika', 'south-america'],
  ['Sudamérica', 'south-america'], ['América do Sul', 'south-america'], ['Südamerika', 'south-america'], ['Amérique du Sud', 'south-america'],
  ['Centroamérica', 'north-america'], ['América Central', 'north-america'], ['Caribe', 'north-america'], ['Caraïbes', 'north-america'], ['Karibik', 'north-america'],
  ['África', 'africa'], ['Afrique', 'africa'], ['Afrika', 'africa'], ['africano', 'africa'], ['africain', 'africa'], ['afrikanisch', 'africa'],
  ['Europa', 'europe'], ['europeo', 'europe'], ['europeu', 'europe'], ['européen', 'europe'], ['europäisch', 'europe'],
  ['Oriente Medio', 'asia'], ['Oriente Médio', 'asia'], ['Médio Oriente', 'asia'], ['Moyen-Orient', 'asia'], ['Nahen Osten', 'asia'], ['Naher Osten', 'asia'],
  ['Ásia', 'asia'], ['Asie', 'asia'], ['Asien', 'asia'], ['Oceanía', 'oceania'], ['Oceânia', 'oceania'], ['Océanie', 'oceania'], ['Ozeanien', 'oceania'],
];
{
  const names = (lang) => { try { return new Intl.DisplayNames([lang], { type: 'region' }); } catch { return null; } };
  const tables = ['fr', 'de', 'es', 'pt'].map(names).filter(Boolean);
  const english = new Set(MATCHERS.map((m) => m.re.source));
  const add = (alias, country, region) => {
    if (!alias || alias.length < 3) return;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(alias)}(?![\\p{L}\\p{N}])`, 'gu');
    if (english.has(re.source)) return;
    english.add(re.source);
    MATCHERS.push({ re, country, region, len: alias.length });
  };
  for (const [name, region] of COUNTRIES) {
    const iso = COUNTRY_ISO[name];
    if (iso) for (const t of tables) { const n = t.of(iso); if (n && n !== iso && n !== 'Georgia') add(n, name, region); }
    for (const a of EXTRA_ALIASES[name] || []) add(a, name, region);
  }
  for (const [alias, region] of LANG_REGIONS) add(alias, null, region);
  MATCHERS.sort((a, b) => b.len - a.len);
}
