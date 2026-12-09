#!/usr/bin/env python3
"""Build the concentric-learning syllabus map.

This file is the editable source. Running it writes:
  syllabus/syllabus-map.json   machine-readable map the app and the study materials use
  docs/syllabus-map.md         readable overview, generated from the same data

It also checks the map: every anchor link must point at a real topic, and it
reports which topics no anchor reaches (the weekly gap sweep list).

Run:  python3 syllabus/build_map.py
"""
import json
import pathlib
import sys
from collections import Counter, defaultdict

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ncert  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = "1.1.0"

# ---------------------------------------------------------------- rings
RINGS = [
    {"ring": 1, "name": "Foundation", "what": "NCERT and basic texts: what it is, in plain words",
     "done_when": "You can explain the topic to a Class 10 student without notes"},
    {"ring": 2, "name": "Core", "what": "Standard books: the full concept, facts and arguments",
     "done_when": "You can answer a Prelims MCQ and outline a 150-word Mains answer"},
    {"ring": 3, "name": "Advanced", "what": "PYQs and timed answer writing",
     "done_when": "You have solved the topic's PYQs and written two timed answers, self-scored"},
    {"ring": 4, "name": "Mastery", "what": "Linking to current affairs and to other subjects",
     "done_when": "You can bring one current example and one cross-subject link into an answer"},
]
RING_GATE = 0.70  # a ring opens for a topic set when the ring inside is 70% done (matches the Today hub)

PYQ_SCALE = {
    "H": "High: asked most years, in one form or another",
    "M": "Medium: asked every few years",
    "L": "Low: rare, or only as a part of a broader question",
}

# ---------------------------------------------------------------- papers
PAPERS = {
    "PRE":   {"name": "Prelims GS Paper I", "stage": "Prelims", "marks": 200, "counts": True,
              "note": "Objective. Decides the Prelims cut-off."},
    "CSAT":  {"name": "Prelims GS Paper II (CSAT)", "stage": "Prelims", "marks": 200, "counts": False,
              "note": "Qualifying: 33% needed, marks not counted."},
    "LANG":  {"name": "Mains Paper A: Telugu (qualifying)", "stage": "Mains", "marks": 300, "counts": False,
              "note": "Qualifying: 25% needed, marks not counted. Language chosen: Telugu."},
    "ENG":   {"name": "Mains Paper B: English (qualifying)", "stage": "Mains", "marks": 300, "counts": False,
              "note": "Qualifying: 25% needed, marks not counted."},
    "ESSAY": {"name": "Essay", "stage": "Mains", "marks": 250, "counts": True,
              "note": "Two essays, one from each section."},
    "GS1":   {"name": "GS Paper I: Heritage, culture, history, geography, society", "stage": "Mains", "marks": 250, "counts": True},
    "GS2":   {"name": "GS Paper II: Polity, governance, constitution, social justice, IR", "stage": "Mains", "marks": 250, "counts": True},
    "GS3":   {"name": "GS Paper III: Economy, technology, environment, security, disasters", "stage": "Mains", "marks": 250, "counts": True},
    "GS4":   {"name": "GS Paper IV: Ethics, integrity and aptitude", "stage": "Mains", "marks": 250, "counts": True},
    "PSIR1": {"name": "PSIR Paper 1: Political theory and Indian politics", "stage": "Mains", "marks": 250, "counts": True, "optional": "PSIR"},
    "PSIR2": {"name": "PSIR Paper 2: Comparative politics, IR, India and the world", "stage": "Mains", "marks": 250, "counts": True, "optional": "PSIR"},
    "STAT1": {"name": "Statistics Paper 1: Probability, inference, linear models, sampling and design", "stage": "Mains", "marks": 250, "counts": True, "optional": "Statistics"},
    "STAT2": {"name": "Statistics Paper 2: Industrial stats, optimisation, quantitative economics, demography", "stage": "Mains", "marks": 250, "counts": True, "optional": "Statistics"},
}

# Ring 3 and ring 4 sources are the same kind for a whole paper.
R3 = {
    "PRE": ["UPSC Prelims GS PYQs 2013 onward (topic-wise)", "Sectional MCQ tests"],
    "CSAT": ["UPSC CSAT PYQs 2011 onward", "Timed sectional sets"],
    "LANG": ["UPSC Paper A (Telugu) PYQs", "One timed paper a month"],
    "ENG": ["UPSC Paper B (English) PYQs", "One timed paper a month"],
    "ESSAY": ["UPSC Essay PYQs 1993 onward", "One full essay a week, self-scored"],
    "GS1": ["UPSC Mains GS1 PYQs 2013 onward", "Timed 150 and 250-word answers"],
    "GS2": ["UPSC Mains GS2 PYQs 2013 onward", "Timed 150 and 250-word answers"],
    "GS3": ["UPSC Mains GS3 PYQs 2013 onward", "Timed 150 and 250-word answers"],
    "GS4": ["UPSC Mains GS4 PYQs 2013 onward, case studies first", "Timed answers"],
    "PSIR1": ["UPSC PSIR Paper 1 PYQs 2013 onward", "Timed 10 and 15-mark answers"],
    "PSIR2": ["UPSC PSIR Paper 2 PYQs 2013 onward", "Timed 10 and 15-mark answers"],
    "STAT1": ["UPSC Statistics Paper 1 PYQs (and IES/ISS papers)", "Timed derivations and numericals"],
    "STAT2": ["UPSC Statistics Paper 2 PYQs (and IES/ISS papers)", "Timed derivations and numericals"],
}
R4 = {
    "PRE": ["The Hindu / Indian Express", "PIB", "Monthly current affairs compilation"],
    "CSAT": ["Editorials as reading-comprehension practice"],
    "LANG": ["Eenadu or Sakshi editorials for précis and translation practice"],
    "ENG": ["Editorials for précis practice"],
    "ESSAY": ["Editorials and Yojana for examples", "Your own anchor notes"],
    "GS1": ["The Hindu / Indian Express", "Yojana, Kurukshetra"],
    "GS2": ["The Hindu / Indian Express", "PRS Legislative Research", "Supreme Court judgments in the news"],
    "GS3": ["Economic Survey", "Union Budget", "RBI Monetary Policy Reports", "PIB"],
    "GS4": ["News cases of probity and dilemmas", "2nd ARC Report 4 (Ethics in Governance)"],
    "PSIR1": ["Editorials on Indian politics", "Seminar, EPW articles"],
    "PSIR2": ["MEA briefings and joint statements", "Editorials on foreign policy"],
    "STAT1": ["Applications in AI/ML and in survey reports"],
    "STAT2": ["MoSPI releases (CPI, IIP, GDP, PLFS)", "SRS and Census data"],
}

# ---------------------------------------------------------------- sections and topics
# Each section: code, official syllabus heading (paraphrased), ring 1 sources, ring 2 sources, topics.
# Each topic: t(title, pyq, also=papers also served, depth=needs a dedicated depth slot,
#               ring=entry ring, track="anchor" | "drill", r1/r2 = extra sources for this topic)

def t(title, pyq, also="", depth=False, ring=1, track="anchor", r1=None, r2=None):
    return {"title": title, "pyq": pyq, "also": also.split() if also else [], "depth": depth,
            "ring": ring, "track": track, "r1": r1 or [], "r2": r2 or []}

