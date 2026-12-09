"""NCERT catalogue, topic-to-chapter links and the NCERT revision plan.

Imported by build_map.py. Chapters are named by title, not number, because
chapter numbers shift between editions (the 2023 rationalised books dropped
or merged some chapters). Titles follow the pre-2023 editions that most UPSC
booklists use; where a newer edition renamed or dropped a chapter, read the
nearest one.

Old NCERTs (RS Sharma, Satish Chandra, Bipan Chandra) are listed as whole
books with a reading note instead of chapter titles.
"""
import datetime as dt

BOOKS = {
    # ---------------- History
    "H6": ("VI", "History", "Our Pasts I", [
        "What, Where, How and When?", "From Hunting-Gathering to Growing Food", "In the Earliest Cities",
        "What Books and Burials Tell Us", "Kingdoms, Kings and an Early Republic", "New Questions and Ideas",
        "Ashoka, the Emperor Who Gave Up War", "Vital Villages, Thriving Towns", "Traders, Kings and Pilgrims",
        "New Empires and Kingdoms", "Buildings, Paintings and Books"]),
    "H7": ("VII", "History", "Our Pasts II", [
        "Tracing Changes Through a Thousand Years", "New Kings and Kingdoms", "The Delhi Sultans", "The Mughal Empire",
        "Rulers and Buildings", "Towns, Traders and Craftspersons", "Tribes, Nomads and Settled Communities",
        "Devotional Paths to the Divine", "The Making of Regional Cultures", "Eighteenth-Century Political Formations"]),
    "H8": ("VIII", "History", "Our Pasts III", [
        "How, When and Where", "From Trade to Territory", "Ruling the Countryside",
        "Tribals, Dikus and the Vision of a Golden Age", "When People Rebel: 1857 and After",
        "Weavers, Iron Smelters and Factory Owners", 'Civilising the "Native", Educating the Nation',
        "Women, Caste and Reform", "The Changing World of Visual Arts",
        "The Making of the National Movement: 1870s-1947", "India After Independence"]),
    "H9": ("IX", "History", "India and the Contemporary World I", [
        "The French Revolution", "Socialism in Europe and the Russian Revolution", "Nazism and the Rise of Hitler",
        "Forest Society and Colonialism", "Pastoralists in the Modern World"]),
    "H10": ("X", "History", "India and the Contemporary World II", [
        "The Rise of Nationalism in Europe", "Nationalism in India", "The Making of a Global World",
        "The Age of Industrialisation", "Print Culture and the Modern World"]),
    "H11": ("XI", "History", "Themes in World History", [
        "From the Beginning of Time", "Writing and City Life", "An Empire Across Three Continents",
        "The Central Islamic Lands", "Nomadic Empires", "The Three Orders", "Changing Cultural Traditions",
        "Confrontation of Cultures", "The Industrial Revolution", "Displacing Indigenous Peoples",
        "Paths to Modernisation"]),
    "H12": ("XII", "History", "Themes in Indian History I-III", [
        "Bricks, Beads and Bones", "Kings, Farmers and Towns", "Kinship, Caste and Class",
        "Thinkers, Beliefs and Buildings", "Through the Eyes of Travellers", "Bhakti-Sufi Traditions",
        "An Imperial Capital: Vijayanagara", "Peasants, Zamindars and the State", "Kings and Chronicles",
        "Colonialism and the Countryside", "Rebels and the Raj", "Colonial Cities",
        "Mahatma Gandhi and the Nationalist Movement", "Understanding Partition", "Framing the Constitution"]),
    "ORS": ("old XI", "History", "Ancient India (RS Sharma, old NCERT)", None),
    "OSC": ("old XI", "History", "Medieval India (Satish Chandra, old NCERT)", None),
    "OBC": ("old XII", "History", "Modern India (Bipan Chandra, old NCERT)", None),
    # ---------------- Art and culture
    "A11": ("XI", "Fine Arts", "An Introduction to Indian Art Part I", [
        "Prehistoric Rock Paintings", "Arts of the Indus Valley", "Arts of the Mauryan Period",
        "Post-Mauryan Trends in Indian Art and Architecture", "Later Mural Traditions",
        "Temple Architecture and Sculpture", "Indian Bronze Sculpture", "Some Aspects of Indo-Islamic Architecture"]),
    "A12": ("XII", "Fine Arts", "An Introduction to Indian Art Part II", [
        "The Manuscript Painting Tradition", "The Rajasthani Schools of Painting", "The Pahari Schools of Painting",
        "The Mughal School of Painting", "The Deccani Schools of Painting", "The Bengal School and Cultural Nationalism",
        "The Modern Indian Art", "Living Art Traditions of India"]),
    # ---------------- Geography
    "G6": ("VI", "Geography", "The Earth: Our Habitat", [
        "The Earth in the Solar System", "Globe: Latitudes and Longitudes", "Motions of the Earth", "Maps",
        "Major Domains of the Earth", "Major Landforms of the Earth", "Our Country: India",
        "India: Climate, Vegetation and Wildlife"]),
    "G7": ("VII", "Geography", "Our Environment", [
        "Environment", "Inside Our Earth", "Our Changing Earth", "Air", "Water", "Natural Vegetation and Wildlife",
        "Human Environment: Settlement, Transport and Communication"]),
    "G8": ("VIII", "Geography", "Resources and Development", [
        "Resources", "Land, Soil, Water, Natural Vegetation and Wildlife Resources", "Mineral and Power Resources",
        "Agriculture", "Industries", "Human Resources"]),
    "G9": ("IX", "Geography", "Contemporary India I", [
        "India: Size and Location", "Physical Features of India", "Drainage", "Climate",
        "Natural Vegetation and Wildlife", "Population"]),
    "G10": ("X", "Geography", "Contemporary India II", [
        "Resources and Development", "Forest and Wildlife Resources", "Water Resources", "Agriculture",
        "Minerals and Energy Resources", "Manufacturing Industries", "Lifelines of National Economy"]),
    "G11P": ("XI", "Geography", "Fundamentals of Physical Geography", [
        "Geography as a Discipline", "The Origin and Evolution of the Earth", "Interior of the Earth",
        "Distribution of Oceans and Continents", "Minerals and Rocks", "Geomorphic Processes",
        "Landforms and their Evolution", "Composition and Structure of Atmosphere",
        "Solar Radiation, Heat Balance and Temperature", "Atmospheric Circulation and Weather Systems",
        "Water in the Atmosphere", "World Climate and Climate Change", "Water (Oceans)",
        "Movements of Ocean Water", "Life on the Earth", "Biodiversity and Conservation"]),
    "G11I": ("XI", "Geography", "India: Physical Environment", [
        "India: Location", "Structure and Physiography", "Drainage System", "Climate", "Natural Vegetation",
        "Soils", "Natural Hazards and Disasters"]),
    "G12H": ("XII", "Geography", "Fundamentals of Human Geography", [
        "Human Geography: Nature and Scope", "The World Population: Distribution, Density and Growth",
        "Population Composition", "Human Development", "Primary Activities", "Secondary Activities",
        "Tertiary and Quaternary Activities", "Transport and Communication", "International Trade",
        "Human Settlements"]),
    "G12I": ("XII", "Geography", "India: People and Economy", [
        "Population: Distribution, Density, Growth and Composition", "Migration: Types, Causes and Consequences",
        "Human Development", "Human Settlements", "Land Resources and Agriculture", "Water Resources",
        "Mineral and Energy Resources", "Manufacturing Industries",
        "Planning and Sustainable Development in Indian Context", "Transport and Communication",
        "International Trade", "Geographical Perspective on Selected Issues and Problems"]),
    # ---------------- Polity
    "P8": ("VIII", "Polity", "Social and Political Life III", [
        "The Indian Constitution", "Understanding Secularism", "Why Do We Need a Parliament?", "Understanding Laws",
        "Judiciary", "Understanding Our Criminal Justice System", "Understanding Marginalisation",
        "Confronting Marginalisation", "Public Facilities", "Law and Social Justice"]),
    "P9": ("IX", "Polity", "Democratic Politics I", [
        "What is Democracy? Why Democracy?", "Constitutional Design", "Electoral Politics", "Working of Institutions",
        "Democratic Rights"]),
    "P10": ("X", "Polity", "Democratic Politics II", [
        "Power Sharing", "Federalism", "Gender, Religion and Caste", "Political Parties", "Outcomes of Democracy"]),
    "P11C": ("XI", "Polity", "Indian Constitution at Work", [
        "Constitution: Why and How?", "Rights in the Indian Constitution", "Election and Representation",
        "Executive", "Legislature", "Judiciary", "Federalism", "Local Governments",
        "Constitution as a Living Document", "The Philosophy of the Constitution"]),
    "P11T": ("XI", "Polity", "Political Theory", [
        "Political Theory: An Introduction", "Freedom", "Equality", "Social Justice", "Rights", "Citizenship",
        "Nationalism", "Secularism", "Peace", "Development"]),
    "P12W": ("XII", "Polity", "Contemporary World Politics", [
        "The Cold War Era", "The End of Bipolarity", "US Hegemony in World Politics", "Alternative Centres of Power",
        "Contemporary South Asia", "International Organisations", "Security in the Contemporary World",
        "Environment and Natural Resources", "Globalisation"]),
    "P12I": ("XII", "Polity", "Politics in India since Independence", [
        "Challenges of Nation Building", "Era of One-Party Dominance", "Politics of Planned Development",
        "India's External Relations", "Challenges to and Restoration of the Congress System",
        "The Crisis of Democratic Order", "Rise of Popular Movements", "Regional Aspirations",
        "Recent Developments in Indian Politics"]),
    # ---------------- Economy and statistics
    "E9": ("IX", "Economy", "Economics", [
        "The Story of Village Palampur", "People as Resource", "Poverty as a Challenge", "Food Security in India"]),
    "E10": ("X", "Economy", "Understanding Economic Development", [
        "Development", "Sectors of the Indian Economy", "Money and Credit", "Globalisation and the Indian Economy",
        "Consumer Rights"]),
    "E11": ("XI", "Economy", "Indian Economic Development", [
        "Indian Economy on the Eve of Independence", "Indian Economy 1950-1990",
        "Liberalisation, Privatisation and Globalisation: An Appraisal", "Poverty",
        "Human Capital Formation in India", "Rural Development", "Employment: Growth, Informalisation and Other Issues",
        "Infrastructure", "Environment and Sustainable Development",
        "Comparative Development Experiences of India and its Neighbours"]),
    "E12": ("XII", "Economy", "Introductory Macroeconomics", [
        "Introduction", "National Income Accounting", "Money and Banking", "Determination of Income and Employment",
        "Government Budget and the Economy", "Open Economy Macroeconomics"]),
    "S11": ("XI", "Economy", "Statistics for Economics", [
        "Introduction", "Collection of Data", "Organisation of Data", "Presentation of Data",
        "Measures of Central Tendency", "Measures of Dispersion", "Correlation", "Index Numbers",
        "Use of Statistical Tools"]),
    # ---------------- Society
    "SO12A": ("XII", "Society", "Indian Society", [
        "Introducing Indian Society", "The Demographic Structure of the Indian Society",
        "Social Institutions: Continuity and Change", "The Market as a Social Institution",
        "Patterns of Social Inequality and Exclusion", "The Challenges of Cultural Diversity"]),
    "SO12B": ("XII", "Society", "Social Change and Development in India", [
        "Structural Change", "Cultural Change", "The Story of Indian Democracy",
        "Change and Development in Rural Society", "Change and Development in Industrial Society",
        "Globalisation and Social Change", "Mass Media and Communications", "Social Movements"]),
    # ---------------- Science and maths
    "SC8": ("VIII", "Science", "Science", [
        "Crop Production and Management", "Microorganisms: Friend and Foe", "Synthetic Fibres and Plastics",
        "Coal and Petroleum", "Combustion and Flame", "Conservation of Plants and Animals",
        "Some Natural Phenomena", "Stars and the Solar System", "Pollution of Air and Water"]),
    "SC9": ("IX", "Science", "Science", [
        "Matter in Our Surroundings", "Atoms and Molecules", "Gravitation", "Sound", "Why Do We Fall Ill?",
        "Natural Resources", "Improvement in Food Resources"]),
    "SC10": ("X", "Science", "Science", [
        "Acids, Bases and Salts", "Carbon and its Compounds", "Life Processes", "Heredity and Evolution",
        "Light: Reflection and Refraction", "Electricity", "Magnetic Effects of Electric Current",
        "Sources of Energy", "Our Environment", "Management of Natural Resources"]),
    "B12": ("XII", "Science", "Biology", [
        "Principles of Inheritance and Variation", "Evolution", "Human Health and Disease",
        "Strategies for Enhancement in Food Production", "Microbes in Human Welfare",
        "Biotechnology: Principles and Processes", "Biotechnology and its Applications", "Organisms and Populations",
        "Ecosystem", "Biodiversity and Conservation", "Environmental Issues"]),
    "M11": ("XI", "Maths", "Mathematics", ["Permutations and Combinations", "Statistics", "Probability"]),
    "M12": ("XII", "Maths", "Mathematics", ["Matrices", "Linear Programming", "Probability"]),
}

