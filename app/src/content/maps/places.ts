/**
 * Places for Maps practice: what UPSC asks to locate (Prelims "which lies northernmost", "consider the
 * following pairs", and the Mains habit of drawing a quick map). Coordinates are approximate centres in
 * decimal degrees; r is how close a tap must land (km) to count, sized to the feature.
 * Rivers come from Natural Earth (india.json) and are practised by name.
 */
export type MapSet = 'passes' | 'peaks' | 'parks' | 'wetlands' | 'ports' | 'coast' | 'straits' | 'news';
export interface Place {
  id: string;
  name: string;
  set: MapSet;
  lat: number;
  lon: number;
  r: number;
  /** One line: why it is asked. */
  f: string;
  state?: string;
}

export const SETS: Record<MapSet | 'rivers', { t: string; map: 'india' | 'world'; topics: string[] }> = {
  rivers: { t: 'Rivers', map: 'india', topics: ['GS1.GEO.09'] },
  passes: { t: 'Passes', map: 'india', topics: ['GS1.GEO.08', 'GS3.SEC.06'] },
  peaks: { t: 'Peaks and hills', map: 'india', topics: ['GS1.GEO.08'] },
  parks: { t: 'Parks and tiger reserves', map: 'india', topics: ['PRE.ENV.01'] },
  wetlands: { t: 'Lakes and Ramsar sites', map: 'india', topics: ['PRE.ENV.02', 'GS1.GEO.09'] },
  ports: { t: 'Ports', map: 'india', topics: ['GS3.ECO.11'] },
  coast: { t: 'Coasts and islands', map: 'india', topics: ['GS1.GEO.08'] },
  straits: { t: 'Straits and canals', map: 'world', topics: ['GS1.GEO.16'] },
  news: { t: 'World places in the news', map: 'world', topics: ['PRE.CUR.03', 'GS2.IR.02'] },
};

const P = (set: MapSet, r: number) => (id: string, name: string, lat: number, lon: number, f: string, state?: string): Place => ({ id, name, set, lat, lon, r, f, state });
const pass = P('passes', 45);
const peak = P('peaks', 45);
const park = P('parks', 50);
const wet = P('wetlands', 40);
const port = P('ports', 40);
const coast = P('coast', 60);
const strait = P('straits', 500);
const news = P('news', 600);