N = "NCERT"
SECTIONS = [
    # ===================== PRELIMS-ONLY BLOCKS =====================
    ("PRE", "AHM", "History of India: ancient and medieval (Prelims)",
     [f"{N} VI-VIII Our Pasts I-II", "Old NCERT Ancient India (RS Sharma)", "Old NCERT Medieval India (Satish Chandra)"],
     ["Tamil Nadu State Board XI History", "Upinder Singh, A History of Ancient and Early Medieval India (reference)"], [
        t("Prehistory and the Harappan civilisation", "M"),
        t("Vedic age, Mahajanapadas, rise of Magadha", "M"),
        t("Mauryan empire and Ashoka's dhamma", "M"),
        t("Post-Mauryan kingdoms, Sangam age and the Guptas", "M"),
        t("Early medieval south: Pallavas, Cholas, Rashtrakutas", "M"),
        t("Delhi Sultanate: administration, economy, society", "M"),
        t("Vijayanagara, Bahmani and regional kingdoms", "M"),
        t("Mughal empire: administration, land revenue, mansabdari", "M"),
        t("Marathas and the decline of the Mughals", "L"),
    ]),
    ("PRE", "SCI", "General science (Prelims)",
     [f"{N} VI-X Science"], ["Science Reporter, The Hindu Science page"], [
        t("Physics in daily life: light, sound, electricity, motion", "L"),
        t("Chemistry in daily life: acids, polymers, materials", "L"),
        t("Human body, diseases, nutrition, vaccines", "M"),
        t("Plant and animal biology, genetics basics", "M"),
        t("Defence technology: missiles, platforms, programmes", "M"),
    ]),
    ("PRE", "ENV", "Environmental ecology, biodiversity, climate change (Prelims detail)",
     [f"{N} XII Biology ch 13-16"], ["Shankar IAS, Environment"], [
        t("Species in news, IUCN status, protected areas of India", "H"),
        t("Environmental conventions and bodies: Ramsar, CITES, CBD, IPCC", "H"),
        t("Soil health, organic and natural farming, agro-ecology", "L"),
    ]),
    ("PRE", "CUR", "Current events of national and international importance",
     ["Daily newspaper"], ["Monthly compilation", "India Year Book (selected chapters)"], [
        t("Government schemes and flagship programmes", "H"),
        t("Reports and indices (HDI, GHI, SDG index, etc.)", "M"),
        t("Places, species and features in the news (maps)", "H"),
        t("International organisations, groupings and summits", "H"),
        t("Economic and social data: Survey and Budget numbers", "H"),
    ]),
    # ===================== CSAT =====================
    ("CSAT", "SK", "Comprehension, reasoning, mental ability, basic numeracy (Class X), data interpretation",
     [f"{N} VI-X Mathematics"], ["RS Aggarwal, Quantitative Aptitude", "MK Pandey, Analytical Reasoning"], [
        t("Reading comprehension", "H", also="ESSAY"),
        t("Interpersonal and communication skills", "L", track="drill"),
        t("Logical reasoning and analytical ability", "H", track="drill"),
        t("Decision making and problem solving", "L", track="drill"),
        t("General mental ability: series, coding, directions, relations", "H", track="drill"),
        t("Number system and arithmetic: percentages, ratio, averages", "H", track="drill"),
        t("Time, speed, work; profit and loss; interest", "M", track="drill"),
        t("Permutation, combination and probability", "M", also="STAT1"),
        t("Data interpretation and data sufficiency", "M", also="STAT2"),
        t("Geometry and mensuration", "L", track="drill"),
    ]),
    # ===================== MAINS QUALIFYING LANGUAGE PAPERS =====================
    ("LANG", "QL", "Paper A: comprehension, précis, usage and vocabulary, short essays, translation (Class X level)",
     ["AP/Telangana SSC Class X Telugu textbook"], ["A standard Telugu grammar (Vyakaranam) and Telugu-English dictionary"], [
        t("Comprehension of given passages", "H", track="drill"),
        t("Précis writing", "H", track="drill"),
        t("Usage and vocabulary", "H", track="drill"),
        t("Short essays", "M", track="drill"),
        t("Translation: English to Telugu and Telugu to English", "H", track="drill"),
    ]),
    ("ENG", "QL", "Paper B: comprehension, précis, usage and vocabulary, short essays (Class X level)",
     [f"{N} IX-X English"], ["Wren and Martin, High School English Grammar and Composition"], [
        t("Comprehension of given passages", "H", track="drill"),
        t("Précis writing", "H", track="drill"),
        t("Usage and vocabulary", "H", track="drill"),
        t("Short essays", "M", track="drill"),
    ]),
    # ===================== ESSAY =====================
    ("ESSAY", "TH", "Essays on multiple topics: coherent, organised, concise",
     ["Your own anchor notes"], ["Previous toppers' essays (UPSC-published marks + copies)", "Yojana themes"], [
        t("Essay craft: structure, introductions, conclusions, flow", "H", depth=True, track="drill"),
        t("Philosophical and abstract themes", "H"),
        t("Society, women and social justice", "M"),
        t("Polity, governance and democracy", "M"),
        t("Economy and development", "M"),
        t("Science, technology and society", "M"),
        t("Environment and sustainability", "M"),
        t("International relations and globalisation", "L"),
        t("Education, youth and human values", "M"),
        t("Toolkit: quotes, stories, data, multi-dimensional framing", "M", track="drill"),
    ]),
    # ===================== GS1 =====================
    ("GS1", "ART", "Indian culture: art forms, literature and architecture, ancient to modern",
     [f"{N} XI An Introduction to Indian Art", f"{N} XII Themes in Indian History I-II"],
     ["Nitin Singhania, Indian Art and Culture", "CCRT website"], [
        t("Harappan art, seals and town planning", "M", also="PRE"),
        t("Mauryan and post-Mauryan art: pillars, stupas, Gandhara, Mathura, Amaravati", "H", also="PRE"),
        t("Rock-cut caves; Buddhist and Jain architecture", "M", also="PRE"),
        t("Temple architecture: Nagara, Dravida, Vesara", "H", also="PRE", depth=True),
        t("Indo-Islamic architecture: Sultanate, Mughal, provincial", "M", also="PRE"),
        t("Indian painting: murals, miniatures, schools", "M", also="PRE"),
        t("Classical and folk dance, theatre, puppetry", "H", also="PRE"),
        t("Music: Hindustani, Carnatic, folk, instruments", "M", also="PRE"),
        t("Languages and literature: Sanskrit, Pali, Prakrit, Sangam, regional", "M", also="PRE"),
        t("Religion and philosophy: Vedic, Buddhism, Jainism, six schools", "H", also="PRE", depth=True),
        t("Bhakti and Sufi movements", "H", also="PRE"),
        t("Crafts, textiles, GI tags, UNESCO heritage sites", "M", also="PRE"),
        t("Festivals, calendars and intangible heritage", "L", also="PRE"),
    ]),
    ("GS1", "MOD", "Modern Indian history, mid-18th century to the present; the freedom struggle",
     [f"{N} VIII Our Pasts III", f"{N} XII Themes in Indian History III", "Old NCERT Modern India (Bipan Chandra)"],
     ["Spectrum, A Brief History of Modern India", "Bipan Chandra, India's Struggle for Independence"], [
        t("European companies and the British conquest of India", "M", also="PRE"),
        t("Colonial economy: drain, land settlements, deindustrialisation", "H", also="PRE", depth=True),
        t("Socio-religious reform movements", "H", also="PRE"),
        t("The revolt of 1857", "M", also="PRE"),
        t("Peasant and tribal uprisings", "M", also="PRE"),
        t("Rise of nationalism: INC, moderates and extremists", "H", also="PRE PSIR1"),
        t("Swadeshi, partition of Bengal, revolutionary nationalism", "M", also="PRE PSIR1"),
        t("Gandhian phase: Non-Cooperation, Civil Disobedience, Quit India", "H", also="PRE PSIR1", depth=True),
        t("Constitutional development: Regulating Act 1773 to Independence Act 1947", "H", also="PRE GS2"),
        t("Left, socialist, peasant and worker movements; INA", "M", also="PRE PSIR1"),
        t("Contributors from every region; women; lesser-known figures", "M", also="PRE"),
        t("Partition and the transfer of power", "M", also="PRE"),
        t("Press, education and civil services under British rule", "L", also="PRE"),
    ]),
    ("GS1", "POST", "Post-independence consolidation and reorganisation within the country",
     [f"{N} XII Politics in India since Independence"], ["Bipan Chandra, India Since Independence", "Ramachandra Guha, India After Gandhi"], [
        t("Integration of princely states; linguistic reorganisation", "M", also="PSIR1"),
        t("Nehruvian planning and the origins of non-alignment", "M", also="PSIR1 PSIR2"),
        t("Land reforms and the Green Revolution", "M", also="GS3 PSIR1"),
        t("Emergency, coalition era and the 1991 reforms", "M", also="PSIR1"),
        t("Regional movements: North-East, Punjab, Jammu and Kashmir", "L", also="GS3"),
    ]),
    ("GS1", "WH", "World history from the 18th century: events, forms and effects on society",
     [f"{N} IX-X India and the Contemporary World", f"{N} XI Themes in World History"],
     ["Norman Lowe, Mastering Modern World History", "Arjun Dev, History of the World"], [
        t("Industrial Revolution", "M"),
        t("American and French Revolutions", "M", also="PSIR1"),
        t("Nationalism in Europe; unification of Italy and Germany", "L"),
        t("Colonisation and decolonisation of Asia and Africa", "M", also="PSIR2"),
        t("World Wars and the inter-war years", "M", also="PSIR2"),
        t("Political philosophies: communism, capitalism, socialism, fascism", "M", also="PSIR1"),
        t("Cold War and the redrawing of national boundaries", "M", also="PSIR2"),
        t("Russian and Chinese revolutions", "L", also="PSIR1"),
    ]),
    ("GS1", "SOC", "Salient features of Indian society, diversity, and social issues",
     [f"{N} XI-XII Sociology (Indian Society; Social Change and Development)"],
     ["Ram Ahuja, Indian Society / Social Problems in India", "Yojana issues on society"], [
        t("Salient features and diversity of Indian society", "M"),
        t("Role of women and women's organisations", "H", also="ESSAY"),
        t("Population and associated issues", "H", also="STAT2 PRE"),
        t("Poverty and developmental issues", "M", also="PRE"),
        t("Urbanisation: problems and remedies", "H"),
        t("Effects of globalisation on Indian society", "H", also="PSIR2"),
        t("Social empowerment", "M"),
        t("Communalism", "H", also="PSIR1"),
        t("Regionalism", "H", also="PSIR1"),
        t("Secularism", "H", also="PSIR1"),
        t("Caste: continuity and change", "M", also="PSIR1"),
        t("Family, marriage and kinship in transition", "L"),
        t("Tribes and their concerns", "M"),
    ]),
    ("GS1", "GEO", "Physical geography of the world; resource distribution; India's geography",
     [f"{N} XI Fundamentals of Physical Geography", f"{N} XI India Physical Environment", f"{N} XII Fundamentals of Human Geography", f"{N} XII India People and Economy"],
     ["GC Leong, Certificate Physical and Human Geography", "Majid Husain, Geography of India", "Oxford School Atlas"], [
        t("Earth's interior, plate tectonics, rocks", "H", also="PRE", depth=True),
        t("Geomorphology: landforms and their evolution", "H", also="PRE"),
        t("Earthquakes, tsunamis, volcanoes, cyclones", "H", also="PRE GS3"),
        t("Atmosphere: composition, heat budget, pressure belts, winds", "H", also="PRE", depth=True),
        t("Climate systems: jet streams, El Nino, La Nina, IOD", "H", also="PRE"),
        t("Oceans: relief, currents, tides, salinity", "M", also="PRE"),
        t("Indian monsoon: mechanism and variability", "H", also="PRE"),
        t("Physiography of India: Himalaya, plains, peninsula, coasts, islands", "H", also="PRE"),
        t("Drainage systems and river basins of India", "H", also="PRE"),
        t("Soils and natural vegetation of India", "M", also="PRE"),
        t("World physiography; key natural resources across the world, South Asia and the subcontinent", "M", also="PRE"),
        t("Mineral and energy resources: world and India", "M", also="PRE GS3"),
        t("Location factors of primary, secondary and tertiary industries", "M"),
        t("Agricultural geography and cropping patterns", "M", also="GS3 PRE"),
        t("Critical geophysical changes: water bodies, ice caps, flora and fauna", "M", also="GS3"),
        t("Mapping: straits, borders, places in the news", "H", also="PRE"),
        t("Human and settlement geography; migration", "L"),
    ]),
    # ===================== GS2 =====================
    ("GS2", "CON", "Indian Constitution: history, features, amendments, provisions, basic structure; federal structure",
     [f"{N} XI Indian Constitution at Work"], ["M. Laxmikanth, Indian Polity", "DD Basu, Introduction to the Constitution of India"], [
        t("Historical underpinnings and making of the Constitution", "M", also="PRE PSIR1"),
        t("Preamble, salient features, basic structure", "H", also="PRE PSIR1", depth=True),
        t("Fundamental Rights", "H", also="PRE PSIR1", depth=True),
        t("Directive Principles and Fundamental Duties", "M", also="PRE PSIR1"),
        t("Amendment procedure and landmark amendments", "H", also="PRE PSIR1"),
        t("Federalism: Centre-state relations, devolution of powers and finances up to local levels", "H", also="PRE PSIR1", depth=True),
        t("Emergency provisions", "M", also="PRE"),
        t("Comparing India's constitution with others", "M", also="PSIR2"),
        t("Fifth and Sixth Schedules; special provisions (Art 370, 371)", "M", also="PRE"),
        t("Citizenship", "L", also="PRE"),
    ]),
    ("GS2", "STR", "Parliament, state legislatures, executive, judiciary, local bodies, elections, constitutional and statutory bodies",
     [f"{N} XI Indian Constitution at Work"], ["M. Laxmikanth, Indian Polity", "PRS Legislative Research primers"], [
        t("Parliament: structure, functioning, conduct of business, privileges", "H", also="PRE PSIR1", depth=True),
        t("State legislatures", "M", also="PRE PSIR1"),
        t("President and Governor: powers and controversies", "H", also="PRE PSIR1"),
        t("PM, Council of Ministers, CM; ministries and departments", "M", also="PRE PSIR1"),
        t("Judiciary: Supreme Court, High Courts, judicial review, PIL, appointments", "H", also="PRE PSIR1", depth=True),
        t("Separation of powers; dispute redressal mechanisms", "M"),
        t("Local government: Panchayats and municipalities", "H", also="PRE PSIR1"),
        t("Representation of the People Act; elections and the ECI", "H", also="PRE PSIR1"),
        t("Constitutional bodies: CAG, Finance Commission, UPSC, NCSC, NCST", "H", also="PRE PSIR1"),
        t("Statutory, regulatory and quasi-judicial bodies", "M", also="PRE"),
        t("Pressure groups and formal and informal associations", "M", also="PSIR1"),
    ]),
    ("GS2", "GOV", "Governance, policies, welfare schemes, social sector, role of civil services",
     ["India Year Book (relevant chapters)"], ["2nd ARC reports (summaries)", "Economic Survey social sector chapters"], [
        t("Government policies and interventions: design and implementation", "H", also="PRE"),
        t("Development sector: NGOs, SHGs, donors, charities", "M"),
        t("Welfare schemes for vulnerable sections and how they perform", "H", also="PRE"),
        t("Laws, institutions and bodies protecting vulnerable sections", "M", also="PRE"),
        t("Health: issues and services", "H", also="PRE"),
        t("Education and human resources", "H"),
        t("Poverty and hunger", "H", also="PRE"),
        t("Transparency, accountability, e-governance, citizens' charters", "H", also="GS4"),
        t("Role of civil services in a democracy", "M", also="GS4"),
    ]),
    ("GS2", "IR", "India and its neighbourhood; groupings and agreements; diaspora; international institutions",
     [f"{N} XII Contemporary World Politics"], ["Rajiv Sikri, Challenge and Strategy", "MEA annual report"], [
        t("India and its neighbourhood", "H", also="PSIR2 PRE"),
        t("Bilateral, regional and global groupings and agreements", "H", also="PSIR2 PRE"),
        t("Effect of other countries' policies and politics on India", "H", also="PSIR2"),
        t("Indian diaspora", "M", also="PSIR2"),
        t("International institutions: structure and mandate", "H", also="PSIR2 PRE"),
    ]),
    # ===================== GS3 =====================
    ("GS3", "ECO", "Indian economy: planning, growth, development, employment, budgeting, reforms, infrastructure",
     [f"{N} IX-XII Economics (Indian Economic Development; Macroeconomics)"], ["Ramesh Singh, Indian Economy", "Economic Survey (latest)"], [
        t("National income and measuring growth", "H", also="PRE STAT2", depth=True),
        t("Planning, resource mobilisation, growth and development", "M", also="PRE"),
        t("Inclusive growth and employment", "H", also="PRE"),
        t("Government budgeting and fiscal policy", "H", also="PRE"),
        t("Money, banking and monetary policy", "H", also="PRE", depth=True),
        t("Inflation: measures, causes, control", "H", also="PRE STAT2"),
        t("Financial markets and regulators", "M", also="PRE"),
        t("Taxation and GST", "H", also="PRE"),
        t("External sector: balance of payments, exchange rate, trade policy", "H", also="PRE"),
        t("Liberalisation, industrial policy and their effects", "M", also="PRE PSIR1"),
        t("Infrastructure: energy, ports, roads, airports, railways", "H", also="PRE"),
        t("Investment models: PPP, InvIT, hybrid annuity", "M"),
    ]),
    ("GS3", "AGR", "Agriculture: crops, irrigation, inputs, subsidies, MSP, PDS, food processing, land reforms",
     [f"{N} XII India People and Economy (agriculture)"], ["Ramesh Singh (agriculture chapters)", "Economic Survey agriculture chapter"], [
        t("Major crops, cropping patterns, irrigation systems", "H", also="PRE GS1"),
        t("Farm inputs: seeds, fertiliser, credit, technology missions", "M", also="PRE"),
        t("Farm subsidies and MSP", "H", also="PRE"),
        t("PDS, buffer stocks and food security", "H", also="PRE"),
        t("Food processing and supply chains", "M"),
        t("Land reforms", "M", also="PSIR1"),
        t("Economics of animal rearing; fisheries and allied sectors", "L", also="PRE"),
        t("e-technology for farmers", "M"),
        t("Storage, transport and marketing of farm produce (APMC, e-NAM, warehousing)", "H", also="PRE"),
    ]),
    ("GS3", "SCI", "Science and technology: developments, applications, indigenisation, IT, space, biotech, IPR",
     [f"{N} VI-X Science"], ["The Hindu S&T page", "ISRO, DBT, MeitY annual reports"], [
        t("S&T in everyday life", "M", also="PRE"),
        t("Indian achievements in S&T; indigenisation", "L", also="PRE"),
        t("IT, computers, AI and digital technology", "H", also="PRE"),
        t("Space technology", "H", also="PRE"),
        t("Biotechnology and health technology", "H", also="PRE"),
        t("Nanotech, robotics and intellectual property", "M", also="PRE"),
        t("Nuclear technology and energy", "M", also="PRE PSIR2"),
    ]),
    ("GS3", "ENV", "Conservation, pollution, degradation, impact assessment",
     [f"{N} XII Biology ch 13-16", f"{N} XI-XII Geography (environment chapters)"], ["Shankar IAS, Environment", "MoEFCC annual report"], [
        t("Ecology basics: ecosystems, food chains, cycles", "H", also="PRE", depth=True),
        t("Biodiversity and its conservation", "H", also="PRE"),
        t("Pollution and environmental degradation", "H", also="PRE"),
        t("Climate change: science and the international regime", "H", also="PRE PSIR2"),
        t("Environmental impact assessment", "M", also="PRE"),
        t("Environmental laws and institutions", "M", also="PRE"),
        t("Renewable energy and conservation", "M", also="PRE"),
    ]),
    ("GS3", "DM", "Disaster management",
     [f"{N} XI India Physical Environment ch 7"], ["NDMA guidelines", "2nd ARC Report 3 (Crisis Management)"], [
        t("Disaster management: framework, cycle and case studies", "H", also="PRE GS1"),
    ]),
    ("GS3", "SEC", "Internal security: extremism, external actors, cyber, money laundering, borders, forces",
     ["Newspaper explainers"], ["Ashok Kumar, Challenges to Internal Security of India", "MHA annual report"], [
        t("Development and the spread of extremism (LWE)", "H"),
        t("External state and non-state actors", "M", also="PSIR2"),
        t("Communication networks, media and social media as security challenges", "M"),
        t("Cyber security basics", "H", also="PRE"),
        t("Money laundering and its prevention", "M", also="PRE"),
        t("Border management; organised crime and terrorism", "H", also="PSIR2"),
        t("Security forces and agencies and their mandate", "M", also="PRE"),
    ]),
    # ===================== GS4 =====================
    ("GS4", "ETH", "Ethics, integrity and aptitude",
     ["2nd ARC Report 4: Ethics in Governance"], ["Lexicon, Ethics, Integrity and Aptitude", "G. Subba Rao and PN Roy Chowdhury, Ethics, Integrity and Aptitude"], [
        t("Ethics and human interface: essence, determinants, consequences", "H"),
        t("Dimensions of ethics; ethics in private and public relationships", "M"),
        t("Human values: lessons from leaders, reformers, administrators", "H", also="ESSAY"),
        t("Role of family, society and education in values", "M", also="ESSAY"),
        t("Attitude: content, structure, function; moral and political attitudes", "M"),
        t("Social influence and persuasion", "M"),
        t("Aptitude and foundational values for the civil service", "H", depth=True),
        t("Emotional intelligence: concepts and use in governance", "H"),
        t("Moral thinkers and philosophers of India and the world", "H", also="PSIR1 ESSAY", depth=True),
        t("Public service values and ethics in public administration", "M"),
        t("Ethical concerns and dilemmas in government and private institutions", "H"),
        t("Laws, rules, regulations and conscience as sources of guidance", "M"),
        t("Accountability and ethical governance", "M", also="GS2"),
        t("Strengthening ethical and moral values in governance", "M"),
        t("Ethical issues in international relations and funding", "L"),
        t("Corporate governance", "M"),
        t("Probity: concept of public service, philosophical basis", "M"),
        t("Information sharing, transparency, Right to Information", "M", also="GS2"),
        t("Codes of ethics and conduct, citizens' charters, work culture, service delivery", "M", also="GS2"),
        t("Use of public funds; challenges of corruption", "H"),
        t("Case studies on all of the above", "H", depth=True, track="drill"),
    ]),
    # ===================== PSIR 1 =====================
    ("PSIR1", "A", "Political theory and thought",
     [f"{N} XI Political Theory"], ["OP Gauba, An Introduction to Political Theory", "Andrew Heywood, Political Theory", "Mukherjee and Ramaswamy, A History of Political Thought"], [
        t("Political theory: meaning and approaches", "H", depth=True),
        t("Theories of the state: liberal, neo-liberal, Marxist, pluralist, post-colonial, feminist", "H", depth=True),
        t("Justice: Rawls and the communitarian critiques", "H", also="GS4 ESSAY", depth=True),
        t("Equality: social, political, economic; equality and freedom; affirmative action", "H", also="ESSAY"),
        t("Rights: meaning, theories, kinds; human rights", "H", also="GS2"),
        t("Democracy: classical and contemporary theories; representative, participatory, deliberative", "H", also="ESSAY", depth=True),
        t("Power, hegemony, ideology and legitimacy", "H"),
        t("Ideologies: liberalism, socialism, Marxism, fascism, Gandhism, feminism", "H", also="GS1"),
        t("Indian thought: Dharmashastra, Arthashastra, Buddhist traditions", "M", also="GS4 PRE"),
        t("Modern Indian thinkers: Sir Syed, Aurobindo, Gandhi, Ambedkar, M.N. Roy", "H", also="GS4 ESSAY", depth=True,
          r2=["Himanshu Roy and MP Singh, Indian Political Thought"]),
        t("Western thinkers: Plato, Aristotle, Machiavelli, Hobbes, Locke, Mill, Marx, Gramsci, Arendt", "H", also="GS4", depth=True),
    ]),
    ("PSIR1", "B", "Indian government and politics",
     [f"{N} XII Politics in India since Independence", f"{N} XI Indian Constitution at Work"],
     ["Laxmikanth, Indian Polity", "Bipan Chandra, India's Struggle for Independence", "Granville Austin, The Indian Constitution", "Rajni Kothari, Politics in India"], [
        t("Indian nationalism: strategies from constitutionalism to mass satyagraha; revolutionary, peasant, worker movements", "H", also="GS1"),
        t("Perspectives on the national movement: liberal, socialist, Marxist, radical humanist, Dalit", "M", also="GS1"),
        t("Making of the Constitution: British legacies, social and political perspectives", "H", also="GS2"),
        t("Salient features: Preamble, rights, duties, DPSP, parliamentary system, judicial review, basic structure", "H", also="GS2"),
        t("Union organs: executive, Parliament, Supreme Court, envisaged and actual", "H", also="GS2"),
        t("State organs: executive, legislature, High Courts", "M", also="GS2"),
        t("Grassroots democracy: 73rd and 74th amendments, grassroots movements", "H", also="GS2"),
        t("Statutory and constitutional commissions: ECI, CAG, FC, UPSC, NCSC, NCST, NCW, NHRC, NCM, NCBC", "M", also="GS2"),
        t("Federalism: changing Centre-state relations, regional aspirations, inter-state disputes", "H", also="GS2"),
        t("Planning and development: Nehruvian and Gandhian views, public sector, Green Revolution, liberalisation", "H", also="GS3"),
        t("Caste, religion and ethnicity in Indian politics", "H", also="GS1"),
        t("Party system, coalitions, pressure groups, electoral behaviour, profile of legislators", "H", also="GS2"),
        t("Social movements: civil liberties, human rights, women's, environmental", "H", also="GS1 GS3"),
    ]),
    # ===================== PSIR 2 =====================
    ("PSIR2", "A", "Comparative politics and international relations",
     [f"{N} XII Contemporary World Politics"],
     ["Andrew Heywood, Politics and Global Politics", "Baylis, Smith and Owens, The Globalization of World Politics"], [
        t("Comparative politics: nature, approaches, limits of the comparative method", "M", depth=True),
        t("The state in comparative perspective: capitalist, socialist, advanced and developing", "M"),
        t("Representation and participation: parties, pressure groups, movements", "M"),
        t("Globalisation: responses from developed and developing societies", "H", also="GS1 ESSAY"),
        t("Approaches to IR: idealist, realist, Marxist, functionalist, systems", "H", depth=True),
        t("Key IR concepts: national interest, power, balance of power, deterrence, collective security", "H", depth=True),
        t("Changing world order: superpowers, bipolarity, arms race, Cold War, nuclear threat", "H", also="GS1"),
        t("Non-Aligned Movement: aims and achievements", "M"),
        t("Soviet collapse, unipolarity, American hegemony, relevance of non-alignment", "M"),
        t("International economic system: Bretton Woods to WTO, NIEO, globalisation", "H", also="GS3"),
        t("United Nations: role, record, agencies, reform", "H", also="GS2"),
        t("Regionalisation: EU, ASEAN, APEC, SAARC, NAFTA/USMCA", "M", also="GS2"),
        t("Global concerns: democracy, rights, environment, gender, terrorism, proliferation", "H", also="GS3 ESSAY"),
    ]),
    ("PSIR2", "B", "India and the world",
     [f"{N} XII Contemporary World Politics"],
     ["Harsh V. Pant, Indian Foreign Policy", "Shivshankar Menon, Choices", "Rajiv Sikri, Challenge and Strategy"], [
        t("Foreign policy: determinants, institutions, continuity and change", "H", also="GS2", depth=True),
        t("India's contribution to NAM: phases and current role", "M"),
        t("India and South Asia: SAARC, SAFTA, Act East, rivers, migration, borders, insurgency", "H", also="GS2"),
        t("India and the Global South: Africa, Latin America, NIEO, WTO", "M", also="GS2"),
        t("India and the centres of power: USA, EU, Japan, China, Russia", "H", also="GS2"),
        t("India and the UN: peacekeeping, Security Council seat", "M", also="GS2"),
        t("India and the nuclear question", "H", also="GS3"),
        t("Recent developments: Afghanistan, West Asia, US and Israel ties, new world order", "H", also="GS2"),
    ]),
    # ===================== STATISTICS 1 =====================
    ("STAT1", "PROB", "Probability",
     [f"{N} XI-XII Mathematics (probability chapters)", f"{N} XI Statistics for Economics"],
     ["Gupta and Kapoor, Fundamentals of Mathematical Statistics", "Rohatgi and Saleh, Introduction to Probability and Statistics"], [
        t("Sample space, events, probability measure; random variable as a measurable function", "H", depth=True),
        t("Distribution functions; discrete and continuous r.v.s; joint, marginal, conditional; independence", "M", depth=True),
        t("Expectation, moments, conditional expectation", "H"),
        t("Modes of convergence and how they relate", "M", depth=True, ring=2),
        t("Chebyshev's inequality; weak and strong laws of large numbers", "H"),
        t("Generating and characteristic functions; inversion; Lindeberg and Levy CLT", "M", depth=True, ring=2),
        t("Standard discrete and continuous distributions", "H", also="CSAT"),
    ]),
    ("STAT1", "INF", "Statistical inference",
     [f"{N} XI Statistics for Economics"],
     ["Hogg, McKean and Craig, Introduction to Mathematical Statistics", "Goon, Gupta and Dasgupta, An Outline of Statistical Theory Vol 2"], [
        t("Consistency, unbiasedness, efficiency, sufficiency, completeness; Rao-Blackwell, Lehmann-Scheffe", "H", depth=True, ring=2),
        t("Cramer-Rao inequality and Bhattacharya bounds", "M", depth=True, ring=2),
        t("Methods of estimation: moments, maximum likelihood, least squares, minimum chi-square", "H"),
        t("Prior and posterior; loss and risk; minimax and Bayes estimators", "M"),
        t("Tests: Neyman-Pearson lemma, UMP and UMPU tests, likelihood ratio tests", "H", depth=True, ring=2),
        t("Confidence intervals and their link with tests", "M"),
        t("Non-parametric tests: Kolmogorov goodness of fit, sign, Wilcoxon signed-rank, runs, K-S two-sample, Mann-Whitney, median", "M"),
        t("Wald's SPRT: OC and ASN functions, Wald's fundamental identity", "M", ring=2),
    ]),
    ("STAT1", "LMA", "Linear inference and multivariate analysis",
     [f"{N} XII Mathematics (matrices)"],
     ["CR Rao, Linear Statistical Inference", "Johnson and Wichern, Applied Multivariate Statistical Analysis"], [
        t("Linear models, least squares, Gauss-Markov, ANOVA for one, two, three-way data", "H", depth=True, ring=2),
        t("Regression: linear, curvilinear, orthogonal polynomials, multiple and partial correlation", "H", also="STAT2"),
        t("Multivariate normal, Hotelling T2, Mahalanobis D2, discriminant, canonical correlation, PCA", "M", depth=True, ring=2),
    ]),
    ("STAT1", "SDE", "Sampling theory and design of experiments",
     [f"{N} XI Statistics for Economics (collection of data)"],
     ["WG Cochran, Sampling Techniques", "Douglas Montgomery, Design and Analysis of Experiments"], [
        t("Finite population sampling: fixed and super-population approaches, probability designs", "H"),
        t("Simple random, stratified and systematic sampling", "H"),
        t("Cluster, two-stage and multi-stage sampling", "M"),
        t("Ratio and regression estimators; two-phase sampling", "H", ring=2),
        t("PPS sampling: Hansen-Hurwitz and Horvitz-Thompson estimators", "M", ring=2),
        t("Non-sampling errors", "M"),
        t("Fixed, random and mixed effects models", "M", ring=2),
        t("CRD, RBD, LSD; incomplete blocks; BIBD; missing plot", "H", depth=True, ring=2),
        t("Factorial experiments, confounding, split-plot and lattice designs", "M", ring=2),
    ]),
    # ===================== STATISTICS 2 =====================
    ("STAT2", "IND", "Industrial statistics",
     [f"{N} XI Statistics for Economics"], ["Douglas Montgomery, Introduction to Statistical Quality Control", "Gupta and Kapoor, Fundamentals of Applied Statistics"], [
        t("Control charts: X, R, s, p, np, c; CUSUM", "H"),
        t("Acceptance sampling: plans, OC/ASN/AOQ/ATI curves, AQL, LTPD, Dodge-Romig tables", "H"),
        t("Reliability, maintainability, availability; series and parallel systems; failure models", "M", ring=2),
        t("Life testing: censored and truncated experiments", "L", ring=2),
    ]),
    ("STAT2", "OPT", "Optimisation techniques",
     [f"{N} XII Mathematics (linear programming)"], ["HA Taha, Operations Research", "Kanti Swarup, Gupta and Man Mohan, Operations Research"], [
        t("OR models, simulation and Monte Carlo methods", "M"),
        t("Linear programming: simplex, two-phase, duality, sensitivity; transportation and assignment", "H", depth=True),
        t("Game theory: two-person zero-sum games", "M"),
        t("Replacement policies; inventory with deterministic and stochastic demand", "M", ring=2),
        t("Markov chains (discrete and continuous time), Poisson process, queues M/M/1, M/M/K, G/M/1, M/G/1", "H", ring=2),
        t("Storage models (dam type)", "L", ring=2),
        t("Solving statistical problems on a computer with packages such as SPSS", "M", track="drill"),
    ]),
    ("STAT2", "QES", "Quantitative economics and official statistics",
     [f"{N} XI Statistics for Economics (index numbers)"],
     ["Damodar Gujarati, Basic Econometrics", "Gupta and Kapoor, Fundamentals of Applied Statistics", "MoSPI, Statistical Year Book"], [
        t("Time series: trend, seasonal and cyclical components; Box-Jenkins, ARIMA, forecasting", "H"),
        t("Index numbers: Laspeyres, Paasche, Fisher; chain base; WPI, CPI, IIP; tests", "H", also="GS3"),
        t("General linear model: OLS, GLS, multicollinearity, autocorrelation, heteroscedasticity", "H", depth=True, ring=2),
        t("Simultaneous equations: identification, rank and order conditions, 2SLS", "M", ring=2),
        t("Official statistical system of India: agencies, sources, publications, reliability", "H", also="GS3 PRE"),
    ]),
    ("STAT2", "DEM", "Demography and psychometry",
     [f"{N} XII Geography (population chapters)", f"{N} XI Statistics for Economics"],
     ["Bhende and Kanitkar, Principles of Population Studies", "Anastasi and Urbina, Psychological Testing"], [
        t("Demographic data: census, registration, NSS; vital rates and ratios", "H", also="GS1"),
        t("Fertility, reproduction and morbidity rates; standardised death rates", "H", also="GS1"),
        t("Life tables: complete and abridged, construction and uses", "H", depth=True),
        t("Population growth curves, logistic fitting, projections, stable populations", "M", ring=2),
        t("Cause-of-death classification; health surveys; hospital statistics", "L"),
        t("Scaling tests: z, T and percentile scores; IQ", "M"),
        t("Validity and reliability of tests; factor and path analysis", "M", ring=2),
    ]),
]