# topic id -> list of "BOOK:Chapter title" (or "BOOK:reading note" for old NCERTs)
LINKS = {
    # Prelims-only blocks
    "PRE.AHM.01": ["H6:From Hunting-Gathering to Growing Food", "H6:In the Earliest Cities", "H12:Bricks, Beads and Bones", "A11:Arts of the Indus Valley", "ORS:Harappan culture"],
    "PRE.AHM.02": ["H6:What Books and Burials Tell Us", "H6:Kingdoms, Kings and an Early Republic", "H12:Kings, Farmers and Towns", "ORS:Vedic age to Magadha"],
    "PRE.AHM.03": ["H6:Ashoka, the Emperor Who Gave Up War", "H12:Kings, Farmers and Towns", "A11:Arts of the Mauryan Period", "ORS:Mauryan age"],
    "PRE.AHM.04": ["H6:Vital Villages, Thriving Towns", "H6:Traders, Kings and Pilgrims", "H6:New Empires and Kingdoms", "ORS:Post-Mauryan, Sangam and Gupta ages"],
    "PRE.AHM.05": ["H7:New Kings and Kingdoms", "OSC:Early medieval kingdoms"],
    "PRE.AHM.06": ["H7:The Delhi Sultans", "H7:Tracing Changes Through a Thousand Years", "OSC:Delhi Sultanate"],
    "PRE.AHM.07": ["H12:An Imperial Capital: Vijayanagara", "H12:Through the Eyes of Travellers", "OSC:Vijayanagara and Bahmani"],
    "PRE.AHM.08": ["H7:The Mughal Empire", "H12:Kings and Chronicles", "H12:Peasants, Zamindars and the State", "OSC:Mughals"],
    "PRE.AHM.09": ["H7:Eighteenth-Century Political Formations", "OSC:Marathas and later Mughals"],
    "PRE.SCI.01": ["SC10:Light: Reflection and Refraction", "SC10:Electricity", "SC10:Magnetic Effects of Electric Current", "SC9:Sound", "SC9:Gravitation", "SC8:Combustion and Flame"],
    "PRE.SCI.02": ["SC10:Acids, Bases and Salts", "SC10:Carbon and its Compounds", "SC8:Synthetic Fibres and Plastics", "SC9:Matter in Our Surroundings", "SC9:Atoms and Molecules"],
    "PRE.SCI.03": ["SC9:Why Do We Fall Ill?", "SC10:Life Processes", "B12:Human Health and Disease"],
    "PRE.SCI.04": ["SC10:Heredity and Evolution", "B12:Principles of Inheritance and Variation", "B12:Evolution", "SC8:Microorganisms: Friend and Foe", "B12:Microbes in Human Welfare"],
    "PRE.ENV.01": ["B12:Biodiversity and Conservation", "G9:Natural Vegetation and Wildlife", "G7:Natural Vegetation and Wildlife", "G10:Forest and Wildlife Resources", "SC8:Conservation of Plants and Animals"],
    "PRE.ENV.02": ["B12:Environmental Issues", "P12W:Environment and Natural Resources"],
    "PRE.ENV.03": ["G8:Land, Soil, Water, Natural Vegetation and Wildlife Resources", "SC8:Crop Production and Management", "B12:Strategies for Enhancement in Food Production"],
    "PRE.CUR.02": ["G12H:Human Development", "G12I:Human Development"],
    "PRE.CUR.03": ["G6:Globe: Latitudes and Longitudes", "G6:Maps"],
    "PRE.CUR.04": ["P12W:International Organisations"],
    "CSAT.SK.06": ["S11:Measures of Central Tendency"],
    "CSAT.SK.08": ["M11:Permutations and Combinations", "M11:Probability"],
    "CSAT.SK.09": ["S11:Organisation of Data", "S11:Presentation of Data"],
    # GS1 art and culture
    "GS1.ART.01": ["A11:Arts of the Indus Valley", "H12:Bricks, Beads and Bones", "A11:Prehistoric Rock Paintings"],
    "GS1.ART.02": ["A11:Arts of the Mauryan Period", "A11:Post-Mauryan Trends in Indian Art and Architecture"],
    "GS1.ART.03": ["A11:Post-Mauryan Trends in Indian Art and Architecture", "H12:Thinkers, Beliefs and Buildings"],
    "GS1.ART.04": ["A11:Temple Architecture and Sculpture", "A11:Indian Bronze Sculpture", "H6:Buildings, Paintings and Books"],
    "GS1.ART.05": ["A11:Some Aspects of Indo-Islamic Architecture", "H7:Rulers and Buildings"],
    "GS1.ART.06": ["A11:Later Mural Traditions", "A12:The Manuscript Painting Tradition", "A12:The Rajasthani Schools of Painting", "A12:The Pahari Schools of Painting", "A12:The Mughal School of Painting", "A12:The Deccani Schools of Painting", "A12:The Bengal School and Cultural Nationalism", "A12:The Modern Indian Art", "H8:The Changing World of Visual Arts"],
    "GS1.ART.09": ["H6:Buildings, Paintings and Books", "H7:The Making of Regional Cultures"],
    "GS1.ART.10": ["H6:New Questions and Ideas", "H12:Thinkers, Beliefs and Buildings"],
    "GS1.ART.11": ["H7:Devotional Paths to the Divine", "H12:Bhakti-Sufi Traditions"],
    "GS1.ART.12": ["A12:Living Art Traditions of India", "H7:Towns, Traders and Craftspersons"],
    "GS1.ART.13": ["H7:The Making of Regional Cultures"],
    # GS1 modern history
    "GS1.MOD.01": ["H8:From Trade to Territory", "H8:How, When and Where", "H7:Eighteenth-Century Political Formations", "OBC:Rise of British power"],
    "GS1.MOD.02": ["H8:Ruling the Countryside", "H8:Weavers, Iron Smelters and Factory Owners", "H12:Colonialism and the Countryside", "E11:Indian Economy on the Eve of Independence", "H10:The Age of Industrialisation", "OBC:Economic impact of British rule"],
    "GS1.MOD.03": ["H8:Women, Caste and Reform", "OBC:Social and cultural awakening"],
    "GS1.MOD.04": ["H8:When People Rebel: 1857 and After", "H12:Rebels and the Raj", "OBC:The revolt of 1857"],
    "GS1.MOD.05": ["H8:Tribals, Dikus and the Vision of a Golden Age", "H9:Forest Society and Colonialism", "H9:Pastoralists in the Modern World", "OBC:Peasant and tribal movements"],
    "GS1.MOD.06": ["H8:The Making of the National Movement: 1870s-1947", "H10:Nationalism in India", "OBC:Rise of the national movement"],
    "GS1.MOD.07": ["H8:The Making of the National Movement: 1870s-1947", "OBC:Swadeshi and the militant nationalists"],
    "GS1.MOD.08": ["H12:Mahatma Gandhi and the Nationalist Movement", "H10:Nationalism in India", "OBC:The Gandhian era"],
    "GS1.MOD.09": ["P11C:Constitution: Why and How?", "OBC:Constitutional developments"],
    "GS1.MOD.10": ["H8:The Making of the National Movement: 1870s-1947", "OBC:Left movements and the INA"],
    "GS1.MOD.11": ["H8:Women, Caste and Reform", "H8:The Making of the National Movement: 1870s-1947"],
    "GS1.MOD.12": ["H12:Understanding Partition", "H8:India After Independence"],
    "GS1.MOD.13": ['H8:Civilising the "Native", Educating the Nation', "H10:Print Culture and the Modern World", "H12:Colonial Cities"],
    "GS1.POST.01": ["P12I:Challenges of Nation Building", "H8:India After Independence"],
    "GS1.POST.02": ["P12I:Politics of Planned Development", "P12I:India's External Relations", "E11:Indian Economy 1950-1990"],
    "GS1.POST.03": ["E11:Indian Economy 1950-1990", "G12I:Land Resources and Agriculture"],
    "GS1.POST.04": ["P12I:The Crisis of Democratic Order", "P12I:Challenges to and Restoration of the Congress System", "P12I:Recent Developments in Indian Politics", "E11:Liberalisation, Privatisation and Globalisation: An Appraisal"],
    "GS1.POST.05": ["P12I:Regional Aspirations"],
    # GS1 world history
    "GS1.WH.01": ["H11:The Industrial Revolution", "H10:The Age of Industrialisation"],
    "GS1.WH.02": ["H9:The French Revolution"],
    "GS1.WH.03": ["H10:The Rise of Nationalism in Europe"],
    "GS1.WH.04": ["H11:Displacing Indigenous Peoples", "H11:Paths to Modernisation", "H10:The Making of a Global World"],
    "GS1.WH.05": ["H9:Nazism and the Rise of Hitler", "H10:The Making of a Global World"],
    "GS1.WH.06": ["H9:Socialism in Europe and the Russian Revolution"],
    "GS1.WH.07": ["P12W:The Cold War Era", "P12W:The End of Bipolarity"],
    "GS1.WH.08": ["H9:Socialism in Europe and the Russian Revolution", "H11:Paths to Modernisation"],
    # GS1 society
    "GS1.SOC.01": ["SO12A:Introducing Indian Society", "SO12A:The Challenges of Cultural Diversity", "SO12B:Cultural Change"],
    "GS1.SOC.02": ["SO12A:Patterns of Social Inequality and Exclusion", "P10:Gender, Religion and Caste", "H8:Women, Caste and Reform"],
    "GS1.SOC.03": ["SO12A:The Demographic Structure of the Indian Society", "G12I:Population: Distribution, Density, Growth and Composition", "G9:Population", "G8:Human Resources"],
    "GS1.SOC.04": ["E9:Poverty as a Challenge", "E11:Poverty", "E9:The Story of Village Palampur"],
    "GS1.SOC.05": ["G12I:Human Settlements", "G12H:Human Settlements", "H12:Colonial Cities"],
    "GS1.SOC.06": ["SO12B:Globalisation and Social Change", "E10:Globalisation and the Indian Economy", "SO12A:The Market as a Social Institution"],
    "GS1.SOC.07": ["P8:Understanding Marginalisation", "P8:Confronting Marginalisation"],
    "GS1.SOC.08": ["SO12A:The Challenges of Cultural Diversity", "P10:Gender, Religion and Caste"],
    "GS1.SOC.09": ["SO12A:The Challenges of Cultural Diversity", "P12I:Regional Aspirations"],
    "GS1.SOC.10": ["P11T:Secularism", "P8:Understanding Secularism"],
    "GS1.SOC.11": ["SO12A:Social Institutions: Continuity and Change", "SO12A:Patterns of Social Inequality and Exclusion", "H12:Kinship, Caste and Class", "SO12B:Structural Change"],
    "GS1.SOC.12": ["SO12A:Social Institutions: Continuity and Change"],
    "GS1.SOC.13": ["SO12A:Patterns of Social Inequality and Exclusion", "H8:Tribals, Dikus and the Vision of a Golden Age", "H7:Tribes, Nomads and Settled Communities"],
    # GS1 geography
    "GS1.GEO.01": ["G11P:The Origin and Evolution of the Earth", "G11P:Interior of the Earth", "G11P:Distribution of Oceans and Continents", "G11P:Minerals and Rocks", "G7:Inside Our Earth"],
    "GS1.GEO.02": ["G11P:Geomorphic Processes", "G11P:Landforms and their Evolution", "G6:Major Landforms of the Earth", "G7:Our Changing Earth"],
    "GS1.GEO.03": ["G11P:Distribution of Oceans and Continents", "G11I:Natural Hazards and Disasters", "G7:Our Changing Earth"],
    "GS1.GEO.04": ["G11P:Composition and Structure of Atmosphere", "G11P:Solar Radiation, Heat Balance and Temperature", "G11P:Atmospheric Circulation and Weather Systems", "G7:Air", "G6:Motions of the Earth"],
    "GS1.GEO.05": ["G11P:Water in the Atmosphere", "G11P:World Climate and Climate Change", "G11I:Climate"],
    "GS1.GEO.06": ["G11P:Water (Oceans)", "G11P:Movements of Ocean Water", "G7:Water"],
    "GS1.GEO.07": ["G11I:Climate", "G9:Climate", "G6:India: Climate, Vegetation and Wildlife"],
    "GS1.GEO.08": ["G11I:Structure and Physiography", "G9:Physical Features of India", "G11I:India: Location", "G9:India: Size and Location", "G6:Our Country: India"],
    "GS1.GEO.09": ["G11I:Drainage System", "G9:Drainage", "G12I:Water Resources"],
    "GS1.GEO.10": ["G11I:Natural Vegetation", "G11I:Soils", "G10:Resources and Development", "G9:Natural Vegetation and Wildlife"],
    "GS1.GEO.11": ["G6:Major Domains of the Earth", "G6:Major Landforms of the Earth", "G12H:Primary Activities", "G8:Resources", "G6:The Earth in the Solar System"],
    "GS1.GEO.12": ["G12I:Mineral and Energy Resources", "G10:Minerals and Energy Resources", "G8:Mineral and Power Resources"],
    "GS1.GEO.13": ["G12H:Secondary Activities", "G12H:Tertiary and Quaternary Activities", "G12I:Manufacturing Industries", "G10:Manufacturing Industries", "G8:Industries"],
    "GS1.GEO.14": ["G12I:Land Resources and Agriculture", "G10:Agriculture", "G8:Agriculture"],
    "GS1.GEO.15": ["G11P:Life on the Earth", "G11P:World Climate and Climate Change", "G12I:Geographical Perspective on Selected Issues and Problems"],
    "GS1.GEO.16": ["G6:Globe: Latitudes and Longitudes", "G6:Maps", "G11I:India: Location"],
    "GS1.GEO.17": ["G12H:The World Population: Distribution, Density and Growth", "G12H:Population Composition", "G12I:Migration: Types, Causes and Consequences", "G7:Human Environment: Settlement, Transport and Communication", "G12H:Human Geography: Nature and Scope"],
    # GS2
    "GS2.CON.01": ["P11C:Constitution: Why and How?", "H12:Framing the Constitution", "P8:The Indian Constitution"],
    "GS2.CON.02": ["P11C:The Philosophy of the Constitution", "P11C:Constitution as a Living Document", "P9:Constitutional Design"],
    "GS2.CON.03": ["P11C:Rights in the Indian Constitution", "P9:Democratic Rights", "P11T:Rights"],
    "GS2.CON.04": ["P11C:Rights in the Indian Constitution"],
    "GS2.CON.05": ["P11C:Constitution as a Living Document"],
    "GS2.CON.06": ["P11C:Federalism", "P10:Federalism", "P10:Power Sharing"],
    "GS2.CON.07": ["P12I:The Crisis of Democratic Order"],
    "GS2.CON.08": ["P11C:Constitution: Why and How?"],
    "GS2.CON.09": ["P11C:Federalism"],
    "GS2.CON.10": ["P11T:Citizenship"],
    "GS2.STR.01": ["P11C:Legislature", "P8:Why Do We Need a Parliament?", "P8:Understanding Laws", "P9:Working of Institutions"],
    "GS2.STR.02": ["P11C:Legislature"],
    "GS2.STR.03": ["P11C:Executive"],
    "GS2.STR.04": ["P11C:Executive", "P9:Working of Institutions"],
    "GS2.STR.05": ["P11C:Judiciary", "P8:Judiciary", "P8:Understanding Our Criminal Justice System"],
    "GS2.STR.06": ["P10:Power Sharing"],
    "GS2.STR.07": ["P11C:Local Governments"],
    "GS2.STR.08": ["P11C:Election and Representation", "P9:Electoral Politics"],
    "GS2.STR.09": ["P11C:Election and Representation"],
    "GS2.STR.11": ["P10:Political Parties", "P12I:Rise of Popular Movements"],
    "GS2.GOV.01": ["P8:Public Facilities"],
    "GS2.GOV.02": ["E11:Rural Development"],
    "GS2.GOV.03": ["P8:Confronting Marginalisation", "E9:Food Security in India"],
    "GS2.GOV.04": ["P8:Confronting Marginalisation", "P8:Law and Social Justice"],
    "GS2.GOV.05": ["E11:Human Capital Formation in India", "SC9:Why Do We Fall Ill?"],
    "GS2.GOV.06": ["E11:Human Capital Formation in India", "E9:People as Resource"],
    "GS2.GOV.07": ["E9:Poverty as a Challenge", "E9:Food Security in India", "E11:Poverty"],
    "GS2.IR.01": ["P12W:Contemporary South Asia", "P12I:India's External Relations", "E11:Comparative Development Experiences of India and its Neighbours"],
    "GS2.IR.02": ["P12W:Alternative Centres of Power", "P12W:International Organisations"],
    "GS2.IR.03": ["P12W:US Hegemony in World Politics", "P12W:Globalisation"],
    "GS2.IR.05": ["P12W:International Organisations"],
    # GS3
    "GS3.ECO.01": ["E12:National Income Accounting", "E12:Introduction", "E10:Development", "E10:Sectors of the Indian Economy"],
    "GS3.ECO.02": ["E11:Indian Economy 1950-1990", "P11T:Development", "G12I:Planning and Sustainable Development in Indian Context"],
    "GS3.ECO.03": ["E11:Employment: Growth, Informalisation and Other Issues", "E10:Sectors of the Indian Economy", "E12:Determination of Income and Employment"],
    "GS3.ECO.04": ["E12:Government Budget and the Economy"],
    "GS3.ECO.05": ["E12:Money and Banking", "E10:Money and Credit"],
    "GS3.ECO.06": ["S11:Index Numbers", "E12:Determination of Income and Employment"],
    "GS3.ECO.07": ["E10:Consumer Rights"],
    "GS3.ECO.08": ["E12:Government Budget and the Economy"],
    "GS3.ECO.09": ["E12:Open Economy Macroeconomics", "G12I:International Trade", "G12H:International Trade"],
    "GS3.ECO.10": ["E11:Liberalisation, Privatisation and Globalisation: An Appraisal", "E10:Globalisation and the Indian Economy", "SO12B:Change and Development in Industrial Society"],
    "GS3.ECO.11": ["E11:Infrastructure", "G12I:Transport and Communication", "G10:Lifelines of National Economy", "G12H:Transport and Communication"],
    "GS3.AGR.01": ["G12I:Land Resources and Agriculture", "G12I:Water Resources", "G10:Agriculture", "G10:Water Resources"],
    "GS3.AGR.02": ["SC8:Crop Production and Management", "SC9:Improvement in Food Resources", "E11:Rural Development"],
    "GS3.AGR.03": ["E11:Indian Economy 1950-1990"],
    "GS3.AGR.04": ["E9:Food Security in India"],
    "GS3.AGR.06": ["E11:Indian Economy 1950-1990", "SO12B:Change and Development in Rural Society"],
    "GS3.AGR.07": ["SC9:Improvement in Food Resources", "B12:Strategies for Enhancement in Food Production"],
    "GS3.AGR.09": ["E11:Rural Development"],
    "GS3.SCI.01": ["SC8:Some Natural Phenomena", "SC10:Sources of Energy", "SC9:Natural Resources"],
    "GS3.SCI.04": ["SC8:Stars and the Solar System", "G6:The Earth in the Solar System"],
    "GS3.SCI.05": ["B12:Biotechnology: Principles and Processes", "B12:Biotechnology and its Applications"],
    "GS3.SCI.07": ["SC10:Sources of Energy"],
    "GS3.ENV.01": ["B12:Ecosystem", "B12:Organisms and Populations", "SC10:Our Environment", "G11P:Life on the Earth", "G7:Environment"],
    "GS3.ENV.02": ["B12:Biodiversity and Conservation", "G11P:Biodiversity and Conservation", "G10:Forest and Wildlife Resources"],
    "GS3.ENV.03": ["B12:Environmental Issues", "SC8:Pollution of Air and Water", "G12I:Geographical Perspective on Selected Issues and Problems"],
    "GS3.ENV.04": ["P12W:Environment and Natural Resources", "G11P:World Climate and Climate Change"],
    "GS3.ENV.06": ["B12:Environmental Issues", "E11:Environment and Sustainable Development"],
    "GS3.ENV.07": ["SC10:Sources of Energy", "SC10:Management of Natural Resources", "G12I:Mineral and Energy Resources", "SC8:Coal and Petroleum"],
    "GS3.DM.01": ["G11I:Natural Hazards and Disasters"],
    "GS3.SEC.02": ["P12W:Security in the Contemporary World"],
    "GS3.SEC.03": ["SO12B:Mass Media and Communications"],
    "GS3.SEC.06": ["P12W:Security in the Contemporary World"],
    # PSIR 1
    "PSIR1.A.01": ["P11T:Political Theory: An Introduction"],
    "PSIR1.A.03": ["P11T:Social Justice"],
    "PSIR1.A.04": ["P11T:Equality"],
    "PSIR1.A.05": ["P11T:Rights", "P9:Democratic Rights"],
    "PSIR1.A.06": ["P9:What is Democracy? Why Democracy?", "P10:Outcomes of Democracy", "SO12B:The Story of Indian Democracy"],
    "PSIR1.A.07": ["P10:Power Sharing"],
    "PSIR1.A.08": ["H9:Socialism in Europe and the Russian Revolution", "P11T:Freedom", "P11T:Nationalism"],
    "PSIR1.A.09": ["H12:Kings, Farmers and Towns", "H6:New Questions and Ideas"],
    "PSIR1.A.10": ["H12:Mahatma Gandhi and the Nationalist Movement"],
    "PSIR1.B.01": ["H8:The Making of the National Movement: 1870s-1947", "H12:Mahatma Gandhi and the Nationalist Movement", "H10:Nationalism in India"],
    "PSIR1.B.03": ["P11C:Constitution: Why and How?", "H12:Framing the Constitution"],
    "PSIR1.B.04": ["P11C:The Philosophy of the Constitution", "P11C:Rights in the Indian Constitution"],
    "PSIR1.B.05": ["P11C:Executive", "P11C:Legislature", "P11C:Judiciary"],
    "PSIR1.B.06": ["P11C:Executive", "P11C:Legislature", "P11C:Judiciary"],
    "PSIR1.B.07": ["P11C:Local Governments"],
    "PSIR1.B.08": ["P11C:Election and Representation"],
    "PSIR1.B.09": ["P11C:Federalism", "P12I:Regional Aspirations"],
    "PSIR1.B.10": ["P12I:Politics of Planned Development", "E11:Indian Economy 1950-1990"],
    "PSIR1.B.11": ["P10:Gender, Religion and Caste"],
    "PSIR1.B.12": ["P12I:Era of One-Party Dominance", "P12I:Challenges to and Restoration of the Congress System", "P12I:Recent Developments in Indian Politics", "P10:Political Parties"],
    "PSIR1.B.13": ["P12I:Rise of Popular Movements", "SO12B:Social Movements"],
    # PSIR 2
    "PSIR2.A.03": ["P10:Political Parties"],
    "PSIR2.A.04": ["P12W:Globalisation"],
    "PSIR2.A.06": ["P12W:Security in the Contemporary World", "P11T:Peace"],
    "PSIR2.A.07": ["P12W:The Cold War Era"],
    "PSIR2.A.08": ["P12W:The Cold War Era"],
    "PSIR2.A.09": ["P12W:The End of Bipolarity", "P12W:US Hegemony in World Politics"],
    "PSIR2.A.10": ["H10:The Making of a Global World"],
    "PSIR2.A.11": ["P12W:International Organisations"],
    "PSIR2.A.12": ["P12W:Alternative Centres of Power"],
    "PSIR2.A.13": ["P12W:Security in the Contemporary World", "P12W:Environment and Natural Resources"],
    "PSIR2.B.01": ["P12I:India's External Relations"],
    "PSIR2.B.02": ["P12I:India's External Relations"],
    "PSIR2.B.03": ["P12W:Contemporary South Asia"],
    "PSIR2.B.05": ["P12W:Alternative Centres of Power"],
    "PSIR2.B.06": ["P12W:International Organisations"],
    "PSIR2.B.07": ["P12I:India's External Relations"],
    # Statistics
    "STAT1.PROB.01": ["M11:Probability"],
    "STAT1.PROB.02": ["M12:Probability"],
    "STAT1.PROB.03": ["M12:Probability", "M11:Statistics", "S11:Measures of Dispersion"],
    "STAT1.PROB.07": ["M12:Probability"],
    "STAT1.LMA.01": ["M12:Matrices"],
    "STAT1.LMA.02": ["S11:Correlation"],
    "STAT1.SDE.01": ["S11:Collection of Data", "S11:Introduction"],
    "STAT1.SDE.02": ["S11:Collection of Data"],
    "STAT1.SDE.06": ["S11:Collection of Data"],
    "STAT2.OPT.02": ["M12:Linear Programming"],
    "STAT2.QES.02": ["S11:Index Numbers"],
    "STAT2.QES.05": ["S11:Collection of Data", "S11:Use of Statistical Tools"],
    "STAT2.DEM.01": ["G12I:Population: Distribution, Density, Growth and Composition", "SO12A:The Demographic Structure of the Indian Society"],
    "STAT2.DEM.02": ["SO12A:The Demographic Structure of the Indian Society"],
    "STAT2.DEM.04": ["G12H:The World Population: Distribution, Density and Growth"],
}