export const PLACES: Place[] = [
  pass('zojila', 'Zoji La', 34.28, 75.47, 'Links Srinagar with Leh; the Zojila tunnel is being built under it.', 'Ladakh'),
  pass('khardungla', 'Khardung La', 34.28, 77.6, 'Road from Leh to the Nubra and Shyok valleys, towards Siachen.', 'Ladakh'),
  pass('karakoram', 'Karakoram Pass', 35.51, 77.82, 'Old caravan route from Ladakh to Yarkand; near Daulat Beg Oldi.', 'Ladakh'),
  pass('banihal', 'Banihal Pass', 33.43, 75.2, 'Pir Panjal crossing between Jammu and the Kashmir valley (Jawahar and Banihal–Qazigund tunnels).', 'Jammu and Kashmir'),
  pass('rohtang', 'Rohtang Pass', 32.37, 77.25, 'Kullu–Lahaul road over the Pir Panjal; bypassed by the Atal Tunnel.', 'Himachal Pradesh'),
  pass('baralacha', 'Baralacha La', 32.76, 77.42, 'On the Manali–Leh road; source area of the Chandra and Bhaga.', 'Himachal Pradesh'),
  pass('shipkila', 'Shipki La', 31.82, 78.75, 'Sutlej enters India here; a border trade point with Tibet.', 'Himachal Pradesh'),
  pass('mana', 'Mana Pass', 31.07, 79.42, 'Above Badrinath, one of the highest motorable roads to the Tibet border.', 'Uttarakhand'),
  pass('niti', 'Niti Pass', 30.97, 79.88, 'Old trade route from Garhwal to Tibet.', 'Uttarakhand'),
  pass('lipulekh', 'Lipulekh Pass', 30.23, 81.03, 'India–Nepal–China tri-junction; Kailash Mansarovar Yatra route.', 'Uttarakhand'),
  pass('nathula', 'Nathu La', 27.39, 88.83, 'Sikkim–Tibet border trade point, reopened for trade in 2006.', 'Sikkim'),
  pass('jelepla', 'Jelep La', 27.37, 88.87, 'Old Kalimpong–Lhasa trade route, close to Nathu La.', 'Sikkim'),
  pass('sela', 'Se La', 27.5, 92.1, 'On the road to Tawang; the Sela tunnel now runs below it.', 'Arunachal Pradesh'),
  pass('bomdila', 'Bomdi La', 27.26, 92.42, 'On the Tezpur–Tawang road in western Arunachal.', 'Arunachal Pradesh'),
  pass('diphu', 'Diphu Pass', 28.17, 97.33, 'Near the India–China–Myanmar tri-junction at the eastern end of the McMahon Line.', 'Arunachal Pradesh'),
  pass('palghat', 'Palakkad Gap', 10.78, 76.65, 'Low gap in the Western Ghats between the Nilgiris and the Anamalai hills: Kerala–Tamil Nadu road and rail.', 'Kerala'),
  pass('thalghat', 'Thal Ghat', 19.7, 73.47, 'Mumbai–Nashik route across the Sahyadri.', 'Maharashtra'),
  pass('bhorghat', 'Bhor Ghat', 18.78, 73.38, 'Mumbai–Pune route across the Sahyadri.', 'Maharashtra'),

  peak('k2', 'K2 (Godwin-Austen)', 35.88, 76.51, 'Highest peak in India’s territory, in the Karakoram (in Gilgit-Baltistan, under Pakistan’s occupation).', 'Ladakh'),
  peak('kangchenjunga', 'Kangchenjunga', 27.7, 88.15, 'Highest peak in India under its control, on the Sikkim–Nepal border.', 'Sikkim'),
  peak('nandadevi', 'Nanda Devi', 30.38, 79.97, 'Highest peak wholly within India; a biosphere reserve and World Heritage site.', 'Uttarakhand'),
  peak('nangaparbat', 'Nanga Parbat', 35.24, 74.59, 'Western anchor of the Himalaya, where the Indus bends south.', 'Ladakh'),
  peak('anamudi', 'Anamudi', 10.17, 77.06, 'Highest peak in peninsular India, in the Anamalai hills.', 'Kerala'),
  peak('doddabetta', 'Doddabetta', 11.4, 76.73, 'Highest point of the Nilgiris.', 'Tamil Nadu'),
  peak('gurushikhar', 'Guru Shikhar', 24.65, 72.78, 'Highest point of the Aravallis, at Mount Abu.', 'Rajasthan'),
  peak('mahendragiri', 'Mahendragiri', 18.97, 84.37, 'Highest peak of the Eastern Ghats in Odisha.', 'Odisha'),
  peak('dhupgarh', 'Dhupgarh', 22.45, 78.37, 'Highest point of the Satpuras, at Pachmarhi.', 'Madhya Pradesh'),
  peak('saramati', 'Saramati', 25.74, 95.03, 'Highest peak of the Naga hills, on the Myanmar border.', 'Nagaland'),

  park('kaziranga', 'Kaziranga', 26.58, 93.17, 'One-horned rhino; World Heritage site on the Brahmaputra floodplain.', 'Assam'),
  park('manas', 'Manas', 26.72, 91.0, 'Tiger and elephant reserve on the Bhutan border; World Heritage site.', 'Assam'),
  park('namdapha', 'Namdapha', 27.5, 96.4, 'Only park with four big cats: tiger, leopard, clouded and snow leopard.', 'Arunachal Pradesh'),
  park('keibul', 'Keibul Lamjao', 24.5, 93.8, 'The only floating national park, on phumdis in Loktak lake; sangai deer.', 'Manipur'),
  park('corbett', 'Jim Corbett', 29.53, 78.77, 'India’s first national park (1936, as Hailey NP); Project Tiger began here in 1973.', 'Uttarakhand'),
  park('dudhwa', 'Dudhwa', 28.5, 80.65, 'Terai grasslands; swamp deer and rhino reintroduction.', 'Uttar Pradesh'),
  park('valmiki', 'Valmiki', 27.35, 84.1, 'Bihar’s only tiger reserve, on the Nepal border.', 'Bihar'),
  park('ranthambore', 'Ranthambore', 26.02, 76.5, 'Dry deciduous tiger habitat between the Aravallis and Vindhyas.', 'Rajasthan'),
  park('sariska', 'Sariska', 27.33, 76.43, 'Lost all its tigers by 2005; first relocation of tigers in India (2008).', 'Rajasthan'),
  park('keoladeo', 'Keoladeo (Bharatpur)', 27.17, 77.52, 'Bird sanctuary and Ramsar site; World Heritage site.', 'Rajasthan'),
  park('kuno', 'Kuno', 25.6, 77.35, 'Cheetahs from Namibia and South Africa released here from 2022.', 'Madhya Pradesh'),
  park('gir', 'Gir', 21.12, 70.82, 'Last home of the Asiatic lion.', 'Gujarat'),
  park('velavadar', 'Velavadar', 22.05, 72.03, 'Blackbuck grasslands near the Gulf of Khambhat.', 'Gujarat'),
  park('kanha', 'Kanha', 22.33, 80.61, 'Hard-ground barasingha brought back from near extinction; sal forests.', 'Madhya Pradesh'),
  park('bandhavgarh', 'Bandhavgarh', 23.7, 81.03, 'One of the highest densities of tigers.', 'Madhya Pradesh'),
  park('pench', 'Pench', 21.75, 79.3, 'Teak forests on the MP–Maharashtra border; the Jungle Book country.', 'Madhya Pradesh'),
  park('tadoba', 'Tadoba-Andhari', 20.25, 79.38, 'Maharashtra’s oldest and largest tiger reserve.', 'Maharashtra'),
  park('simlipal', 'Simlipal', 21.8, 86.3, 'Melanistic (black) tigers; a biosphere reserve.', 'Odisha'),
  park('bhitarkanika', 'Bhitarkanika', 20.7, 87.0, 'Mangroves and saltwater crocodiles; near Gahirmatha turtle beach.', 'Odisha'),
  park('sundarbans', 'Sundarbans', 21.95, 88.9, 'Largest mangrove forest; tigers that swim; World Heritage site.', 'West Bengal'),
  park('nsts', 'Nagarjunasagar-Srisailam', 16.2, 78.9, 'Largest tiger reserve in India, on the Krishna.', 'Andhra Pradesh'),
  park('bandipur', 'Bandipur', 11.67, 76.63, 'Part of the Nilgiri Biosphere Reserve with Mudumalai and Nagarhole.', 'Karnataka'),
  park('nagarhole', 'Nagarhole', 12.05, 76.15, 'Rajiv Gandhi NP; Kabini backwaters, elephants and tigers.', 'Karnataka'),
  park('silentvalley', 'Silent Valley', 11.08, 76.45, 'Tropical evergreen forest saved from a dam in the 1980s; lion-tailed macaque.', 'Kerala'),
  park('periyar', 'Periyar', 9.47, 77.17, 'Tiger reserve around the Periyar lake (Mullaperiyar dam).', 'Kerala'),
  park('dachigam', 'Dachigam', 34.13, 75.03, 'Last home of the hangul (Kashmir stag).', 'Jammu and Kashmir'),
  park('hemis', 'Hemis', 33.9, 77.4, 'Largest national park; snow leopard country.', 'Ladakh'),
  park('ghnp', 'Great Himalayan', 31.75, 77.55, 'Western Himalayan temperate forests; World Heritage site.', 'Himachal Pradesh'),
  park('desert', 'Desert National Park', 26.45, 70.6, 'Great Indian bustard, critically endangered.', 'Rajasthan'),

  wet('chilika', 'Chilika', 19.72, 85.32, 'Largest brackish-water lagoon in India; India’s first Ramsar site (1981), with Keoladeo; Irrawaddy dolphins.', 'Odisha'),
  wet('loktak', 'Loktak', 24.55, 93.8, 'Largest freshwater lake in the north-east, with floating phumdis.', 'Manipur'),
  wet('wular', 'Wular', 34.35, 74.6, 'One of Asia’s largest freshwater lakes, on the Jhelum; Tulbul project.', 'Jammu and Kashmir'),
  wet('dal', 'Dal Lake', 34.12, 74.87, 'Srinagar’s urban lake; houseboats and shrinking area.', 'Jammu and Kashmir'),
  wet('pangong', 'Pangong Tso', 33.75, 78.65, 'Endorheic lake split between Ladakh and Tibet; the 2020 standoff.', 'Ladakh'),
  wet('tsomoriri', 'Tso Moriri', 32.9, 78.3, 'High-altitude Ramsar site in Changthang.', 'Ladakh'),
  wet('sambhar', 'Sambhar', 26.95, 75.08, 'Largest inland saline lake; salt production and flamingos.', 'Rajasthan'),
  wet('harike', 'Harike', 31.15, 75.0, 'Wetland at the Beas–Sutlej confluence.', 'Punjab'),
  wet('bhoj', 'Bhoj Wetland', 23.25, 77.35, 'Bhopal’s Upper and Lower lakes.', 'Madhya Pradesh'),
  wet('rudrasagar', 'Rudrasagar', 23.5, 91.31, 'Tripura’s Ramsar lake, with the Neermahal palace.', 'Tripura'),
  wet('deepor', 'Deepor Beel', 26.12, 91.65, 'Guwahati’s Ramsar wetland, an old Brahmaputra channel.', 'Assam'),
  wet('kolleru', 'Kolleru', 16.63, 81.2, 'Freshwater lake between the Godavari and Krishna deltas.', 'Andhra Pradesh'),
  wet('pulicat', 'Pulicat', 13.55, 80.18, 'Second largest brackish lagoon; Sriharikota lies on its barrier island.', 'Andhra Pradesh'),
  wet('vembanad', 'Vembanad', 9.6, 76.38, 'Longest lake in India; Kuttanad farming below sea level.', 'Kerala'),
  wet('ashtamudi', 'Ashtamudi', 8.95, 76.58, 'Palm-shaped estuary at Kollam; Ramsar site.', 'Kerala'),

  port('kandla', 'Deendayal (Kandla)', 23.0, 70.22, 'Tidal port on the Gulf of Kachchh; Asia’s first export processing zone (1965).', 'Gujarat'),
  port('mundra', 'Mundra', 22.75, 69.7, 'Largest private port in India.', 'Gujarat'),
  port('jnpt', 'Jawaharlal Nehru Port (Nhava Sheva)', 18.95, 72.95, 'Largest container port of India.', 'Maharashtra'),
  port('vadhavan', 'Vadhavan', 19.93, 72.7, 'New deep-draft port under construction north of Mumbai.', 'Maharashtra'),
  port('mormugao', 'Mormugao', 15.41, 73.8, 'Iron ore export port of Goa.', 'Goa'),
  port('nmpt', 'New Mangalore', 12.92, 74.8, 'Karnataka’s major port; crude and coffee.', 'Karnataka'),
  port('kochi', 'Kochi', 9.97, 76.26, 'Natural harbour; International Container Transhipment Terminal at Vallarpadam.', 'Kerala'),
  port('vizhinjam', 'Vizhinjam', 8.38, 76.99, 'India’s first deep-water transhipment port, close to the East–West shipping route.', 'Kerala'),
  port('tuticorin', 'V.O. Chidambaranar (Tuticorin)', 8.76, 78.18, 'Port on the Gulf of Mannar.', 'Tamil Nadu'),
  port('chennai', 'Chennai', 13.1, 80.3, 'Artificial harbour; one of the oldest major ports.', 'Tamil Nadu'),
  port('ennore', 'Kamarajar (Ennore)', 13.25, 80.33, 'First corporatised major port.', 'Tamil Nadu'),
  port('vizag', 'Visakhapatnam', 17.69, 83.29, 'Deepest landlocked harbour; Eastern Naval Command.', 'Andhra Pradesh'),
  port('paradip', 'Paradip', 20.27, 86.67, 'Odisha’s major port, near the Mahanadi mouth; coal and ore.', 'Odisha'),
  port('haldia', 'Haldia', 22.03, 88.06, 'Dock complex of Syama Prasad Mookerjee Port down the Hooghly.', 'West Bengal'),
  port('portblair', 'Port Blair (Sri Vijaya Puram)', 11.67, 92.73, 'Capital of the Andaman and Nicobar Islands.', 'Andaman and Nicobar'),

  coast('rann', 'Rann of Kachchh', 23.9, 70.0, 'Salt marsh on the Pakistan border; wild ass sanctuary; Sir Creek dispute to its west.', 'Gujarat'),
  coast('khambhat', 'Gulf of Khambhat', 21.8, 72.4, 'High tidal range: tidal energy potential; Alang ship-breaking yard nearby.', 'Gujarat'),
  coast('gulfmannar', 'Gulf of Mannar', 8.8, 79.0, 'Marine biosphere reserve between India and Sri Lanka; coral islands.', 'Tamil Nadu'),
  coast('palk', 'Palk Strait', 10.0, 79.75, 'Narrow strait between Tamil Nadu and Sri Lanka; fishermen disputes, Katchatheevu.', 'Tamil Nadu'),
  coast('ramsetu', 'Adam’s Bridge (Ram Setu)', 9.12, 79.52, 'Chain of shoals from Rameswaram to Mannar island.', 'Tamil Nadu'),
  coast('tendeg', 'Ten Degree Channel', 10.0, 92.6, 'Separates the Andaman Islands from the Nicobar Islands.', 'Andaman and Nicobar'),
  coast('ninedeg', 'Nine Degree Channel', 9.0, 73.0, 'Separates Minicoy from the main Lakshadweep islands.', 'Lakshadweep'),
  coast('eightdeg', 'Eight Degree Channel', 8.0, 73.0, 'Separates Minicoy (India) from the Maldives.', 'Lakshadweep'),
  coast('barren', 'Barren Island', 12.28, 93.86, 'India’s only active volcano.', 'Andaman and Nicobar'),
  coast('narcondam', 'Narcondam', 13.43, 94.27, 'Dormant volcano; Narcondam hornbill found nowhere else.', 'Andaman and Nicobar'),
  coast('indirapoint', 'Indira Point', 6.75, 93.84, 'Southernmost point of India, on Great Nicobar.', 'Andaman and Nicobar'),
  coast('kavaratti', 'Kavaratti', 10.57, 72.64, 'Capital of Lakshadweep; coral atolls.', 'Lakshadweep'),
  coast('majuli', 'Majuli', 26.95, 94.17, 'One of the largest river islands, in the Brahmaputra; Vaishnavite satras.', 'Assam'),
  coast('sriharikota', 'Sriharikota', 13.72, 80.23, 'ISRO’s launch centre on a barrier island.', 'Andhra Pradesh'),

  strait('hormuz', 'Strait of Hormuz', 26.57, 56.25, 'Persian Gulf to the Gulf of Oman; about a fifth of the world’s oil passes.'),
  strait('babelmandeb', 'Bab-el-Mandeb', 12.6, 43.3, 'Red Sea to the Gulf of Aden; Houthi attacks on shipping.'),
  strait('malacca', 'Strait of Malacca', 2.5, 101.2, 'Indian Ocean to the South China Sea; the “Malacca dilemma” for China.'),
  strait('sunda', 'Sunda Strait', -6.0, 105.8, 'Between Java and Sumatra; Krakatoa lies in it.'),
  strait('lombok', 'Lombok Strait', -8.5, 115.7, 'Deep strait between Bali and Lombok; the Wallace Line.'),
  strait('taiwan', 'Taiwan Strait', 24.0, 119.5, 'Between Taiwan and mainland China; a flashpoint.'),
  strait('korea', 'Korea Strait', 34.5, 129.0, 'Between South Korea and Japan.'),
  strait('bering', 'Bering Strait', 65.8, -169.0, 'Between Russia and Alaska; Arctic to the Pacific.'),
  strait('gibraltar', 'Strait of Gibraltar', 35.96, -5.6, 'Atlantic to the Mediterranean, between Spain and Morocco.'),
  strait('bosporus', 'Bosporus', 41.12, 29.07, 'Black Sea to the Sea of Marmara through Istanbul (Montreux Convention).'),
  strait('dardanelles', 'Dardanelles', 40.2, 26.4, 'Sea of Marmara to the Aegean.'),
  strait('dover', 'Strait of Dover', 51.0, 1.45, 'Narrowest part of the English Channel.'),
  strait('kerch', 'Kerch Strait', 45.3, 36.5, 'Black Sea to the Sea of Azov; the Crimean bridge.'),
  strait('mozambique', 'Mozambique Channel', -18.0, 41.0, 'Between Madagascar and Mozambique.'),
  strait('suez', 'Suez Canal', 30.5, 32.35, 'Mediterranean to the Red Sea, opened 1869.'),
  strait('panama', 'Panama Canal', 9.1, -79.7, 'Atlantic to the Pacific; drought has cut its traffic.'),
  strait('magellan', 'Strait of Magellan', -53.5, -70.5, 'Southern tip of South America.'),

  news('chabahar', 'Chabahar', 25.3, 60.6, 'Iranian port India is developing (Shahid Beheshti terminal) to reach Afghanistan and Central Asia.'),
  news('gwadar', 'Gwadar', 25.12, 62.32, 'Pakistani port built by China under CPEC.'),
  news('hambantota', 'Hambantota', 6.12, 81.12, 'Sri Lankan port leased to China for 99 years in 2017.'),
  news('sittwe', 'Sittwe', 20.15, 92.9, 'Myanmar port in the Kaladan multimodal project.'),
  news('duqm', 'Duqm', 19.66, 57.7, 'Omani port where the Indian Navy has access.'),
  news('sabang', 'Sabang', 5.89, 95.32, 'Indonesian port near the Malacca Strait, developed with India.'),
  news('diegogarcia', 'Diego Garcia', -7.3, 72.4, 'US–UK base in the Chagos Archipelago; a 2025 UK–Mauritius treaty passed the islands to Mauritius and leased the base back.'),
  news('gaza', 'Gaza', 31.45, 34.4, 'Coastal strip between Israel and Egypt.'),
  news('golan', 'Golan Heights', 33.0, 35.75, 'Plateau taken from Syria by Israel in 1967.'),
  news('redsea', 'Red Sea', 20.0, 38.0, 'Shipping lane from Suez to Bab-el-Mandeb.'),
  news('blacksea', 'Black Sea', 43.4, 34.0, 'Ukraine’s grain corridor; bordered by six countries.'),
  news('caspian', 'Caspian Sea', 41.5, 50.5, 'Largest inland water body; INSTC route touches it.'),
  news('aral', 'Aral Sea', 45.0, 60.0, 'Shrank after Soviet irrigation diverted the Amu and Syr Darya.'),
  news('deadsea', 'Dead Sea', 31.5, 35.5, 'Lowest land point on earth; hypersaline.'),
  news('scs', 'South China Sea', 12.0, 114.0, 'Nine-dash line; the 2016 arbitral award.'),
  news('victoria', 'Lake Victoria', -1.0, 33.0, 'Largest lake in Africa; source of the White Nile.'),
  news('hornofafrica', 'Horn of Africa', 9.0, 47.0, 'Somalia, Ethiopia, Eritrea, Djibouti; piracy and the Gulf of Aden.'),
];