# ---------------------------------------------------------------- anchors
# Each anchor is one day's theme. It fans out across papers through the topic IDs it lists.
# cluster, id, title, driving question, current-affairs triggers, best months (1-12, empty = any), topics
A = []
def anchor(cluster, title, question, triggers, months, topics):
    A.append({"cluster": cluster, "title": title, "question": question,
              "triggers": triggers, "months": months, "topics": topics.split()})

LW, MM, SC, IW, SF, PS, MV = ("Land, water and sky", "Money and markets", "State and citizen",
                              "India and the world", "Science and the future", "Past that shapes the present", "Mind and values")

anchor(LW, "The monsoon", "Why does one wind system decide India's food, prices and politics?",
       ["IMD monsoon forecast", "Monsoon onset over Kerala", "Rainfall deficit news"], [5, 6, 7, 8, 9],
       "GS1.GEO.04 GS1.GEO.05 GS1.GEO.07 GS3.AGR.01 GS3.ECO.06 GS3.DM.01 STAT2.QES.01 CSAT.SK.09 ESSAY.TH.07")
anchor(LW, "The Himalaya", "How did a collision of plates shape India's rivers, borders and risks?",
       ["Glacial lake outburst", "Landslides", "Border infrastructure news"], [],
       "GS1.GEO.01 GS1.GEO.02 GS1.GEO.08 GS1.GEO.15 GS3.DM.01 GS3.ENV.02 GS3.SEC.06 GS2.IR.01 PSIR2.B.05")