# ---------------------------------------------------------------- revision plan
DAILY_MINUTES = 20
DAILY_MAX_CHAPTERS = 3
CARDS_PER_CHAPTER = (5, 10)


def plan(n_anchors, start=dt.date(2026, 12, 14), prelims=dt.date(2028, 5, 21)):
    """Dated plan: four anchor rounds, an NCERT reread week before rounds 2-4, then final passes before Prelims."""
    weeks = -(-n_anchors // 6)  # 6 anchor days a week
    out, d = [], start
    for k in range(1, 5):
        if k > 1:
            out.append({"kind": "ncert_reread", "name": f"NCERT reread {k - 1}", "start": d,
                        "end": d + dt.timedelta(days=6),
                        "what": "Speed-reread every linked chapter at ring speed (about 25 chapters a day), review all due NCERT cards, "
                                "make cards for anything you got wrong. Sets up the next anchor round."})
            d += dt.timedelta(days=7)
        end = d + dt.timedelta(weeks=weeks) - dt.timedelta(days=1)
        ring = ["Foundation", "Core", "Advanced", "Mastery"][k - 1]
        out.append({"kind": "anchor_round", "name": f"Anchor round {k} ({ring})", "start": d, "end": end,
                    "what": ("First full NCERT read: each anchor day reads its chapters in full and makes fact cards. "
                             "Sundays read the chapters no anchor reaches." if k == 1 else
                             "Daily 20-minute reread of the anchor's NCERT chapters before the main session.")})
        d = end + dt.timedelta(days=1)
    out.append({"kind": "ncert_reread", "name": "NCERT reread 4", "start": d, "end": d + dt.timedelta(days=6),
                "what": "Closes the anchor rounds: speed-reread the whole shelf and clear the NCERT card backlog before "
                        "the Optional decision and the Prelims build-up."})
    final_end = prelims - dt.timedelta(days=22)
    out.append({"kind": "ncert_final", "name": "Final full NCERT pass", "start": final_end - dt.timedelta(days=20), "end": final_end,
                "what": "Every chapter on the shelf, old NCERTs included, at about 12 chapters a day; marking only, no new notes."})
    out.append({"kind": "ncert_flash", "name": "NCERT flash pass", "start": prelims - dt.timedelta(days=13), "end": prelims - dt.timedelta(days=2),
                "what": "Fact cards and your own chapter margins only, all subjects. Stops two days before Prelims."})
    for r in out:
        r["start"], r["end"] = r["start"].isoformat(), r["end"].isoformat()
    return {"prelims_estimate": prelims.isoformat(), "rounds": out}