/** One line per river: where it rises and where it ends, what joins it. */
export const RIVER_FACTS: Record<string, string> = {
  Indus: 'Rises near Lake Mansarovar in Tibet, flows through Ladakh and Pakistan to the Arabian Sea; Indus Waters Treaty 1960.',
  Jhelum: 'Rises at Verinag spring, flows through Wular lake and Srinagar; a western river under the Indus treaty.',
  Chenab: 'Formed by the Chandra and Bhaga at Tandi (Lahaul); largest Indus tributary in India by volume.',
  Ravi: 'Rises in the Bara Bhangal range (Himachal); an eastern river under the Indus treaty.',
  Beas: 'Rises near Rohtang; joins the Sutlej at Harike.',
  Sutlej: 'Rises near Rakas Tal in Tibet, enters India at Shipki La; Bhakra Nangal dam.',
  Ganga: 'Bhagirathi and Alaknanda meet at Devprayag; enters Bangladesh as the Padma.',
  Yamuna: 'Rises at Yamunotri; joins the Ganga at Prayagraj.',
  Chambal: 'Rises in the Vindhyas near Mhow; ravines; gharial sanctuary; joins the Yamuna.',
  Betwa: 'Rises in the Vindhyas; joins the Yamuna; Ken–Betwa river link.',
  Son: 'Rises at Amarkantak; a southern Ganga tributary joining near Patna.',
  Ghaghara: 'Rises in Tibet (Karnali in Nepal); a large left-bank Ganga tributary.',
  Gandak: 'Rises in Nepal (Kali Gandaki); joins the Ganga at Patna.',
  Kosi: '“Sorrow of Bihar”: shifting course, floods from Nepal.',
  Brahmaputra: 'Tsangpo in Tibet, Siang in Arunachal, Jamuna in Bangladesh; braided, with Majuli island.',
  Teesta: 'Rises in north Sikkim; India–Bangladesh water-sharing issue.',
  Lohit: 'Joins the Siang near Sadiya to form the Brahmaputra; Dhola–Sadiya (Bhupen Hazarika) bridge.',
  Mahanadi: 'Rises near Sihawa (Chhattisgarh); Hirakud dam; delta in Odisha.',
  Brahmani: 'Formed by the Sankh and South Koel at Rourkela; reaches the sea near Bhitarkanika.',
  Godavari: 'Rises at Trimbakeshwar (Nashik); the longest peninsular river, “Dakshin Ganga”.',
  Indravati: 'A Godavari tributary through Bastar; Chitrakote falls.',
  Wainganga: 'Rises in the Seoni hills (MP); with the Wardha forms the Pranhita into the Godavari.',
  Krishna: 'Rises at Mahabaleshwar; Nagarjunasagar and Srisailam dams; delta in Andhra Pradesh.',
  Bhima: 'Rises at Bhimashankar; joins the Krishna in Karnataka.',
  Tungabhadra: 'Formed by the Tunga and Bhadra at Koodli; Hampi on its bank; joins the Krishna.',
  Penneru: 'Rises in the Nandi hills (Karnataka); flows through Andhra Pradesh to the Bay of Bengal.',
  Kaveri: 'Rises at Talakaveri (Kodagu); Kaveri water dispute; delta in Tamil Nadu.',
  Palar: 'Rises in Karnataka’s Kolar district; flows through Tamil Nadu to the Bay of Bengal.',
  Narmada: 'Rises at Amarkantak; flows west in a rift valley between the Vindhyas and Satpuras; Sardar Sarovar.',
  Tapi: 'Rises at Multai (Betul); flows west in a rift valley to the Gulf of Khambhat at Surat.',
  Mahi: 'Rises in MP, crosses the Tropic of Cancer twice, ends in the Gulf of Khambhat.',
  Banas: 'Rises in the Aravallis; a Chambal tributary, wholly in Rajasthan.',
  Sankh: 'Rises in Jharkhand; joins the South Koel to form the Brahmani.',
  Tel: 'A major Mahanadi tributary in western Odisha.',
};