anchor(LW, "Rivers and who gets the water", "Why do Indian states and neighbours fight over rivers?",
       ["Inter-state water tribunal verdicts", "Indus Waters Treaty news", "River-linking projects"], [],
       "GS1.GEO.09 GS3.AGR.01 GS2.CON.06 GS2.STR.06 PSIR1.B.09 PSIR2.B.03 GS3.ECO.11 STAT2.OPT.06 PRE.CUR.03")
anchor(LW, "Earthquakes, cyclones and disasters", "Can a country prepare for what it cannot predict?",
       ["Cyclone landfall", "Earthquake anywhere in Asia", "NDMA advisories"], [4, 5, 10, 11],
       "GS1.GEO.03 GS1.GEO.06 GS3.DM.01 GS2.STR.10 STAT1.PROB.07 GS4.ETH.11 ESSAY.TH.07")
anchor(LW, "Oceans and the Indo-Pacific", "Why is the sea India's next frontier?",
       ["Quad or IORA meetings", "Naval exercises", "Deep Ocean Mission"], [],
       "GS1.GEO.06 GS1.GEO.16 GS2.IR.02 PSIR2.B.05 PSIR2.A.06 GS3.SEC.06 GS3.AGR.07 PRE.CUR.03")
anchor(LW, "Climate change and the COPs", "Who should pay to fix a problem everyone caused unequally?",
       ["COP summit", "IPCC report", "Heatwave records"], [11, 12],
       "GS3.ENV.04 GS1.GEO.05 GS1.GEO.15 PSIR2.A.13 GS2.IR.05 PRE.ENV.02 GS4.ETH.15 STAT2.QES.01 ESSAY.TH.07")
anchor(LW, "Forests, tribes and biodiversity", "Can conservation and forest rights live together?",
       ["Forest Rights Act cases", "Tiger census", "New Ramsar sites"], [],
       "GS3.ENV.02 PRE.ENV.01 GS1.SOC.13 GS2.CON.09 GS1.GEO.10 PSIR1.B.13 GS3.ENV.01 ESSAY.TH.03")
anchor(LW, "Air, cities and pollution", "Why do Indian cities choke every winter?",
       ["Delhi air quality emergency", "National Clean Air Programme data"], [10, 11, 12, 1],
       "GS3.ENV.03 GS3.ENV.06 GS3.ENV.05 GS1.SOC.05 GS2.GOV.05 GS4.ETH.16 CSAT.SK.09 ESSAY.TH.07")
anchor(LW, "The energy transition", "Can India grow fast and cut carbon at the same time?",
       ["Renewable capacity milestones", "Coal output data", "Green hydrogen mission"], [],
       "GS3.ENV.07 GS3.ECO.11 GS1.GEO.12 GS1.GEO.11 GS3.SCI.07 GS2.IR.03 STAT2.OPT.02 ESSAY.TH.06")
anchor(LW, "Soil, seeds and the Green Revolution", "What did the Green Revolution give, and what did it cost?",
       ["Kharif and rabi sowing data", "Fertiliser subsidy news"], [6, 7, 10, 11],
       "GS1.GEO.14 GS1.GEO.10 GS3.AGR.02 GS3.AGR.06 GS1.POST.03 PSIR1.B.10 STAT1.SDE.08 STAT1.SDE.09 PRE.ENV.03")

anchor(MM, "The RBI rate decision", "How does one number from Mumbai change your EMI and the price of onions?",
       ["RBI Monetary Policy Committee meeting (every two months)"], [2, 4, 6, 8, 10, 12],
       "GS3.ECO.05 GS3.ECO.06 GS3.ECO.07 STAT2.QES.02 STAT2.QES.01 GS2.STR.10 PRE.CUR.05 ESSAY.TH.05")
anchor(MM, "The Union Budget", "Where does the government's money come from, and where does it go?",
       ["Union Budget (1 Feb)", "Economic Survey"], [1, 2],
       "GS3.ECO.04 GS3.ECO.08 GS3.ECO.02 GS2.CON.06 GS2.STR.09 PSIR1.B.08 GS4.ETH.20 STAT2.QES.05 PRE.CUR.05")
anchor(MM, "How fast is India growing?", "What does a GDP number actually measure, and what does it miss?",
       ["Quarterly GDP release (end of Feb, May, Aug, Nov)"], [2, 5, 8, 11],
       "GS3.ECO.01 GS3.ECO.02 STAT2.QES.05 STAT2.QES.03 STAT1.SDE.01 STAT1.SDE.06 CSAT.SK.09 ESSAY.TH.05")
anchor(MM, "Jobs and the informal economy", "Why does growth not always bring jobs?",
       ["PLFS quarterly bulletin", "EPFO payroll data"], [],
       "GS3.ECO.03 GS1.SOC.04 GS2.GOV.06 STAT1.SDE.02 STAT1.SDE.03 STAT2.QES.05 PSIR1.B.10 ESSAY.TH.05")
anchor(MM, "Trade, tariffs and the WTO", "Is free trade good for a developing country?",
       ["WTO ministerial", "Free trade agreement signed", "Tariff wars"], [],
       "GS3.ECO.09 GS2.IR.03 PSIR2.A.10 PSIR2.B.04 GS1.WH.04 STAT2.QES.02 ESSAY.TH.08")
anchor(MM, "GST and cooperative federalism", "Can one tax make the states and the Centre partners?",
       ["GST Council meeting", "GST collection data"], [],
       "GS3.ECO.08 GS2.CON.06 GS2.CON.05 PSIR1.B.09 GS2.STR.09 PRE.CUR.05")
anchor(MM, "MSP, food stocks and the ration shop", "How does India feed 80 crore people every month?",
       ["MSP announcement", "Farmer protests", "Food inflation"], [6, 10],
       "GS3.AGR.03 GS3.AGR.04 GS3.AGR.05 GS3.AGR.09 GS2.GOV.07 STAT2.OPT.04 STAT2.QES.02 GS1.SOC.04 ESSAY.TH.05")
anchor(MM, "Banks, bad loans and fraud", "Why do banks fail, and who pays when they do?",
       ["RBI Financial Stability Report", "Bank fraud or insolvency news"], [6, 12],
       "GS3.ECO.05 GS3.ECO.07 GS3.SEC.05 GS4.ETH.16 GS4.ETH.20 STAT1.LMA.03 STAT1.INF.05")
anchor(MM, "Roads, ports and PPP", "Who should build infrastructure, the state or the market?",
       ["National Infrastructure Pipeline", "Gati Shakti", "Port and airport privatisation"], [],
       "GS3.ECO.11 GS3.ECO.12 GS1.GEO.13 STAT2.OPT.01 GS4.ETH.20 ESSAY.TH.05")
anchor(MM, "1991 and liberalisation", "What changed in India when the licence raj ended?",
       ["Reform anniversaries", "New industrial or PLI policy"], [7],
       "GS3.ECO.10 GS1.POST.04 PSIR1.B.10 PSIR2.A.04 PSIR2.A.10 GS1.SOC.06 ESSAY.TH.05")

anchor(SC, "Federalism and the Governor", "Is India a union of states or a Centre with branches?",
       ["Governor-state disputes", "Supreme Court on Governor's assent"], [],
       "GS2.CON.06 GS2.CON.07 GS2.STR.03 GS2.STR.06 PSIR1.B.09 PSIR1.B.05 PSIR1.B.06 ESSAY.TH.04")
anchor(SC, "Fundamental rights in court", "How far can the state limit your freedom?",
       ["Landmark Supreme Court judgments"], [],
       "GS2.CON.03 GS2.CON.02 GS2.CON.04 GS2.STR.05 PSIR1.A.05 PSIR1.B.04 GS4.ETH.12 ESSAY.TH.04")
anchor(SC, "Elections and the voter", "What makes an Indian voter choose, and how do we know?",
       ["State or general elections", "Exit polls", "ECI reforms"], [],
       "GS2.STR.08 GS2.STR.09 PSIR1.B.12 PSIR1.A.06 STAT1.SDE.01 STAT1.SDE.02 STAT1.SDE.06 STAT1.INF.06 ESSAY.TH.04")
anchor(SC, "Parliament at work", "Is Parliament still where the nation debates?",
       ["Parliament session", "Bills passed without debate"], [2, 3, 7, 8, 12],
       "GS2.STR.01 GS2.STR.02 GS2.STR.04 GS2.CON.05 GS2.CON.08 PSIR1.B.05 PSIR1.B.06 PSIR2.A.03 ESSAY.TH.04")
anchor(SC, "Judiciary and judicial activism", "Who guards the guardians of the Constitution?",
       ["Collegium appointments", "Judicial overreach debates"], [],
       "GS2.STR.05 GS2.STR.06 GS2.CON.02 PSIR1.B.04 PSIR1.B.05 GS4.ETH.13")
anchor(SC, "Panchayats and cities", "Can a village or a city govern itself?",
       ["Local body elections", "Smart Cities and AMRUT reviews"], [4],
       "GS2.STR.07 PSIR1.B.07 GS1.SOC.05 GS2.GOV.02 GS1.SOC.02 GS1.GEO.17 ESSAY.TH.04")
anchor(SC, "Caste and reservation", "Does affirmative action end caste or entrench it?",
       ["Reservation judgments", "Caste census debate"], [],
       "GS1.SOC.11 GS1.SOC.07 GS2.GOV.03 GS2.GOV.04 PSIR1.B.11 PSIR1.A.04 PSIR1.A.10 GS2.STR.09 ESSAY.TH.03")
anchor(SC, "Women and gender justice", "What would a gender-equal India look like?",
       ["Women's reservation", "NFHS data", "Crimes against women"], [3],
       "GS1.SOC.02 GS2.GOV.04 PSIR1.B.13 PSIR1.A.08 PSIR2.A.13 STAT2.DEM.02 GS1.MOD.11 ESSAY.TH.03")
anchor(SC, "Secularism and communalism", "What does secular mean in India?",
       ["Communal violence", "Personal law debates"], [],
       "GS1.SOC.08 GS1.SOC.10 PSIR1.B.11 GS1.MOD.12 GS2.CON.03 GS1.SOC.01 ESSAY.TH.03")
anchor(SC, "Language, region and identity", "Can India stay one while speaking many languages?",
       ["Language policy rows", "Demands for new states"], [],
       "GS1.SOC.09 GS1.POST.01 GS1.ART.09 PSIR1.B.09 GS1.SOC.01 GS1.POST.05")
anchor(SC, "Census and the population story", "Is India's population a dividend or a burden?",
       ["Census operations", "SRS bulletin", "UN World Population Prospects"], [7],
       "GS1.SOC.03 STAT2.DEM.01 STAT2.DEM.02 STAT2.DEM.03 STAT2.DEM.04 GS1.SOC.12 PRE.CUR.05 ESSAY.TH.03")
anchor(SC, "Public health and pandemics", "What does it take to keep a billion people healthy?",
       ["Outbreaks", "National Health Accounts", "Vaccine approvals"], [],
       "GS2.GOV.05 GS3.SCI.05 STAT2.DEM.05 STAT1.PROB.07 STAT1.INF.07 PRE.SCI.03 GS4.ETH.11 GS3.DM.01")
anchor(SC, "Schools and the learning crisis", "Why are children in school but not learning?",
       ["ASER report", "NEP implementation", "Exam paper leaks"], [1],
       "GS2.GOV.06 STAT2.DEM.06 STAT2.DEM.07 GS4.ETH.04 GS1.MOD.13 ESSAY.TH.09")
anchor(SC, "Welfare delivery and the JAM trinity", "How do you get money to the poor without losing it on the way?",
       ["DBT savings data", "Scheme evaluations", "Poverty estimates"], [],
       "GS2.GOV.01 GS2.GOV.03 GS2.GOV.07 GS1.SOC.04 GS3.SCI.03 STAT2.QES.05 GS4.ETH.19 PRE.CUR.01 ESSAY.TH.05")
anchor(SC, "Transparency, RTI and corruption", "Does sunlight really disinfect?",
       ["RTI amendments", "Lokpal cases", "Transparency International index"], [12],
       "GS2.GOV.08 GS4.ETH.18 GS4.ETH.20 GS4.ETH.13 GS2.STR.10 PSIR1.B.13 PRE.CUR.02 ESSAY.TH.04")
anchor(SC, "The civil servant", "What kind of officer do you want to be?",
       ["Civil Services Day (21 Apr)", "Lateral entry and Mission Karmayogi"], [4],
       "GS2.GOV.09 GS4.ETH.07 GS4.ETH.10 GS4.ETH.17 GS4.ETH.19 GS4.ETH.14 GS1.MOD.13 ESSAY.TH.09")

anchor(IW, "Neighbourhood first", "Why is India's own neighbourhood its hardest test?",
       ["Elections or crises in Nepal, Sri Lanka, Bangladesh, Maldives, Pakistan"], [],
       "GS2.IR.01 PSIR2.B.03 GS3.SEC.06 GS1.GEO.16 PRE.CUR.03 PSIR2.A.12")
anchor(IW, "India and China", "Rival, partner or both?",
       ["LAC talks", "Trade deficit data", "BRICS and SCO summits"], [],
       "PSIR2.B.05 GS2.IR.01 GS3.SEC.06 GS1.GEO.08 PSIR2.A.06 GS3.ECO.09 GS1.WH.08")
anchor(IW, "India, the US and strategic autonomy", "Can India be close to America without being its ally?",
       ["Quad summit", "US visas and tariffs", "Defence deals"], [],
       "PSIR2.B.05 PSIR2.B.08 PSIR2.B.01 GS2.IR.02 GS2.IR.03 GS2.IR.04 PSIR2.A.09 GS3.ECO.09 ESSAY.TH.08")
anchor(IW, "Russia, Ukraine and Europe", "Why didn't India take sides?",
       ["Ukraine war developments", "India-EU FTA talks"], [],
       "PSIR2.B.05 PSIR2.A.07 PSIR2.A.09 PSIR2.A.12 GS1.WH.05 GS1.WH.07 GS2.IR.05")
anchor(IW, "West Asia, oil and the diaspora", "Why does a war in the Gulf hit Kerala's households?",
       ["West Asia conflicts", "Oil price spikes", "IMEC corridor"], [],
       "PSIR2.B.08 GS2.IR.04 GS1.WH.04 PSIR2.A.13 GS3.ECO.09 GS1.GEO.12")
anchor(IW, "The UN, G20 and reforming global institutions", "Who runs the world, and should India get a bigger say?",
       ["UNGA session (Sep)", "G20 summit", "UNSC reform talks"], [9],
       "GS2.IR.05 GS2.IR.02 PSIR2.A.11 PSIR2.B.06 PRE.CUR.04 GS4.ETH.15 ESSAY.TH.08")
anchor(IW, "The Global South", "Can India speak for the developing world?",
       ["Voice of Global South summit", "India-Africa forum", "BRICS expansion"], [],
       "PSIR2.B.04 PSIR2.B.02 PSIR2.A.08 PSIR2.A.10 GS1.WH.04 GS1.POST.02 ESSAY.TH.08")
anchor(IW, "Nuclear weapons and deterrence", "Do nuclear weapons keep the peace?",
       ["NPT review", "Missile tests", "Civil nuclear deals"], [],
       "PSIR2.B.07 PSIR2.A.06 PSIR2.A.07 GS3.SCI.07 GS1.WH.07 PRE.SCI.05")
anchor(IW, "Terrorism and internal security", "How does a democracy fight terror without losing itself?",
       ["Terror attacks", "UAPA cases", "FATF reviews"], [],
       "GS3.SEC.02 GS3.SEC.06 GS3.SEC.07 GS3.SEC.05 PSIR2.A.13 GS4.ETH.11 GS1.SOC.08")
anchor(IW, "Left-wing extremism and the tribal belt", "Why did the Maoists find support, and why is it fading?",
       ["LWE district data", "Surrender and rehabilitation policy"], [],
       "GS3.SEC.01 GS1.SOC.13 GS2.CON.09 GS1.MOD.05 PSIR1.B.13 GS3.ECO.03")
anchor(IW, "The North-East and the borders", "How do you integrate a frontier without erasing it?",
       ["AFSPA reviews", "Act East connectivity projects", "Manipur"], [],
       "GS1.POST.05 GS3.SEC.06 GS2.CON.09 GS1.SOC.09 PSIR2.B.03 GS1.GEO.16 GS3.SEC.03")
anchor(IW, "Migration and the diaspora", "Why do people move, and what do they bring back?",
       ["Remittance data", "Migration agreements", "Internal migrant crises"], [],
       "GS2.IR.04 GS1.GEO.17 GS1.SOC.05 STAT2.DEM.04 PSIR2.B.03 ESSAY.TH.08")

anchor(SF, "AI and the digital state", "Should a government decide things with an algorithm?",
       ["IndiaAI mission", "Data protection rules", "AI regulation globally"], [],
       "GS3.SCI.03 GS2.GOV.08 GS3.SEC.04 STAT1.LMA.02 STAT1.LMA.03 STAT1.INF.04 STAT1.INF.03 PSIR1.A.07 GS4.ETH.11 ESSAY.TH.06")
anchor(SF, "ISRO and the space race", "Why does a developing country go to the Moon?",
       ["Launches", "Space policy and private launchers"], [],
       "GS3.SCI.04 GS3.SCI.02 PRE.SCI.01 GS2.IR.02 STAT2.IND.03 STAT2.IND.04 ESSAY.TH.06")
anchor(SF, "Biotech, GM crops and vaccines", "Who should decide what we eat and inject?",
       ["GM mustard decision", "Vaccine development", "Genome India"], [],
       "GS3.SCI.05 GS3.SCI.06 GS3.AGR.02 PRE.SCI.03 PRE.SCI.04 STAT1.SDE.07 STAT1.SDE.08 ESSAY.TH.06")
anchor(SF, "Chips, factories and Make in India", "Can India become the world's factory?",
       ["PLI scheme results", "Semiconductor fabs", "IIP release"], [],
       "GS3.ECO.10 GS1.GEO.13 GS3.SCI.06 GS3.SCI.02 STAT2.IND.01 STAT2.IND.02 GS1.WH.01 STAT2.QES.02")
anchor(SF, "Cyber security and social media", "Who controls what you see and believe online?",
       ["Cyber attacks", "IT rules", "Misinformation during elections"], [],
       "GS3.SEC.03 GS3.SEC.04 GS2.GOV.08 GS4.ETH.06 GS4.ETH.05 ESSAY.TH.06")
anchor(SF, "Modelling a queue: from ration shops to hospitals", "How do you make a system people wait less in?",
       ["Hospital wait times", "Railway reservation", "Passport Seva"], [],
       "STAT2.OPT.05 STAT2.OPT.01 STAT2.OPT.03 GS2.GOV.08 GS4.ETH.19 CSAT.SK.08")

anchor(PS, "Colonial economy and its legacy", "How did India go from a quarter of world output to a poor colony?",
       ["Debates on colonial reparations", "Anniversaries"], [],
       "GS1.MOD.01 GS1.MOD.02 GS1.WH.01 GS1.WH.04 PSIR1.B.03 GS1.MOD.13 ESSAY.TH.05")
anchor(PS, "Gandhi and the mass movement", "How did non-violence move millions?",
       ["Gandhi Jayanti (2 Oct)", "Anniversaries of Dandi, Quit India"], [1, 3, 8, 10],
       "GS1.MOD.08 GS1.MOD.06 GS1.MOD.07 PSIR1.B.01 PSIR1.B.02 PSIR1.A.10 GS4.ETH.03 GS4.ETH.09 ESSAY.TH.02")
anchor(PS, "Making the Constitution", "What did the founders fear, and what did they hope?",
       ["Constitution Day (26 Nov)", "Republic Day"], [1, 11],
       "GS1.MOD.09 GS2.CON.01 GS2.CON.02 GS2.CON.08 PSIR1.B.03 PSIR1.B.04 GS1.POST.01 GS2.CON.10 ESSAY.TH.04")
anchor(PS, "Reformers and social awakening", "Who changed Indian society from the inside?",
       ["Birth anniversaries of reformers", "Social reform laws"], [],
       "GS1.MOD.03 GS1.SOC.02 GS1.SOC.11 GS1.ART.11 GS4.ETH.03 PSIR1.A.10 GS1.SOC.12")
anchor(PS, "1857 and the many resistances", "Was 1857 a mutiny, a revolt or a war of independence?",
       ["Anniversaries", "Tribal icons recognised (Janjatiya Gaurav Divas)"], [5, 11],
       "GS1.MOD.04 GS1.MOD.05 GS1.MOD.10 GS1.MOD.11 PSIR1.B.02 PRE.AHM.09")
anchor(PS, "Temples, stupas and stone", "What do India's monuments say about who built them?",
       ["New UNESCO sites", "Excavations", "Repatriated antiquities"], [7],
       "GS1.ART.01 GS1.ART.02 GS1.ART.03 GS1.ART.04 GS1.ART.05 GS1.ART.10 GS1.ART.12 PRE.AHM.01 PRE.AHM.02")
anchor(PS, "Empires and how they governed", "What did the Mauryas, Cholas and Mughals know about running a state?",
       ["Excavations", "Heritage debates"], [],
       "PRE.AHM.03 PRE.AHM.04 PRE.AHM.05 PRE.AHM.06 PRE.AHM.07 PRE.AHM.08 PSIR1.A.09 GS1.ART.09")
anchor(PS, "Performing arts and living traditions", "Why do classical arts survive in a smartphone age?",
       ["Sangeet Natak awards", "GI tags", "UNESCO intangible heritage list"], [12],
       "GS1.ART.06 GS1.ART.07 GS1.ART.08 GS1.ART.12 GS1.ART.13 PRE.CUR.03")
anchor(PS, "Revolutions that made the modern world", "Where do our ideas of liberty and equality come from?",
       ["Constitutional anniversaries worldwide"], [7],
       "GS1.WH.02 GS1.WH.03 GS1.WH.06 GS1.WH.08 PSIR1.A.08 PSIR1.A.11 PSIR1.A.02 ESSAY.TH.04")
anchor(PS, "World wars and the Cold War", "How did two wars and a long standoff shape today's order?",
       ["War anniversaries", "Arms control news"], [],
       "GS1.WH.05 GS1.WH.07 PSIR2.A.07 PSIR2.A.08 PSIR2.A.09 GS1.POST.02 PSIR2.A.05 GS2.IR.05 PRE.CUR.04")
anchor(PS, "Since 1947: building a nation", "How did a divided, poor country hold together?",
       ["Independence Day", "Anniversaries of the Emergency (25 Jun)"], [6, 8],
       "GS1.POST.01 GS1.POST.02 GS1.POST.04 GS1.MOD.12 PSIR1.B.10 PSIR1.B.12")

anchor(MV, "Justice and fairness", "What do we owe each other?",
       ["Inequality reports", "Judgments on equality"], [],
       "PSIR1.A.03 PSIR1.A.04 GS4.ETH.01 GS4.ETH.02 GS4.ETH.09 ESSAY.TH.02 GS2.GOV.03 CSAT.SK.01")
anchor(MV, "Power, legitimacy and the state", "Why do people obey?",
       ["Protests and crackdowns worldwide"], [],
       "PSIR1.A.01 PSIR1.A.02 PSIR1.A.07 PSIR2.A.02 PSIR2.A.01 GS4.ETH.17 ESSAY.TH.02 CSAT.SK.01")
anchor(MV, "Democracy under stress", "Is democracy the best system, or only the least bad?",
       ["Democracy indices", "Elections worldwide"], [],
       "PSIR1.A.06 PSIR2.A.03 PSIR2.A.13 GS2.STR.11 PSIR1.B.12 ESSAY.TH.04 CSAT.SK.01")
anchor(MV, "Emotional intelligence and leadership", "What makes people follow a leader?",
       ["Leadership stories in the news"], [],
       "GS4.ETH.08 GS4.ETH.05 GS4.ETH.06 GS4.ETH.03 ESSAY.TH.09 CSAT.SK.02")
anchor(MV, "Globalisation and culture", "Is the world becoming one culture?",
       ["Cultural exports", "Protectionism"], [],
       "GS1.SOC.06 GS1.SOC.12 PSIR2.A.04 GS3.ECO.10 ESSAY.TH.08 CSAT.SK.01")
anchor(MV, "Conscience and the rulebook", "When the rule and your conscience disagree, which wins?",
       ["Whistleblower cases", "Officer transfers in the news"], [],
       "GS4.ETH.12 GS4.ETH.11 GS4.ETH.10 GS4.ETH.14 GS4.ETH.01 PSIR1.A.11 ESSAY.TH.02")


# ---------------------------------------------------------------- build
def build():
    topics, order = {}, []
    sections_out = []
    for paper, sec, heading, r1, r2, items in SECTIONS:
        sec_ids = []
        for i, it in enumerate(items, 1):
            tid = f"{paper}.{sec}.{i:02d}"
            papers = [paper] + [p for p in it["also"] if p != paper]
            topics[tid] = {
                "id": tid,
                "paper": paper,
                "section": sec,
                "title": it["title"],
                "serves": papers,
                "optional": PAPERS[paper].get("optional"),
                "entry_ring": it["ring"],
                "rings": {
                    "1": r1 + it["r1"] if it["ring"] <= 1 else [],
                    "2": r2 + it["r2"],
                    "3": R3[paper],
                    "4": R4[paper],
                },
                "pyq": it["pyq"],
                "depth": it["depth"],
                "track": it["track"],
                "anchors": [],
            }
            order.append(tid)
            sec_ids.append(tid)
        sections_out.append({"paper": paper, "code": sec, "heading": heading, "topics": sec_ids})

    errors = []
    anchors_out = []
    for i, a in enumerate(A, 1):
        aid = f"A{i:02d}"
        seen = set()
        for tid in a["topics"]:
            if tid not in topics:
                errors.append(f"{aid} {a['title']}: unknown topic {tid}")
                continue
            if tid in seen:
                errors.append(f"{aid}: duplicate {tid}")
            seen.add(tid)
            topics[tid]["anchors"].append(aid)
        fan = defaultdict(list)
        for tid in a["topics"]:
            if tid in topics:
                fan[topics[tid]["paper"]].append(tid)
        reach = sorted({p for tid in a["topics"] if tid in topics for p in topics[tid]["serves"]},
                       key=list(PAPERS).index)
        anchors_out.append({"id": aid, "cluster": a["cluster"], "title": a["title"], "question": a["question"],
                            "ca_triggers": a["triggers"], "best_months": a["months"],
                            "topics": a["topics"], "by_paper": dict(fan), "papers_reached": reach})
    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)

    # coverage status for each topic
    for tid in order:
        tp = topics[tid]
        if tp["anchors"]:
            tp["coverage"] = "anchor"
        elif tp["track"] == "drill":
            tp["coverage"] = "drill"
        elif tp["depth"]:
            tp["coverage"] = "depth_slot"
        else:
            tp["coverage"] = "gap_sweep"

    # ---------------- NCERT links
    for tid, refs in ncert.LINKS.items():
        if tid not in topics:
            errors.append(f"NCERT link for unknown topic {tid}")
            continue
        out = []
        for ref in refs:
            book, ch = ref.split(":", 1)
            if book not in ncert.BOOKS:
                errors.append(f"{tid}: unknown NCERT book {book}")
                continue
            chapters = ncert.BOOKS[book][3]
            if chapters is not None and ch not in chapters:
                errors.append(f"{tid}: '{ch}' is not a chapter of {book}")
                continue
            out.append({"book": book, "chapter": ch})
        topics[tid]["ncert"] = out
    for tid in order:
        topics[tid].setdefault("ncert", [])
    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)

    key = lambda r: f"{r['book']}:{r['chapter']}"
    chapter_topics = defaultdict(list)
    for tid in order:
        for r in topics[tid]["ncert"]:
            chapter_topics[key(r)].append(tid)
    book_order = list(ncert.BOOKS)
    for a in anchors_out:
        c = Counter(key(r) for tid in a["topics"] for r in topics[tid]["ncert"])
        cls_rank = {"XII": 0, "XI": 0, "X": 1, "IX": 1, "VIII": 2, "VII": 2, "VI": 2}
        ranked = sorted(c, key=lambda k: (-c[k], ncert.BOOKS[k.split(":")[0]][3] is None,
                                          cls_rank.get(ncert.BOOKS[k.split(":")[0]][0], 3), book_order.index(k.split(":")[0])))
        a["ncert_all"] = ranked
        a["ncert_daily"] = [k for k in ranked if ncert.BOOKS[k.split(":")[0]][3] is not None][:ncert.DAILY_MAX_CHAPTERS]
    anchored_ch = {k for a in anchors_out for k in a["ncert_all"]}
    daily_ch = {k for a in anchors_out for k in a["ncert_daily"]}
    shelf = []
    for b, (cls, subj, title, chapters) in ncert.BOOKS.items():
        items = chapters if chapters is not None else sorted({k.split(":", 1)[1] for k in chapter_topics if k.startswith(b + ":")})
        rows = []
        for ch in items:
            k = f"{b}:{ch}"
            state = ("daily" if k in daily_ch else "anchor" if k in anchored_ch
                     else "linked" if chapter_topics.get(k) else "reread_only")
            rows.append({"chapter": ch, "topics": chapter_topics.get(k, []), "state": state})
        shelf.append({"id": b, "class": cls, "subject": subj, "title": title, "old": chapters is None, "chapters": rows})
    all_ch = [c for b in shelf if not b["old"] for c in b["chapters"]]
    ncert_stats = {
        "books": sum(1 for b in shelf if not b["old"]),
        "old_books": sum(1 for b in shelf if b["old"]),
        "chapters": len(all_ch),
        "chapters_linked": sum(1 for c in all_ch if c["topics"]),
        "chapters_on_anchor_days": sum(1 for c in all_ch if c["state"] in ("daily", "anchor")),
        "chapters_in_daily_reread": sum(1 for c in all_ch if c["state"] == "daily"),
        "chapters_reread_rounds_only": sum(1 for c in all_ch if c["state"] in ("linked", "reread_only")),
        "topics_with_ncert": sum(1 for t in order if topics[t]["ncert"]),
        "cards_estimate": [len(all_ch) * ncert.CARDS_PER_CHAPTER[0], len(all_ch) * ncert.CARDS_PER_CHAPTER[1]],
    }
    revision = {
        "daily": {"minutes": ncert.DAILY_MINUTES, "max_chapters": ncert.DAILY_MAX_CHAPTERS,
                  "what": "Before the anchor session, reread the anchor's top NCERT chapters (anchor.ncert_daily): "
                          "in full on the first round, then headings, boxes, maps and your margin notes."},
        "cards": {"per_chapter": list(ncert.CARDS_PER_CHAPTER),
                  "what": "On the first read of a chapter, make fact cards (one fact, date, map or definition each), "
                          "tagged with book, chapter and topic IDs. They join the spaced-repetition deck in the Today hub. "
                          "A wrong answer in any quiz or PYQ that an NCERT line would have answered becomes a new card."},
        "plan": ncert.plan(len(anchors_out)),
    }

    depth_queue = sorted([t for t in order if topics[t]["depth"]],
                         key=lambda t: (topics[t]["entry_ring"], "HML".index(topics[t]["pyq"]), order.index(t)))
    gap = [t for t in order if topics[t]["coverage"] == "gap_sweep"]
    drill = [t for t in order if topics[t]["coverage"] == "drill"]
    depth_only = [t for t in order if topics[t]["coverage"] == "depth_slot"]

    per_paper = {}
    for p in PAPERS:
        ids = [t for t in order if topics[t]["paper"] == p]
        per_paper[p] = {
            "topics": len(ids),
            "anchored": sum(1 for t in ids if topics[t]["coverage"] == "anchor"),
            "depth_slot": sum(1 for t in ids if topics[t]["coverage"] == "depth_slot"),
            "drill": sum(1 for t in ids if topics[t]["coverage"] == "drill"),
            "gap_sweep": sum(1 for t in ids if topics[t]["coverage"] == "gap_sweep"),
            "depth_flagged": sum(1 for t in ids if topics[t]["depth"]),
            "pyq_high": sum(1 for t in ids if topics[t]["pyq"] == "H"),
        }

    data = {
        "meta": {
            "name": "UPSC CSE concentric syllabus map",
            "version": VERSION,
            "built_for": "CSE 2028, single attempt; Optionals PSIR and Statistics until the lock-in on 25 Jan 2028",
            "source": {
                "document": "UPSC Examination Notice No. 05/2026-CSE (4 Feb 2026), Appendix I, Section III",
                "url": "https://www.upsc.gov.in/uploads/2026/05/Civil-Services-Preliminary-Examination-2026-Notice-E.pdf",
                "note": "Topic titles paraphrase the official lines and split them into study-sized units. Re-check against the CSE 2028 notice (expected Jan 2028).",
            },
            "rings": RINGS,
            "ring_gate": RING_GATE,
            "pyq_scale": PYQ_SCALE,
            "pyq_note": "PYQ relevance is an estimate from the pattern of past papers, not a count. Replace with counts once PYQs are tagged.",
            "depth": "true = the topic also needs a dedicated depth slot (dense theory, derivations, or a concept many others build on); anchors alone won't carry it.",
            "track": "anchor = learned through anchor days; drill = a skill built by regular practice (CSAT quant and reasoning, essay craft, ethics case studies).",
            "coverage": {
                "anchor": "linked to at least one anchor theme",
                "depth_slot": "no anchor; taught only in the depth slot",
                "drill": "no anchor; built by practice drills",
                "gap_sweep": "no anchor, no depth slot, no drill: the weekly gap sweep must pick it up",
            },
        },
        "papers": [{"id": p, **v} for p, v in PAPERS.items()],
        "sections": sections_out,
        "topics": [topics[t] for t in order],
        "anchors": anchors_out,
        "depth_queue": depth_queue,
        "gap_sweep": gap,
        "drill": drill,
        "ncert": {"books": shelf, "revision": revision, "stats": ncert_stats,
                  "note": "Chapters are named by title because numbers shift between editions. Titles follow the pre-2023 "
                          "editions most UPSC booklists use; in the rationalised editions read the nearest chapter. "
                          "Old NCERTs are listed by reading note."},
        "stats": {
            "topics": len(order),
            "anchors": len(anchors_out),
            "anchored": sum(1 for t in order if topics[t]["coverage"] == "anchor"),
            "depth_slot_only": len(depth_only),
            "drill_only": len(drill),
            "gap_sweep": len(gap),
            "depth_flagged": len(depth_queue),
            "per_paper": per_paper,
            "ncert": ncert_stats,
        },
    }
    return data


def write_markdown(d):
    T = {t["id"]: t for t in d["topics"]}
    BK = {b["id"]: b["title"] for b in d["ncert"]["books"]}
    s = d["stats"]
    L = []
    w = L.append
    w("# Syllabus map for concentric learning\n")
    w("<!-- Generated by syllabus/build_map.py. Edit that file, not this one. -->\n")
    w("This is the map the study materials are built from. It breaks the official UPSC CSE syllabus into small topics, "
      "gives each one its four rings of sources, and ties them together with anchor themes: one theme a day that fans out "
      "across every paper you write.\n")
    w(f"Source: {d['meta']['source']['document']} ([PDF]({d['meta']['source']['url']})). "
      "Topic titles paraphrase the official lines and split them into study-sized units. "
      "Re-check against the CSE 2028 notice when it comes out (expected January 2028).\n")
    w("Audit (9 Dec 2026): checked line by line against the GS topic list (GS I topics 1-12, GS II 1-20, GS III 1-20, "
      "GS IV 1-8), the Prelims and CSAT lines, and the full PSIR and Statistics syllabus text. Every line maps to at least one topic.\n")
    w("Machine-readable version: [syllabus/syllabus-map.json](../syllabus/syllabus-map.json).\n")
    w("## At a glance\n")
    w(f"- **{s['topics']} topics** across {len(d['papers'])} papers (Prelims GS, CSAT, Mains Papers A and B, Essay, GS1-4, PSIR 1-2, Statistics 1-2)")
    w(f"- **{s['anchors']} anchor themes**, each fanning out to an average of "
      f"{sum(len(a['papers_reached']) for a in d['anchors'])/s['anchors']:.1f} papers")
    w(f"- **{s['anchored']} topics ({100*s['anchored']/s['topics']:.0f}%) are reached by at least one anchor**")
    w(f"- {s['depth_flagged']} topics are flagged for the depth slot; {s['depth_slot_only']} of them are reached only there")
    w(f"- {s['drill_only']} topics are skills built by drills (CSAT quant and reasoning, essay craft, ethics case studies)")
    w(f"- **{s['gap_sweep']} topics are left for the weekly gap sweep**, listed below\n")
    w("## How the pieces fit\n")
    w("| Piece | What it does |\n| --- | --- |")
    w("| Topic | The smallest unit you study and tick off. ID pattern: `PAPER.SECTION.NN`, e.g. `GS2.CON.03` is Fundamental Rights. |")
    w("| Rings | Every topic is studied four times, each deeper: " + ", ".join(f"**{r['name']}** ({r['what']})" for r in d['meta']['rings']) +
      f". A ring opens when the ring inside is {int(d['meta']['ring_gate']*100)}% done. |")
    w("| Entry ring | Where a topic starts. Most start at Foundation; some advanced Statistics topics have no NCERT base and start at Core. |")
    w("| PYQ relevance | H, M or L: how often the topic has been asked. An estimate from past papers until PYQs are tagged by topic. |")
    w("| Depth flag | The topic is dense enough to need its own depth slot (theory, derivations, or a base many other topics build on). |")
    w("| Anchor | One day's theme (the monsoon, an RBI rate decision, the Census). It links topics in many papers, so one idea is seen from every angle. Each pass through the anchor cycle happens at your current ring. |")
    w("| Gap sweep | Topics no anchor reaches. The weekly sweep covers them so nothing is missed. |\n")
    n = s["anchors"]
    w(f"**Pace.** At one anchor per study day, six days a week, one pass through all {n} anchors takes about {n/6:.0f} weeks. "
      f"Four passes, one per ring, take about {4*n/6:.0f} weeks: from December 2026 that ends around late 2027, "
      "leaving the months before Prelims 2028 for revision, mocks and the Optional test phase.\n")
    w("## Coverage by paper\n")
    w("| Paper | Topics | Anchored | Depth slot only | Drill | Gap sweep | Depth flagged | PYQ high |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    for p in d["papers"]:
        c = s["per_paper"][p["id"]]
        w(f"| {p['name']} | {c['topics']} | {c['anchored']} | {c['depth_slot']} | {c['drill']} | {c['gap_sweep']} | {c['depth_flagged']} | {c['pyq_high']} |")
    w("")
    w("## Anchor themes\n")
    cur = None
    for a in d["anchors"]:
        if a["cluster"] != cur:
            cur = a["cluster"]
            w(f"### {cur}\n")
        months = ""
        if a["best_months"]:
            import calendar
            months = " Best in: " + ", ".join(calendar.month_abbr[m] for m in a["best_months"]) + "."
        w(f"**{a['id']} {a['title']}.** _{a['question']}_ Reaches {', '.join(a['papers_reached'])}.{months}\n")
        for p, ids in a["by_paper"].items():
            w(f"- {p}: " + "; ".join(f"`{i}` {T[i]['title']}" for i in ids))
        if a["ncert_daily"]:
            w("- NCERT reread: " + "; ".join(f"{BK[k.split(':')[0]]}, _{k.split(':', 1)[1]}_" for k in a["ncert_daily"]))
        w(f"- News hooks: {'; '.join(a['ca_triggers'])}\n")
    N = d["ncert"]
    ns = N["stats"]
    w("## NCERT revision track\n")
    w("NCERT is the Foundation ring, and it is also the base most Prelims questions stand on, so it gets its own revision track "
      "instead of being read once and left behind.\n")
    w(f"- **Shelf:** {ns['books']} NCERT books from Class 6 to 12 ({ns['chapters']} chapters) plus {ns['old_books']} old NCERTs. "
      f"{ns['chapters_linked']} chapters are linked to topics; {ns['topics_with_ncert']} of {s['topics']} topics have at least one NCERT chapter.")
    w(f"- **Daily reread ({N['revision']['daily']['minutes']} minutes):** {N['revision']['daily']['what']} "
      f"{ns['chapters_in_daily_reread']} chapters come up this way; {ns['chapters_on_anchor_days']} are touched on anchor days in all.")
    w(f"- **Fact cards:** {N['revision']['cards']['what']} About {ns['cards_estimate'][0]}-{ns['cards_estimate'][1]} cards for the whole shelf.")
    w(f"- **Full reread rounds:** {ns['chapters_reread_rounds_only']} chapters never come up on an anchor day; the reread weeks and the final passes cover them.\n")
    w("| Round | Dates | What happens |\n| --- | --- | --- |")
    import datetime as _dt
    fmt = lambda x: _dt.date.fromisoformat(x).strftime("%-d %b %Y")
    for r in N["revision"]["plan"]["rounds"]:
        w(f"| {r['name']} | {fmt(r['start'])} to {fmt(r['end'])} | {r['what']} |")
    w(f"\nPrelims 2028 date is an estimate ({fmt(N['revision']['plan']['prelims_estimate'])}); move the last two rows when UPSC publishes the calendar.\n")
    w("### The shelf\n")
    w("Each chapter, and the topics it feeds. **Daily** = in some anchor's daily reread; anchor = read on an anchor day; "
      "rounds = only in the reread weeks and final passes.\n")
    for b in N["books"]:
        w(f"**{b['title']}** (Class {b['class']}, {b['subject']})\n")
        for c in b["chapters"]:
            tag = {"daily": "**daily**", "anchor": "anchor", "linked": "rounds", "reread_only": "rounds"}[c["state"]]
            w(f"- {c['chapter']}: {tag}" + (f" · {', '.join(c['topics'])}" if c["topics"] else ""))
        w("")
    w(f"_{N['note']}_\n")
    w("## Weekly gap sweep\n")
    w("No anchor reaches these. The Sunday sweep picks them up, so the coverage map has no blind spots.\n")
    for i in d["gap_sweep"]:
        w(f"- `{i}` {T[i]['title']} (PYQ {T[i]['pyq']})")
    w("")
    w("## Depth queue\n")
    w("Topics flagged for the depth slot, in suggested order: lower entry ring first, then higher PYQ weight. "
      "Items marked (anchor too) also appear on anchor days, which give context; the depth slot gives the rigour.\n")
    for i in d["depth_queue"]:
        tag = " (anchor too)" if T[i]["anchors"] else ""
        w(f"- `{i}` {T[i]['title']} (ring {T[i]['entry_ring']}, PYQ {T[i]['pyq']}){tag}")
    w("")
    w("## Drills\n")
    w("Skills that grow by steady practice rather than by theme days.\n")
    for i in d["drill"]:
        w(f"- `{i}` {T[i]['title']}")
    w("")
    w("## All topics\n")
    for sec in d["sections"]:
        w(f"### {sec['paper']} · {sec['heading']}\n")
        first = T[sec["topics"][0]]
        w(f"Foundation: {'; '.join(first['rings']['1']) or 'starts at Core'}. Core: {'; '.join(first['rings']['2'])}.\n")
        w("| ID | Topic | Ring | PYQ | Depth | NCERT | Anchors |\n| --- | --- | :-: | :-: | :-: | :-: | --- |")
        for i in sec["topics"]:
            tp = T[i]
            anc = ", ".join(tp["anchors"]) or {"drill": "drill", "depth_slot": "depth slot", "gap_sweep": "**gap sweep**"}[tp["coverage"]]
            w(f"| `{i}` | {tp['title']} | {tp['entry_ring']} | {tp['pyq']} | {'yes' if tp['depth'] else ''} | {len(tp['ncert']) or ''} | {anc} |")
        w("")
    w("## Editing the map\n")
    w("Change `syllabus/build_map.py`, then run `python3 syllabus/build_map.py`. It rebuilds the JSON and this page, "
      "and stops with an error if an anchor points at a topic that doesn't exist.")
    return "\n".join(L) + "\n"


SHORT = {"PRE": "Prelims GS", "CSAT": "CSAT", "LANG": "Telugu (A)", "ENG": "Paper B", "ESSAY": "Essay", "GS1": "GS 1", "GS2": "GS 2", "GS3": "GS 3",
         "GS4": "GS 4", "PSIR1": "PSIR 1", "PSIR2": "PSIR 2", "STAT1": "Stats 1", "STAT2": "Stats 2"}


def compact(d):
    """Small form of the map, embedded in the visual overview page."""
    secs = {(s[0], s[1]): s for s in SECTIONS}
    extra = {}
    for paper, sec, _h, _r1, _r2, items in SECTIONS:
        for i, it in enumerate(items, 1):
            extra[f"{paper}.{sec}.{i:02d}"] = (it["r1"], it["r2"])
    rows = []
    for t in d["topics"]:
        x1, x2 = extra[t["id"]]
        r = [t["id"], t["title"], t["pyq"], t["depth"], t["entry_ring"], t["track"], t["coverage"], t["anchors"], t["serves"]]
        if x1 or x2:
            r += [x1, x2]
        rows.append(r)
    return {
        "v": d["meta"]["version"], "src": d["meta"]["source"], "rings": d["meta"]["rings"],
        "p": [{"id": p["id"], "name": p["name"], "short": SHORT[p["id"]], "opt": p.get("optional")} for p in d["papers"]],
        "s": [{"p": p, "c": c, "h": h, "r1": r1, "r2": r2} for (p, c), (_, _, h, r1, r2, _) in secs.items()],
        "t": rows,
        "a": [{"id": a["id"], "c": a["cluster"], "ti": a["title"], "q": a["question"], "tr": a["ca_triggers"],
               "m": a["best_months"], "t": a["topics"], "r": a["papers_reached"], "nd": a["ncert_daily"], "na": a["ncert_all"]} for a in d["anchors"]],
        "nb": [{"id": b["id"], "cl": b["class"], "su": b["subject"], "ti": b["title"], "old": b["old"],
                "ch": [[c["chapter"], c["state"], c["topics"]] for c in b["chapters"]]} for b in d["ncert"]["books"]],
        "nr": d["ncert"]["revision"], "ns": d["ncert"]["stats"],
        "tn": {t["id"]: [f"{r['book']}:{r['chapter']}" for r in t["ncert"]] for t in d["topics"] if t["ncert"]},
        "gap": d["gap_sweep"], "dq": d["depth_queue"], "r3": R3, "r4": R4,
        "st": {k: v for k, v in d["stats"].items() if k != "per_paper"},
    }


def inject_page(d):
    page = ROOT / "prototype" / "screens" / "syllabus-map.html"
    if not page.exists():
        return
    html = page.read_text()
    start = '<script id="map-data" type="application/json">'
    i = html.index(start) + len(start)
    j = html.index("</script>", i)
    blob = json.dumps(compact(d), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    page.write_text(html[:i] + blob + html[j:])


if __name__ == "__main__":
    d = build()
    inject_page(d)
    (ROOT / "syllabus" / "syllabus-map.json").write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n")
    (ROOT / "docs" / "syllabus-map.md").write_text(write_markdown(d))
    s = d["stats"]
    print(f"{s['topics']} topics, {s['anchors']} anchors, {s['anchored']} anchored, "
          f"{s['depth_slot_only']} depth-only, {s['drill_only']} drill, {s['gap_sweep']} gap sweep")
    for p, c in s["per_paper"].items():
        print(f"  {p:6} {c}")
    if d["gap_sweep"]:
        print("gap sweep:", " ".join(d["gap_sweep"]))
