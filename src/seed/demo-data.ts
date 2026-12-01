/**
 * Content for the optional demo seed (Admin → Demo content, or `npm run seed:demo`).
 * Every person, parish and event here is invented for the demo. Photos are credited in public/seed/CREDITS.md.
 */

export const SEED_PASSWORD = "P@ssw0rd";
export const seedEmail = (username: string) => `${username}-seed@cyon.example.ng`;

export type UnitKey = "national" | "owerri" | "umuahia" | "urban" | "materdei" | "theresa";

/** Units the seed fills with content. national/owerri/umuahia are looked up (created only if missing); the rest are created. */
export const UNIT_SPECS: Record<UnitKey, {
  level: "national" | "province" | "diocese" | "deanery" | "parish"; name: string; shortName?: string; slug: string; parent: UnitKey | null; patron?: string;
  tagline: string; avatar: string; cover?: string; creates?: boolean;
}> = {
  national: { level: "national", name: "Catholic Youth Organisation of Nigeria", shortName: "Nigeria", slug: "national", parent: null,
    tagline: "Let your light shine: young Catholics growing in faith and service across Nigeria", avatar: "cyon-meeting" },
  owerri: { level: "province", name: "Owerri Ecclesiastical Province", shortName: "Owerri", slug: "owerri-province", parent: "national", patron: "Our Lady of the Assumption",
    tagline: "Young Catholics of Owerri, Orlu, Okigwe, Ahiara, Aba and Umuahia, together", avatar: "assumpta-cathedral-owerri", cover: "assumpta-cathedral-owerri" },
  umuahia: { level: "diocese", name: "Diocese of Umuahia", shortName: "Umuahia", slug: "umuahia-diocese", parent: "owerri", patron: "Mary, Mother of God",
    tagline: "CYON Umuahia: faithful, joyful and ready to serve", avatar: "mater-dei-umuahia", cover: "sanctuary-view" },
  urban: { level: "deanery", name: "Umuahia Urban Deanery", shortName: "Umuahia Urban", slug: "umuahia-urban-deanery", parent: "umuahia",
    tagline: "The city parishes of Umuahia, one youth family", avatar: "cyon-meeting", creates: true },
  materdei: { level: "parish", name: "Mater Dei Cathedral Parish, Umuahia", shortName: "Mater Dei", slug: "mater-dei-cathedral-parish", parent: "urban", patron: "Mary, Mother of God",
    tagline: "The cathedral parish CYON: Saturday meetings after the morning Mass", avatar: "mater-dei-umuahia", cover: "sanctuary-view", creates: true },
  theresa: { level: "parish", name: "St. Theresa's Parish, Umuahia", shortName: "St. Theresa's", slug: "st-theresa-parish", parent: "urban", patron: "St. Thérèse of the Child Jesus",
    tagline: "Little ways, great love: the CYON of St. Theresa's", avatar: "choir-members", creates: true },
};

/** Seed people: boys and girls, young adults and officers. Birth years below the profile age (13 by default) stay hidden from others. */
export type SeedUser = { username: string; displayName: string; birthYear: number; role: "admin" | "member"; unit: UnitKey; gender?: "male" | "female" };
export const SEED_USERS: SeedUser[] = [
  { username: "natadmin", displayName: "Chidiebere Okonkwo", birthYear: 1990, role: "admin", unit: "national", gender: "male" },
  { username: "owerriadmin", displayName: "Chinyere Okafor", birthYear: 1994, role: "admin", unit: "owerri", gender: "female" },
  { username: "umuahiaadmin", displayName: "Ikenna Ugwu", birthYear: 1993, role: "admin", unit: "umuahia", gender: "male" },
  { username: "urbanadmin", displayName: "Obiageli Eze", birthYear: 1997, role: "admin", unit: "urban", gender: "female" },
  { username: "materdeiadmin", displayName: "Tochukwu Onyeka", birthYear: 1998, role: "admin", unit: "materdei", gender: "male" },
  { username: "theresaadmin", displayName: "Uchechi Anyanwu", birthYear: 1996, role: "admin", unit: "theresa", gender: "female" },
  { username: "adaeze.k", displayName: "Adaeze Kalu", birthYear: 2008, role: "member", unit: "materdei", gender: "female" },
  { username: "chinelo.u", displayName: "Chinelo Uzor", birthYear: 2011, role: "member", unit: "materdei", gender: "female" },
  { username: "ebere.o", displayName: "Ebere Obi", birthYear: 2009, role: "member", unit: "materdei", gender: "male" },
  { username: "nneka.i", displayName: "Nneka Igwe", birthYear: 2014, role: "member", unit: "materdei", gender: "female" },
  { username: "ihuoma.a", displayName: "Ihuoma Agu", birthYear: 2010, role: "member", unit: "theresa", gender: "female" },
  { username: "oluchi.n", displayName: "Oluchi Nnaji", birthYear: 2004, role: "member", unit: "theresa", gender: "female" },
  { username: "kamsi.e", displayName: "Kamsiyochi Emeka", birthYear: 2015, role: "member", unit: "theresa", gender: "male" },
  { username: "ugochi.m", displayName: "Ugochi Madu", birthYear: 2009, role: "member", unit: "theresa", gender: "female" },
  { username: "somto.e", displayName: "Somtochukwu Eze", birthYear: 2006, role: "member", unit: "materdei", gender: "male" },
  { username: "chidi.a", displayName: "Chidi Agu", birthYear: 2001, role: "member", unit: "theresa", gender: "male" },
];

/** Optional profile details for some seed people (bio and per-field privacy). */
export const PROFILES: Record<string, { bio: string; fields?: Partial<Record<"location" | "school" | "occupation" | "interests" | "website", { value: string; vis: "public" | "members" | "private" }>> }> = {
  natadmin: { bio: "National youth officer. I love football, choir and helping new parish units get started.", fields: { location: { value: "Abuja", vis: "public" }, occupation: { value: "Civil engineer", vis: "members" } } },
  "adaeze.k": { bio: "Reader at the Saturday Mass and lead soprano in the parish choir. Ask me about the youth camp!", fields: { location: { value: "Umuahia", vis: "members" }, school: { value: "Federal Government College, Umuahia", vis: "members" }, interests: { value: "Choir, debate, coding", vis: "public" } } },
  "ebere.o": { bio: "Altar server and goalkeeper. Proud member of Mater Dei CYON.", fields: { interests: { value: "Football, drums, robotics", vis: "members" } } },
  "somto.e": { bio: "Second-year student of computer science. I run the parish youth WhatsApp and now this group page.", fields: { school: { value: "Michael Okpara University of Agriculture, Umudike", vis: "members" }, website: { value: "https://example.ng/somto", vis: "public" } } },
  "chidi.a": { bio: "Teacher, youth catechist and coordinator of our evening Bible study.", fields: { occupation: { value: "Secondary school teacher", vis: "members" }, location: { value: "Umuahia", vis: "members" } } },
  "oluchi.n": { bio: "Nurse in training. I help with the wellbeing desk at our youth events.", fields: { occupation: { value: "Student nurse", vis: "members" } } },
  "kamsi.e": { bio: "I like drawing and football." },
  "nneka.i": { bio: "I sing in the children's choir." },
};

/** Alt text and caption for every demo photo (file public/seed/<slug>.webp). Captions say what the picture shows. */
export const PHOTO_TEXT: Record<string, { alt: string; caption: string }> = {
  "rosary-wooden": { alt: "A wooden rosary with a crucifix resting on a white surface", caption: "A wooden rosary" },
  "rosary-red-beads": { alt: "Close-up of a rosary with large red beads", caption: "Red rosary beads" },
  "rosary-blue-crystal": { alt: "A blue crystal rosary beside a small white figure", caption: "A blue crystal rosary" },
  "crucifix-rosary-bible": { alt: "A crucifix, a rosary and a red Bible on a wooden table", caption: "Crucifix, rosary and Bible" },
  "rosary-bible-desk": { alt: "A rosary, an old book and an ink pen on a desk", caption: "Rosary and prayer book" },
  "basilica-onitsha": { alt: "A blue and white church with a tall front tower under a clear sky", caption: "A church in south-eastern Nigeria" },
  "trinity-basilica-onitsha": { alt: "A grey stone church with a clock tower", caption: "A stone church and bell tower" },
  "passion-play-2": { alt: "Actors in costume carry crosses along a street during a Passion play", caption: "A Passion play on Good Friday" },
  "passion-play-3": { alt: "Men in red and purple robes carry wooden crosses through a crowd", caption: "Carrying the cross" },
  "way-of-cross-1": { alt: "Parishioners walk in a Way of the Cross procession on a Nigerian street", caption: "Way of the Cross procession" },
  "way-of-cross-2": { alt: "A large crowd follows the Way of the Cross through a town", caption: "The whole town prays the Stations" },
  "way-of-cross-3": { alt: "People gather along a road to follow the Stations of the Cross", caption: "Following the Stations of the Cross" },
  "women-church-3": { alt: "Women and girls in white tops and wrappers seated together in church", caption: "Women and girls at Mass" },
  "women-church-4": { alt: "Women in white tops and wrappers praying in church", caption: "Praying together" },
  "women-church-5": { alt: "Women in white tops, wrappers and yellow head ties in church", caption: "Sisters in white and gold" },
  "choir-members": { alt: "A choir in white and red robes singing together", caption: "The choir at Mass" },
  "choir-aruosa": { alt: "A woman in a white head tie sings into a microphone beside the choir", caption: "A cantor leads the choir" },
  "sister-conducting-choir": { alt: "A sister in white conducts the choir during Mass", caption: "A sister conducts the choir" },
  "assumpta-cathedral-owerri": { alt: "A cathedral under a deep blue sky with white clouds", caption: "A cathedral in Owerri" },
  "statue-bvm": { alt: "A statue of Our Lady in a blue mantle in a church niche", caption: "Our Lady's statue" },
  "grotto-emekuku-back": { alt: "The stone grotto of Our Lady seen from behind, with trees around it", caption: "The grotto, seen from behind" },
  "grotto-emekuku-front": { alt: "The front of a Marian grotto with wide stone steps", caption: "The grotto and its steps" },
  "statue-mary-jesus": { alt: "A wide open ground around a Marian shrine, with a small grotto in the distance", caption: "The shrine grounds" },
  "grotto-orlu": { alt: "A tall white statue of Our Lady on a hill above a stone grotto, seen from above", caption: "Our Lady's statue on the hill" },
  "mount-carmel-compound": { alt: "The courtyard of a yellow church compound with trees and a small bell tower", caption: "The church courtyard" },
  "mount-carmel-side": { alt: "A yellow church with arched blue windows and a red door", caption: "A yellow church with blue windows" },
  "mount-carmel-chapel": { alt: "A yellow chapel with a wide covered porch", caption: "A chapel with a covered porch" },
  "st-michael-mbaise": { alt: "A white church with a bell tower standing beside a road", caption: "A village church" },
  "mater-dei-umuahia": { alt: "Aerial view of a cathedral with a pyramid-shaped roof among trees and roads", caption: "Mater Dei Cathedral, Umuahia, from above" },
  "girl-candle": { alt: "A young girl in a white dress holds a lit candle", caption: "A girl lights a candle" },
  "cyon-meeting": { alt: "Young people gathered around tables at a youth meeting", caption: "A youth meeting" },
  "eucharistic-procession-awka": { alt: "A Eucharistic procession walks under a canopy outside a school", caption: "Eucharistic procession" },
  "sanctuary-view": { alt: "The sanctuary of a church with an altar, wooden chairs and a crucifix", caption: "The sanctuary" },
  "easter-vigil": { alt: "Worshippers in white garments during an Easter Vigil Mass", caption: "Easter Vigil" },
  "cwo-women": { alt: "Two women in blue wrappers and white tops at a church programme", caption: "A church programme" },
  "grotto-onitsha": { alt: "A blue-roofed Marian grotto with a banner and benches", caption: "A Marian grotto" },
  "retreat-centre-okpuno": { alt: "A multi-storey retreat centre beside a road", caption: "A retreat centre" },
};

export type SeedPost = {
  id: string; unit: UnitKey; author: string; kind?: "news" | "announcement"; title: string; body: string; cover?: string;
  cascade?: boolean; interest?: "faith" | "tech" | "wellbeing" | "leadership"; daysAgo: number;
};
export type SeedEvent = {
  id: string; unit: UnitKey; author: string; title: string; description: string; venue: string; inDays: number; hour: number; hours?: number;
  cascade?: boolean; interest?: "faith" | "tech" | "wellbeing" | "leadership"; weekday?: "sat" | "sun";
};
export type SeedAlbum = { id: string; unit: UnitKey; author: string; title: string; description: string; photos: string[]; daysAgo: number; event?: string };
export type SeedPrayer = { id: string; unit: UnitKey; author: string; scope: "unit" | "diocese" | "national" | "province"; body: string; anonymous?: boolean; prayed: number; daysAgo: number };
export type SeedComment = { id: string; post: string; author: string; body: string; daysAgo: number };

const p = (...s: string[]) => s.map((x) => `<p>${x}</p>`).join("");

export const PAGES: Partial<Record<UnitKey, { about: { title: string; body: string }; history?: { title: string; body: string }; patron?: { title: string; body: string } }>> = {
  national: {
    about: { title: "About CYON", body:
      p("The <strong>Catholic Youth Organisation of Nigeria (CYON)</strong> is the official organisation of Catholic young people in Nigeria, under the Catholic Bishops' Conference of Nigeria (CBCN). Boys and girls, young men and young women: every young Catholic is welcome, whatever their school, tribe or family situation.",
        "We meet in our parishes and stations to pray, serve at Mass, learn and lead, play sport, visit the sick and lonely, and build friendships that last.") +
      "<h2>What we do</h2><ul><li>Weekly meetings, Bible sharing and the rosary in every parish.</li><li>Service at Mass as readers, choir members, ushers and servers.</li><li>Rallies, youth weeks, camps and sports competitions from deanery to national level.</li><li>Training in leadership, digital skills, careers and wellbeing.</li></ul>" +
      p("Every unit has a <em>chaplain</em> (a priest who guides us in faith), a <em>patron</em> and a <em>matron</em> (mature adults who walk with us), and elected <em>executives</em>. Your parish admin can help you join.") },
    history: { title: "Our history", body:
      p("CYON was founded in <strong>1985</strong> by the Catholic Bishops' Conference of Nigeria under the leadership of the late <strong>Most Rev. Gabriel Ganaka</strong>, and its constitution was ratified in <strong>1987</strong>. It brought the many Catholic youth groups of the country together as one organisation.") +
      "<h2>Growing together</h2>" + p("The organisation follows the structure of the Church: a parish unit is part of a deanery, a deanery of a diocese, and dioceses are gathered in ecclesiastical provinces. Each level has its own executives, chaplain, patron and matron, its own news and its own events. The national secretariat is at the Catholic Secretariat of Nigeria in Abuja.",
        "<em>Parts of this page are sample text for the demo. Replace them with the organisation's official account.</em>") },
    patron: { title: "Motto, slogan and anthem", body:
      p("Our motto is <strong>\"Let your light shine\"</strong> (Matthew 5:16). It is written on the ribbon of our crest, below the cross, the dove of the Holy Spirit and the open hands that receive and give.") +
      "<blockquote><p>\"Let your light shine before others, so that they may see your good works and give glory to your Father in heaven.\" (Matthew 5:16)</p></blockquote>" +
      p("Our slogan is called out at every gathering: <strong>\"For God and for youth!\"</strong>, and everyone answers <strong>\"Through Christ!\"</strong>",
        "Our anthem is <strong>\"Arise and Shine\"</strong>. Learn it with your unit and sing it at the opening of every rally.") },
  },
  owerri: {
    about: { title: "About CYON Owerri Province", body:
      p("The Owerri Ecclesiastical Province gathers the CYON of the Archdiocese of Owerri and the dioceses of Ahiara, Okigwe, Orlu, Umuahia and Aba. Our provincial executives support every diocese with training, rallies, sports and prayer.",
        "Look through the dioceses below to find the CYON unit nearest you.") +
      "<h2>This year in the province</h2><ul><li>A provincial youth pilgrimage, with Mass, confession and a youth concert.</li><li>Orientation for new patrons, matrons and unit executives.</li><li>An inter-diocesan football and quiz competition.</li></ul>" },
  },
  umuahia: {
    about: { title: "About CYON Umuahia", body:
      p("Welcome to the <strong>CYON of the Diocese of Umuahia</strong>. Our parish units meet every week, and we gather as a diocese for rallies at <em>Mater Dei Cathedral</em>, days of recollection, youth week and the diocesan youth camp.",
        "Our chaplain, patron and matron are listed on this page. Please speak to them about anything that worries you.") +
      "<h2>Join us</h2><ul><li>Ask your parish admin to add you to your parish unit.</li><li>Come to the diocesan youth rally. Young people from every parish are welcome.</li><li>Join a group on this site: choir, sports, Bible study or the youth camp.</li></ul>" },
  },
  urban: { about: { title: "About the Umuahia Urban Deanery", body:
    p("The city parishes of Umuahia meet as one deanery. On Saturday mornings we gather in turn at each parish, and our deanery executives plan joint outreach, such as visits to the sick, sports days and clean-up days.") } },
  materdei: { about: { title: "About our parish unit", body:
    p("The CYON of <strong>Mater Dei Cathedral Parish</strong> meets after the Saturday morning Mass. We share the Sunday readings, practise hymns for the youth Mass, play football and plan our service days.") +
    p("New members are welcome. Come to the cathedral hall at 9:30 am on Saturday and ask for the unit president.") } },
  theresa: { about: { title: "About our parish unit", body:
    p("The CYON of <strong>St. Theresa's Parish</strong> is named after St. Thérèse, the saint of little ways. We meet on Sunday afternoons after Mass for prayer, catechism, debates and games.") +
    p("We help in our parish by setting up the church for Mass, caring for the grounds and welcoming new families.") } },
};

export const POSTS: SeedPost[] = [
  // National
  { id: "n-welcome", unit: "national", author: "natadmin", kind: "announcement", interest: "faith", daysAgo: 3, cover: "rosary-wooden",
    title: "How the CYON website works: a short guide",
    body: p("Every province, diocese and parish in the CYON now has its own page. You can read news, see upcoming events, look through photo albums and pray the rosary together, in English and in Nigerian languages.") +
      "<h2>How it works</h2><ul><li><strong>Join your parish</strong> when you sign up. Your parish admin will confirm you.</li><li><strong>Admins</strong> post news, events and photos for their own unit.</li><li><strong>Prayer requests</strong> are shared with the unit you choose.</li></ul>" +
      p("Ask your chaplain, patron or matron to help you get started. Our Lady, pray for us!") },
  { id: "n-relay", unit: "national", author: "natadmin", cascade: true, interest: "faith", daysAgo: 6, cover: "cyon-meeting",
    title: "The Rosary Relay: one decade a day for Nigeria",
    body: p("From this week, CYON members everywhere are invited to pray <strong>one decade of the rosary each day</strong> for our country: for peace, for our schools and for families who are struggling.") +
      "<blockquote><p>The rosary is the school of Mary: simple, patient and always leading us to Jesus.</p></blockquote>" +
      p("Every unit can take a day: a parish prays on Monday, the next on Tuesday, and so on, so the prayer never stops. Tell your admin which day your group will take.") },
  { id: "n-safeguard", unit: "national", author: "natadmin", kind: "announcement", cascade: true, interest: "wellbeing", daysAgo: 12,
    title: "Safeguarding first: keeping every young person safe",
    body: p("Every CYON member has the right to feel safe in our meetings and online. This month every unit is asked to go through our simple safeguarding checklist.") +
      "<ul><li>At least two adults are present at every meeting and event.</li><li>Photos are shared only with the young person's consent, and their parents' consent if they are under 18.</li><li>Any young person can speak in confidence to their chaplain, patron or matron. Their names are on every unit page.</li></ul>" +
      p("If you are in danger right now, tell a trusted adult or call <strong>112</strong>.") },
  { id: "n-workshop", unit: "national", author: "natadmin", interest: "leadership", daysAgo: 9, cover: "cwo-women",
    title: "Leadership workshop for new unit leaders: registration is open",
    body: p("New parish and deanery leaders are invited to an online leadership workshop. Over three evenings we will cover running a good meeting, keeping simple records, caring for new members and planning a service project.") +
      p("Spaces are free. Ask your diocesan admin to register your name before the deadline.") },
  { id: "n-online", unit: "national", author: "natadmin", interest: "tech", daysAgo: 15,
    title: "Staying safe online: five habits for CYON members",
    body: p("Our phones are a gift, and they need care. Here are five habits to practise:") +
      "<ol><li><strong>Think before you post.</strong> If you would not say it in front of your chaplain or matron, don't write it.</li><li><strong>Keep your passwords private</strong>, even from friends.</li><li><strong>Ask first</strong> before sharing a picture of anyone.</li><li><strong>Tell an adult</strong> when a message makes you uncomfortable.</li><li><strong>Take a break</strong> and pray when you feel overwhelmed.</li></ol>" },
  { id: "n-rally-recap", unit: "national", author: "natadmin", interest: "faith", daysAgo: 20, cover: "sister-conducting-choir",
    title: "Highlights of the National Youth Rosary Rally",
    body: p("Young people from many dioceses gathered for a day of Mass, the rosary, testimonies and music. The choir led us in Marian hymns, and our chaplain reminded us that Mary always says to us: <em>\"Do whatever he tells you.\"</em>") +
      p("Thank you to every parish team that travelled, cooked, sang and served. Photos are in the gallery.") },
  // Owerri province
  { id: "o-pilgrimage", unit: "owerri", author: "owerriadmin", kind: "announcement", cascade: true, interest: "faith", daysAgo: 4, cover: "grotto-emekuku-front",
    title: "Provincial Marian pilgrimage: registration is open",
    body: p("Every diocese in the province is invited to send a group to the annual Marian pilgrimage. We will begin with the rosary at the grotto, then join the Mass, with time for confession and a shared meal.") +
      "<h2>What to bring</h2><ul><li>Your rosary and a small notebook</li><li>Water, a hat or an umbrella</li><li>Your parish name tag</li></ul>" +
      p("Diocesan admins, please send your headcount to the province secretary by the end of next week.") },
  { id: "o-rally", unit: "owerri", author: "owerriadmin", interest: "faith", daysAgo: 17, cover: "assumpta-cathedral-owerri",
    title: "Dioceses unite for the Owerri Province Day of Prayer",
    body: p("Young people from Owerri, Orlu, Okigwe, Ahiara and Umuahia filled the cathedral for our province Day of Prayer. We prayed for vocations, for exam candidates and for peace in our towns.") +
      p("Special thanks to the choir, the ushers, and to the patrons and matrons who kept everything running.") },
  { id: "o-matrons", unit: "owerri", author: "owerriadmin", interest: "wellbeing", daysAgo: 10,
    title: "Orientation for new patrons and matrons across the province",
    body: p("A patron or matron is a parent figure and a friend to the young people in their parish. This orientation will help new matrons listen well, spot when a young person needs help, and know when to involve the chaplain or the parents.") +
      "<ul><li>Listening without judging</li><li>Safeguarding and consent for photos</li><li>Planning a year of meetings</li></ul>" },
  { id: "o-thanks", unit: "owerri", author: "owerriadmin", daysAgo: 24, cover: "grotto-orlu",
    title: "Thank you, Orlu and Okigwe",
    body: p("A big thank-you to the CYON members of Orlu and Okigwe, who hosted visitors, led the Stations and cleaned the grounds after the prayer day. Your joy was a gift to everyone.") },
  // Umuahia diocese
  { id: "u-welcome", unit: "umuahia", author: "umuahiaadmin", kind: "announcement", interest: "faith", daysAgo: 2, cover: "mater-dei-umuahia",
    title: "Welcome to the Umuahia Diocese CYON page",
    body: p("This is the home of the CYON members of the Diocese of Umuahia. Here you will find our news, rallies and recollection days, photos from our parishes and prayer intentions from our members.") +
      p("Parish admins, please post your own news so that every young person in the diocese can celebrate with you.") },
  { id: "u-rally", unit: "umuahia", author: "umuahiaadmin", interest: "faith", daysAgo: 5, cover: "sanctuary-view",
    title: "Diocesan rosary rally at Mater Dei Cathedral",
    body: p("All parish CYON groups are invited to the diocesan rosary rally at <strong>Mater Dei Cathedral</strong>. We begin with a procession and the rosary, followed by Mass and a talk for the young people.") +
      "<blockquote><p>Come as you are, and bring a friend.</p></blockquote>" +
      p("Please arrive with your parish group and wear your CYON T-shirts or white tops. Parish admins will receive a list of arrival times.") },
  { id: "u-igbo", unit: "umuahia", author: "umuahiaadmin", interest: "faith", daysAgo: 8, cover: "rosary-blue-crystal",
    title: "Pray the rosary in Igbo (Umuahia)",
    body: p("Our members pray in Igbo at home, so the website now lists <strong>Igbo (Umuahia)</strong> beside standard Igbo. Open the rosary page, tap the language, and choose Igbo (Umuahia). Until we record local voices, the standard Igbo text is shown.") +
      p("Do you speak the Umuahia dialect and would like to help with a recording or a better wording? Please tell your parish admin.") },
  { id: "u-recollection", unit: "umuahia", author: "umuahiaadmin", interest: "faith", daysAgo: 14, cover: "girl-candle",
    title: "Youth recollection day: a morning with Our Lady",
    body: p("More than sixty young people spent a quiet morning with a talk on Mary's yes, time in silent prayer, confession, and a candlelight rosary. We ended with a shared lunch and songs.") +
      p("\"I came tired, and I went home happy,\" one young person told their matron.") },
  { id: "u-matrons", unit: "umuahia", author: "umuahiaadmin", interest: "wellbeing", daysAgo: 11,
    title: "Patrons' and matrons' meeting: nurturing faith at home",
    body: p("Our diocesan patrons and matrons met to share how they help young people pray at home. Ideas included a family decade of the rosary after dinner, a small prayer corner and simple Sunday reading of the Gospel.") +
      "<ul><li>Keep it short and regular</li><li>Let the young people lead</li><li>Pray for each other by name</li></ul>" },
  { id: "u-choir", unit: "umuahia", author: "umuahiaadmin", daysAgo: 18, cover: "choir-aruosa",
    title: "Choir auditions for the diocesan Marian Mass",
    body: p("The diocesan Marian Mass needs voices! Members aged 10 and above, boys and girls, may join the choir. We will teach new hymns, including two in Igbo, over four Saturdays.") +
      p("No experience is needed, only a willing heart and a love for Mary.") },
  // Deanery and parishes
  { id: "d-saturdays", unit: "urban", author: "urbanadmin", interest: "faith", daysAgo: 3, cover: "women-church-3",
    title: "Deanery rosary Saturdays begin",
    body: p("Starting this month, the city parishes of Umuahia will pray the rosary together on the second Saturday of the month, taking turns to host. Mater Dei goes first, then St. Theresa's.") },
  { id: "m-firstsat", unit: "materdei", author: "materdeiadmin", interest: "faith", daysAgo: 1, cover: "choir-members",
    title: "First Saturday devotion at Mater Dei",
    body: p("Our first Saturday group meets after the 7:00 am Mass. We pray the rosary in the cathedral, sing to Our Lady, and have a short talk from our matron.") +
      p("New young people are warmly welcome. Come with your parents the first time, and we will welcome you.") },
  { id: "m-thanks", unit: "materdei", author: "materdeiadmin", daysAgo: 16, cover: "sister-conducting-choir",
    title: "Thank you for a lovely children's Mass",
    body: p("Our members read the Scripture, brought up the gifts and sang the responsorial psalm. Thank you to the choir mistress and to every parent who helped with the white tops and wrappers.") },
  { id: "t-grotto", unit: "theresa", author: "theresaadmin", daysAgo: 2, cover: "grotto-onitsha",
    title: "Caring for our parish grotto",
    body: p("This month the St. Theresa's young people swept, painted and decorated the parish grotto of Our Lady. A big thank-you to the parish men who helped lift the benches.") },
  { id: "t-catechism", unit: "theresa", author: "theresaadmin", interest: "leadership", daysAgo: 13,
    title: "Sunday catechism and games after Mass",
    body: p("Our Sunday meeting begins at 3:00 pm with the rosary, then catechism for younger young people and a leadership circle for the older ones. We end with games and a snack.") },
];

export const COMMENTS: SeedComment[] = [
  { id: "c1", post: "n-welcome", author: "adaeze.k", body: "Thank you! My matron showed us the rosary page today.", daysAgo: 2 },
  { id: "c2", post: "n-relay", author: "chinelo.u", body: "Our group at Mater Dei is taking Tuesday. We will pray the joyful mysteries.", daysAgo: 5 },
  { id: "c3", post: "n-online", author: "oluchi.n", body: "Number four is the one I tell my younger brother every day.", daysAgo: 13 },
  { id: "c4", post: "u-rally", author: "ebere.o", body: "I'm bringing three friends from school! Can't wait.", daysAgo: 4 },
  { id: "c5", post: "u-igbo", author: "ihuoma.a", body: "Nno! It is lovely to see our dialect on the list.", daysAgo: 7 },
  { id: "c6", post: "u-recollection", author: "nneka.i", body: "The candlelight rosary was my favourite part.", daysAgo: 12 },
  { id: "c7", post: "t-grotto", author: "kamsi.e", body: "The grotto looks so beautiful now.", daysAgo: 4 },
  { id: "c8", post: "o-pilgrimage", author: "ugochi.m", body: "Our parish is sending twelve young people, God willing.", daysAgo: 3 },
];

export const EVENTS: SeedEvent[] = [
  // National
  { id: "n-prayer-online", unit: "national", author: "natadmin", title: "Monthly national prayer evening", venue: "Online (link sent to unit admins)", inDays: 9, hour: 19, hours: 1, cascade: true, interest: "faith",
    description: p("One hour of the rosary, a short reflection and prayer intentions from the units. Join from home with your family. Your parish admin will share the link.") },
  { id: "n-leadership", unit: "national", author: "natadmin", title: "Leadership workshop for new unit leaders", venue: "Online (three evenings)", inDays: 21, hour: 18, hours: 2, interest: "leadership",
    description: p("A practical workshop on running meetings, keeping records and caring for new members. Free for all parish and deanery leaders.") },
  { id: "n-recollection", unit: "national", author: "natadmin", title: "National day of recollection and confession", venue: "Our Lady of Fatima Pilgrim Centre, Abuja", inDays: 40, hour: 9, hours: 7, weekday: "sat", cascade: true, interest: "faith",
    description: p("A quiet day with talks, the rosary, adoration and time for confession. Members travel with their parish patron and matron. A packed lunch is provided.") },
  { id: "n-rally", unit: "national", author: "natadmin", title: "National Rosary Rally and Thanksgiving Mass", venue: "Cathedral grounds, Onitsha", inDays: 75, hour: 8, hours: 8, weekday: "sat", cascade: true, interest: "faith",
    description: p("Young people from every province gather for the national rosary rally, Mass and cultural presentations. Registration through your diocesan admin.") },
  { id: "n-youth-rally", unit: "national", author: "natadmin", title: "National Youth Rosary Rally", venue: "Our Lady of Fatima Pilgrim Centre, Abuja", inDays: -21, hour: 9, hours: 8, weekday: "sat", cascade: true, interest: "faith",
    description: p("Young people from many dioceses met for Mass, the rosary and testimonies. See the news and gallery for highlights.") },
  // Owerri province
  { id: "o-leaders", unit: "owerri", author: "owerriadmin", title: "Province leaders' meeting", venue: "Archdiocesan Pastoral Centre, Owerri", inDays: 16, hour: 10, hours: 3, weekday: "sat", interest: "leadership",
    description: p("Diocesan executives, patrons and matrons meet to plan the Marian pilgrimage and the year's rallies. Bring your diocese's calendar.") },
  { id: "o-matrons", unit: "owerri", author: "owerriadmin", title: "Orientation for new patrons and matrons", venue: "Assumpta Cathedral hall, Owerri", inDays: 27, hour: 10, hours: 4, weekday: "sat", interest: "wellbeing",
    description: p("A morning of training for newly appointed patrons and matrons: listening, safeguarding and planning a year of meetings.") },
  { id: "o-pilgrimage", unit: "owerri", author: "owerriadmin", title: "Provincial Marian pilgrimage", venue: "Our Lady of Mount Carmel Church, Emekuku", inDays: 38, hour: 8, hours: 9, weekday: "sat", cascade: true, interest: "faith",
    description: p("Rosary at the grotto, Holy Mass, confession and a shared meal. Each diocese is asked to arrive together with its banner.") },
  { id: "o-prayer-day", unit: "owerri", author: "owerriadmin", title: "Owerri Province Day of Prayer", venue: "Assumpta Cathedral, Owerri", inDays: -18, hour: 9, hours: 6, weekday: "sat", cascade: true, interest: "faith",
    description: p("Mass, the rosary and testimonies. We prayed for vocations, exam candidates and peace.") },
  // Umuahia diocese
  { id: "u-choir", unit: "umuahia", author: "umuahiaadmin", title: "Choir rehearsal for the Marian Mass", venue: "St. Theresa's Parish hall, Umuahia", inDays: 8, hour: 15, hours: 2, weekday: "sat",
    description: p("First of four rehearsals for the diocesan Marian Mass. Bring a pencil and your hymn book.") },
  { id: "u-rally", unit: "umuahia", author: "umuahiaadmin", title: "Diocesan rosary rally", venue: "Mater Dei Cathedral, Umuahia", inDays: 20, hour: 8, hours: 6, weekday: "sat", cascade: true, interest: "faith",
    description: p("Procession, rosary, Holy Mass and a talk for the young people. All parish groups are invited. Please wear CYON T-shirts or white tops.") },
  { id: "u-recollection", unit: "umuahia", author: "umuahiaadmin", title: "Day of recollection for young people", venue: "Retreat house, Umuahia", inDays: 33, hour: 9, hours: 5, weekday: "sat", interest: "faith",
    description: p("A quiet morning with Our Lady: talk, silent prayer, confession and a candlelight rosary.") },
  { id: "u-walk", unit: "umuahia", author: "umuahiaadmin", title: "Rosary walk through the city", venue: "From Mater Dei Cathedral, Umuahia", inDays: 48, hour: 16, hours: 2, weekday: "sun", interest: "faith",
    description: p("A prayerful walk with the rosary, ending at the cathedral with Benediction. Wear comfortable shoes.") },
  { id: "u-recollection-past", unit: "umuahia", author: "umuahiaadmin", title: "Youth recollection day", venue: "Retreat house, Umuahia", inDays: -14, hour: 9, hours: 5, weekday: "sat", interest: "faith",
    description: p("A morning of prayer, silence and song. See the news and gallery for highlights.") },
  { id: "u-youth-past", unit: "umuahia", author: "umuahiaadmin", title: "Diocesan youth day", venue: "Mater Dei Cathedral, Umuahia", inDays: -35, hour: 9, hours: 7, weekday: "sat", cascade: true,
    description: p("A day for all young people of the diocese, with Mass, games and workshops.") },
  // Deanery and parishes
  { id: "d-saturday", unit: "urban", author: "urbanadmin", title: "Deanery rosary Saturday (hosted by Mater Dei)", venue: "Mater Dei Cathedral, Umuahia", inDays: 14, hour: 9, hours: 2, weekday: "sat", interest: "faith",
    description: p("All city parishes pray the rosary together, then share tea and plan the next deanery service day.") },
  { id: "m-firstsat", unit: "materdei", author: "materdeiadmin", title: "First Saturday rosary and talk", venue: "Mater Dei Cathedral hall, Umuahia", inDays: 6, hour: 9, hours: 2, weekday: "sat", interest: "faith",
    description: p("Rosary, a short talk from our matron and hymn practice for the Sunday children's Mass.") },
  { id: "t-sunday", unit: "theresa", author: "theresaadmin", title: "Sunday rosary and catechism", venue: "St. Theresa's Parish hall, Umuahia", inDays: 7, hour: 15, hours: 2, weekday: "sun",
    description: p("Rosary, catechism for younger young people, a leadership circle for older young people, and games.") },
];

export const ALBUMS: SeedAlbum[] = [
  { id: "a-cross", unit: "national", author: "natadmin", title: "Way of the Cross in Lent", description: "Processions and Passion plays from parishes around Nigeria.", daysAgo: 30,
    photos: ["way-of-cross-1", "way-of-cross-2", "way-of-cross-3", "passion-play-2", "passion-play-3"] },
  { id: "a-voices", unit: "national", author: "natadmin", title: "Choirs and thanksgiving", description: "Singing for Our Lady at Mass and at rallies.", daysAgo: 19, event: "n-youth-rally",
    photos: ["choir-members", "choir-aruosa", "sister-conducting-choir", "women-church-3", "women-church-4", "women-church-5"] },
  { id: "a-rosary", unit: "national", author: "natadmin", title: "Rosary and prayer", description: "Our beads, our Bibles and our prayer corners.", daysAgo: 8,
    photos: ["rosary-wooden", "rosary-red-beads", "rosary-blue-crystal", "crucifix-rosary-bible", "rosary-bible-desk"] },
  { id: "a-churches", unit: "national", author: "natadmin", title: "Churches and shrines around Nigeria", description: "Places where CYON members pray.", daysAgo: 45,
    photos: ["basilica-onitsha", "trinity-basilica-onitsha", "grotto-onitsha", "retreat-centre-okpuno", "st-michael-mbaise"] },
  { id: "a-shrines", unit: "owerri", author: "owerriadmin", title: "Marian shrines and grottos of the province", description: "Where our pilgrimages and prayer days take place.", daysAgo: 22,
    photos: ["grotto-emekuku-front", "grotto-emekuku-back", "statue-mary-jesus", "grotto-orlu", "mount-carmel-compound", "mount-carmel-side", "mount-carmel-chapel", "assumpta-cathedral-owerri"] },
  { id: "a-vigil", unit: "owerri", author: "owerriadmin", title: "Candlelight and procession", description: "Evening vigils and Eucharistic processions.", daysAgo: 17, event: "o-prayer-day",
    photos: ["girl-candle", "easter-vigil", "eucharistic-procession-awka", "women-church-5"] },
  { id: "a-cathedral", unit: "umuahia", author: "umuahiaadmin", title: "Mater Dei Cathedral", description: "The cathedral where we gather for our diocesan rallies.", daysAgo: 12,
    photos: ["mater-dei-umuahia", "sanctuary-view", "choir-members", "statue-bvm"] },
  { id: "a-recollection", unit: "umuahia", author: "umuahiaadmin", title: "Youth recollection day", description: "A quiet morning with Our Lady.", daysAgo: 13, event: "u-recollection-past",
    photos: ["girl-candle", "eucharistic-procession-awka", "cyon-meeting", "women-church-3", "women-church-4"] },
  { id: "a-materdei", unit: "materdei", author: "materdeiadmin", title: "Children's Mass at Mater Dei", description: "Our members read, sang and brought up the gifts.", daysAgo: 15,
    photos: ["sister-conducting-choir", "choir-aruosa", "women-church-5"] },
];

export const PRAYERS: SeedPrayer[] = [
  { id: "p-n1", unit: "materdei", author: "adaeze.k", scope: "national", prayed: 14, daysAgo: 2, body: "Please pray for all CYON members writing exams this month, that they will stay calm and trust in God." },
  { id: "p-n2", unit: "theresa", author: "oluchi.n", scope: "national", prayed: 9, daysAgo: 4, anonymous: true, body: "Pray for my family, who are going through a difficult time. We need peace in our home." },
  { id: "p-n3", unit: "materdei", author: "chinelo.u", scope: "national", prayed: 21, daysAgo: 1, body: "I would like to thank Our Lady for answering my prayer. My grandmother is recovering well. Please join me in thanksgiving." },
  { id: "p-o1", unit: "owerri", author: "owerriadmin", scope: "unit", prayed: 6, daysAgo: 3, body: "Let us pray for a safe journey and a fruitful pilgrimage for all the young people travelling to the grotto." },
  { id: "p-o2", unit: "owerri", author: "owerriadmin", scope: "unit", prayed: 4, daysAgo: 6, body: "Pray for the new patrons and matrons of the province, that Our Lady will give them patience and wisdom." },
  { id: "p-u1", unit: "materdei", author: "ebere.o", scope: "diocese", prayed: 11, daysAgo: 2, body: "Please pray for our diocesan rosary rally. May many young people come, and may they go home closer to Jesus and Mary." },
  { id: "p-u2", unit: "theresa", author: "ihuoma.a", scope: "diocese", prayed: 7, daysAgo: 5, body: "Pray for my friend who is sick in hospital. They are only 13 and their parents are worried." },
  { id: "p-u3", unit: "theresa", author: "kamsi.e", scope: "diocese", prayed: 5, daysAgo: 8, anonymous: true, body: "Please pray for me. I feel anxious about school and I would like to trust God more." },
  { id: "p-m1", unit: "materdei", author: "nneka.i", scope: "unit", prayed: 8, daysAgo: 1, body: "Pray for our choir mistress and all the singers, that our voices will praise Our Lady worthily." },
  { id: "p-t1", unit: "theresa", author: "ugochi.m", scope: "unit", prayed: 3, daysAgo: 3, body: "Please remember our parish grotto project, and the families helping us with the paint." },
];

export const CARERS: { id: string; unit: UnitKey; role: "chaplain" | "patron" | "matron" | "executive"; title: string; name: string; note: string; sortOrder?: number; gender?: "male" | "female" }[] = [
  { id: "k-n-pa", unit: "national", role: "patron", title: "Sir", name: "Anthony Udeh", note: "National patron. Demo contact with an invented name." },
  { id: "k-u-pa", unit: "umuahia", role: "patron", title: "Mr", name: "Godwin Ibe", note: "Diocesan patron. Demo contact with an invented name." },
  { id: "k-u-x1", unit: "umuahia", role: "executive", title: "President", name: "Ikenna Ugwu", note: "Diocesan president, 2025–2028.", sortOrder: 1 },
  { id: "k-u-x2", unit: "umuahia", role: "executive", title: "Vice President", name: "Amaka Obi", note: "Diocesan vice president.", sortOrder: 2 },
  { id: "k-u-x3", unit: "umuahia", role: "executive", title: "Secretary", name: "Chidi Agu", note: "Diocesan secretary.", sortOrder: 3 },
  { id: "k-u-x4", unit: "umuahia", role: "executive", title: "Treasurer", name: "Ngozi Eke", note: "Diocesan treasurer.", sortOrder: 4 },
  { id: "k-m-ch", unit: "materdei", role: "chaplain", title: "Rev. Fr.", name: "Kingsley Nnadi", note: "Parish youth chaplain. Demo contact with an invented name." },
  { id: "k-m-pa", unit: "materdei", role: "patron", title: "Mr", name: "Felix Okoro", note: "Parish patron. Demo contact with an invented name." },
  { id: "k-m-ma", unit: "materdei", role: "matron", title: "Mrs", name: "Grace Iheanacho", note: "Parish matron. Demo contact with an invented name." },
  { id: "k-m-x1", unit: "materdei", role: "executive", title: "President", name: "Somtochukwu Eze", note: "Parish unit president.", sortOrder: 1 },
  { id: "k-m-x2", unit: "materdei", role: "executive", title: "Vice President", name: "Adaeze Kalu", note: "Parish unit vice president.", sortOrder: 2 },
  { id: "k-m-x3", unit: "materdei", role: "executive", title: "Secretary", name: "Ebere Obi", note: "Parish unit secretary.", sortOrder: 3 },
  { id: "k-n-ch", unit: "national", role: "chaplain", title: "Rev. Fr.", name: "Chukwudi Nwosu", note: "National chaplain. Demo contact with an invented name." },
  { id: "k-n-ma", unit: "national", role: "matron", title: "Mrs", name: "Blessing Okeke", note: "National matron. Demo contact with an invented name." },
  { id: "k-u-ch", unit: "umuahia", role: "chaplain", title: "Rev. Fr.", name: "Emmanuel Okoronkwo", note: "Diocesan chaplain. Available after Sunday Mass. Demo contact with an invented name." },
  { id: "k-u-ma", unit: "umuahia", role: "matron", title: "Mrs", name: "Philomena Nwankwo", note: "Diocesan matron. Speak to me about anything. Demo contact with an invented name." },
];

export const ROSARY_DIALECT = { code: "ig-umuahia", name: "Umuahia", nativeName: "Igbo Umuahia", parentCode: "ig", aliases: ["umuahia igbo", "igbo umuahia", "igbo (umuahia)"] };

// ---------- Groups & chat (round 7) ----------
export type SeedGroupKey = "national" | "owerri" | "umuahia" | "execs" | "choir" | "camp" | "football" | "bible";
/** Custom groups. Unit groups (national, owerri, umuahia) exist automatically. */
export const GROUPS: { key: Exclude<SeedGroupKey, "national" | "owerri" | "umuahia">; unit: UnitKey; name: string; description: string; admins: string[]; members: string[]; moderators?: string[]; pending?: { username: string; note: string }[]; invited?: string[];
  visibility: "public" | "private" | "invite"; category: "interest" | "choir" | "committee" | "ministry" | "other"; official?: boolean }[] = [
  { key: "execs", unit: "national", name: "National Executives", description: "National and provincial officers: planning the National Assembly, reports and finance. Minutes and documents are shared here.", admins: ["natadmin"], members: ["owerriadmin", "umuahiaadmin"], invited: ["urbanadmin"], visibility: "invite", category: "committee", official: true },
  { key: "choir", unit: "owerri", name: "Owerri Province Choir", description: "CYON voices from across Owerri Province. Rehearsal times, song lists and recordings for the provincial rally.", admins: ["owerriadmin"], members: ["theresaadmin", "adaeze.k", "ihuoma.a", "oluchi.n", "chinelo.u", "somto.e"], visibility: "public", category: "choir", official: true },
  { key: "camp", unit: "umuahia", name: "Umuahia Youth Camp 2026", description: "Everything about the diocesan youth camp at the Pastoral Centre, 14 to 17 December: programme, packing list, rides and prayers.", admins: ["umuahiaadmin", "materdeiadmin"], members: ["urbanadmin", "adaeze.k", "chinelo.u", "ebere.o", "nneka.i", "ihuoma.a", "oluchi.n"], pending: [{ username: "kamsi.e", note: "Please can I come? My mummy has agreed and I will pay my camp fee this Sunday." }], visibility: "private", category: "ministry", official: true },
  { key: "football", unit: "materdei", name: "Mater Dei Youth Football", description: "Saturday football for boys and girls after the CYON meeting. Fixtures, kit and the deanery cup.", admins: ["somto.e"], moderators: ["ebere.o"], members: ["materdeiadmin", "adaeze.k", "chinelo.u", "nneka.i", "kamsi.e", "chidi.a", "ihuoma.a"], visibility: "public", category: "interest" },
  { key: "bible", unit: "theresa", name: "Evening Bible Study", description: "We read the Sunday Gospel together every Thursday at 6 pm, in the parish hall or online.", admins: ["chidi.a"], members: ["oluchi.n", "ugochi.m", "theresaadmin"], pending: [{ username: "ihuoma.a", note: "I would like to join on Thursdays." }], visibility: "private", category: "ministry" },
];

export type SeedChat = {
  id: string; group: SeedGroupKey; by: string; minsAgo: number; html: string; kind?: "announcement"; replyTo?: string; pin?: boolean;
  reactions?: [string, string[]][]; image?: string; pdf?: { name: string; title: string; lines: string[] }; csv?: { name: string; rows: string[][] };
  preview?: { url: string; title: string; description: string; siteName: string };
};
const H = 60, D = 24 * 60;
export const CHATS: SeedChat[] = [
  // National (unit group)
  { id: "n1", group: "national", by: "natadmin", minsAgo: 3 * D + 2 * H, kind: "announcement", pin: true, html: "<p><strong>Welcome to the new CYON groups!</strong> 💚</p><p>Every unit now has its own group, and everyone in the unit is in it automatically. Please be kind, keep it about the League, and pray for one another. Admins can pin up to three important messages at the top.</p>", reactions: [["🙏", ["owerriadmin", "umuahiaadmin", "theresaadmin", "adaeze.k"]], ["❤️", ["materdeiadmin", "oluchi.n"]]] },
  { id: "n2", group: "national", by: "owerriadmin", minsAgo: 3 * D + H, replyTo: "n1", html: "<p>Thank you, Sir! Owerri Province is ready. Our members are already asking about the choir group.</p>" },
  { id: "n3", group: "national", by: "umuahiaadmin", minsAgo: 2 * D + 5 * H, html: "<p>Sharing the Holy Father’s message for young people. Good for our Saturday meetings 👇</p><p><a href=\"https://www.vatican.va/content/vatican/en.html\">https://www.vatican.va/content/vatican/en.html</a></p>", preview: { url: "https://www.vatican.va/content/vatican/en.html", title: "The Holy See", description: "The official website of the Holy See: documents, homilies and messages of the Holy Father.", siteName: "vatican.va" } },
  { id: "n4", group: "national", by: "adaeze.k", minsAgo: 2 * D + 4 * H, html: "<p>Good morning everyone! Mater Dei young people say hello 👋🏾</p>", reactions: [["👍", ["natadmin", "ihuoma.a"]]] },
  { id: "n5", group: "national", by: "natadmin", minsAgo: 50, html: "<p>Reminder: the <strong>national rosary</strong> is this Saturday at 4 pm. Each province leads one decade:</p><ol><li>Owerri: Joyful mysteries</li><li>Onitsha: Luminous</li><li>Lagos: Sorrowful</li></ol>" },
  // Owerri Province (unit group)
  { id: "o1", group: "owerri", by: "owerriadmin", minsAgo: 2 * D + 3 * H, kind: "announcement", pin: true, image: "cyon-meeting", html: "<p><strong>Rosary Relay photos are in!</strong> Thank you to every parish that walked with Our Lady last Saturday. More pictures are in the gallery.</p>", reactions: [["🎉", ["theresaadmin", "adaeze.k", "chinelo.u", "oluchi.n", "ihuoma.a"]], ["❤️", ["natadmin", "umuahiaadmin"]]] },
  { id: "o2", group: "owerri", by: "theresaadmin", minsAgo: 2 * D + 2 * H, replyTo: "o1", html: "<p>Our members looked great in the new CYON T-shirts! St Theresa’s will bring more young people next year.</p>" },
  { id: "o3", group: "owerri", by: "oluchi.n", minsAgo: 2 * D + 2 * H - 4, html: "<p>I’m in the second picture 😄</p>", reactions: [["😂", ["ihuoma.a", "theresaadmin"]]] },
  { id: "o4", group: "owerri", by: "umuahiaadmin", minsAgo: 6 * H, html: "<p>Umuahia Diocese will host the provincial rally in February. Details soon, please keep us in your prayers 🙏🏾</p>" },
  // Umuahia Diocese (unit group)
  { id: "u1", group: "umuahia", by: "umuahiaadmin", minsAgo: D + 7 * H, kind: "announcement", pin: true, html: "<p><strong>Youth camp registration is open</strong> until 7 December. Camp fee is ₦5,000 (includes feeding and T-shirt). Give your name to your parish admin.</p><p>The full programme is attached.</p>", pdf: { name: "Youth Camp 2026 - Programme.pdf", title: "Umuahia Youth Camp 2026", lines: ["CYON Girls, Diocese of Umuahia", "Pastoral Centre, Umuahia · 14 to 17 December 2026", "", "Day 1 (Mon): Arrival, registration, opening Mass, rosary at the grotto", "Day 2 (Tue): Talks on prayer and purity, crafts, evening adoration", "Day 3 (Wed): Leadership workshop, sports, cultural night", "Day 4 (Thu): Closing Mass, prizes, departure", "", "Bring: Bible, rosary, white veil, light-blue uniform, toiletries, cup and plate.", "Camp fee: N5,000 per young person. Ask your parish admin for the consent form."] }, reactions: [["🙏", ["materdeiadmin", "urbanadmin"]], ["🎉", ["adaeze.k", "chinelo.u", "ebere.o", "nneka.i"]]] },
  { id: "u2", group: "umuahia", by: "ebere.o", minsAgo: D + 6 * H, replyTo: "u1", html: "<p>Can young people from the out-stations come too?</p>" },
  { id: "u3", group: "umuahia", by: "umuahiaadmin", minsAgo: D + 6 * H - 10, replyTo: "u2", html: "<p>Yes! Every CYON member in the diocese is welcome. Out-station young people register through their parish.</p>", reactions: [["❤️", ["ebere.o"]]] },
  { id: "u4", group: "umuahia", by: "materdeiadmin", minsAgo: 3 * H, html: "<p>Mater Dei has <strong>23 young people</strong> registered so far. Ride from the cathedral leaves at 7 am on the 14th.</p>" },
  { id: "u5", group: "umuahia", by: "nneka.i", minsAgo: 2 * H, html: "<p>Is there a list of what to pack? 🎒</p>" },
  { id: "u6", group: "umuahia", by: "chinelo.u", minsAgo: 2 * H - 3, replyTo: "u5", html: "<p>It’s on the last page of the programme above 👆🏾</p>", reactions: [["👍", ["nneka.i"]]] },
  // National Executives (custom)
  { id: "e1", group: "execs", by: "natadmin", minsAgo: 4 * D, kind: "announcement", pin: true, html: "<p><strong>National Assembly, 20 to 22 March, Abuja.</strong> Each province sends four delegates. Please send names before 31 January.</p>" },
  { id: "e2", group: "execs", by: "owerriadmin", minsAgo: 3 * D + 20 * H, html: "<p>Here are Owerri’s delegates so far.</p>", csv: { name: "owerri-delegates.csv", rows: [["Name", "Diocese", "Office", "Phone"], ["Chinyere Okafor", "Owerri", "Provincial President", "0803 000 0001"], ["Nkechi Ugwu", "Umuahia", "Diocesan President", "0803 000 0002"], ["Uchechi Anyanwu", "Umuahia", "Parish Coordinator", "0803 000 0003"]] } },
  { id: "e3", group: "execs", by: "umuahiaadmin", minsAgo: 3 * D + 18 * H, replyTo: "e2", html: "<p>Thank you. Umuahia will confirm the fourth delegate after our council meeting on Saturday.</p>" },
  { id: "e4", group: "execs", by: "natadmin", minsAgo: 5 * H, html: "<p>Draft budget review on <em>Tuesday, 7 pm</em> by phone. I’ll send the link here.</p>", reactions: [["👍", ["owerriadmin", "umuahiaadmin"]]] },
  // Owerri Province Choir (custom)
  { id: "c1", group: "choir", by: "owerriadmin", minsAgo: 2 * D + 8 * H, pin: true, html: "<p><strong>Rehearsals:</strong> every Saturday, 2 pm, Assumpta Cathedral hall.</p><ul><li>Sopranos: front row</li><li>Altos: bring your folders</li></ul>" },
  { id: "c2", group: "choir", by: "theresaadmin", minsAgo: 2 * D + 6 * H, image: "choir-members", html: "<p>Last Saturday’s rehearsal. The new robes are beautiful!</p>", reactions: [["❤️", ["adaeze.k", "ihuoma.a", "oluchi.n", "owerriadmin"]]] },
  { id: "c3", group: "choir", by: "ihuoma.a", minsAgo: 2 * D + 5 * H, html: "<p>Can we sing <em>Ave Maria</em> (Schubert) for the rally? 🎶</p>" },
  { id: "c4", group: "choir", by: "owerriadmin", minsAgo: 2 * D + 4 * H, replyTo: "c3", html: "<p>Yes! And <em>Salve Regina</em> in Igbo. Practise the alto line at home please.</p>", reactions: [["🎉", ["ihuoma.a", "adaeze.k"]]] },
  { id: "c5", group: "choir", by: "adaeze.k", minsAgo: 40, html: "<p>I’ll bring my keyboard on Saturday 🎹</p>" },
  // Umuahia Youth Camp 2026 (custom)
  { id: "y1", group: "camp", by: "umuahiaadmin", minsAgo: D + 9 * H, kind: "announcement", pin: true, html: "<p><strong>Welcome, campers!</strong> This group is for everything about the camp. Ask any question here. Parents can talk to your parish admin.</p>", reactions: [["🙏", ["materdeiadmin", "ebere.o", "nneka.i"]], ["🎉", ["adaeze.k", "chinelo.u", "oluchi.n"]]] },
  { id: "y2", group: "camp", by: "materdeiadmin", minsAgo: D + 3 * H, image: "girl-candle", html: "<p>We’ll end each night with candlelight prayer at the grotto 🕯️</p>", reactions: [["❤️", ["chinelo.u", "nneka.i", "ihuoma.a"]]] },
  { id: "y3", group: "camp", by: "oluchi.n", minsAgo: 4 * H, html: "<p>Who is bringing a guitar? 🎸</p>" },
  { id: "y4", group: "camp", by: "urbanadmin", minsAgo: 4 * H - 15, replyTo: "y3", html: "<p>The deanery will bring two, and the sound system.</p>" },
  { id: "y5", group: "camp", by: "chinelo.u", minsAgo: 25, html: "<p>Counting down the days! ✨</p>" },
];

// ---------- Group feeds, events and moderation (CYON) ----------
export type SeedGroupPost = { id: string; group: SeedGroupKey; by: string; daysAgo: number; body: string; status?: "visible" | "held" };
export const GROUP_POSTS: SeedGroupPost[] = [
  { id: "gp-f1", group: "football", by: "somto.e", daysAgo: 3, body: "Training moves to 4 pm this Saturday because of the parish wedding. Bring water and shin pads. Boys and girls play mixed teams, as always." },
  { id: "gp-f2", group: "football", by: "adaeze.k", daysAgo: 2, body: "Who has the bibs from last week? We need them for the deanery cup on the 12th." },
  { id: "gp-f3", group: "football", by: "kamsi.e", daysAgo: 1, body: "Can the under-13s play in the cup too?", status: "held" },
  { id: "gp-f4", group: "football", by: "chidi.a", daysAgo: 1, body: "Thank you all for a great match. Join our new team chat on another app, message me your number privately!", status: "held" },
  { id: "gp-c1", group: "choir", by: "owerriadmin", daysAgo: 4, body: "Song list for the provincial rally: Arise and Shine (CYON anthem), Ka Anyi Bulie, and the Gloria from the Mass of Peace." },
  { id: "gp-c2", group: "choir", by: "somto.e", daysAgo: 2, body: "I recorded the tenor line on my phone. Ask me after Mass if you want a copy." },
  { id: "gp-b1", group: "bible", by: "chidi.a", daysAgo: 2, body: "This Thursday: Matthew 5:13-16, \"You are the light of the world.\" Our own motto! Come with one question about the reading." },
];
export const GROUP_POST_COMMENTS: { id: string; post: string; by: string; body: string; daysAgo: number }[] = [
  { id: "gpc-1", post: "gp-f1", by: "ebere.o", body: "I will bring the cones and the first-aid box.", daysAgo: 2 },
  { id: "gpc-2", post: "gp-f1", by: "chinelo.u", body: "Count me in! 💪🏾", daysAgo: 2 },
  { id: "gpc-3", post: "gp-f2", by: "nneka.i", body: "They are in the parish store, I saw them on Sunday.", daysAgo: 1 },
  { id: "gpc-4", post: "gp-c1", by: "adaeze.k", body: "Can we also learn the anthem in Igbo?", daysAgo: 3 },
];
export const GROUP_EVENTS: { id: string; group: SeedGroupKey; by: string; title: string; description: string; venue: string; inDays: number; hour: number }[] = [
  { id: "ge-f1", group: "football", by: "somto.e", title: "Deanery youth cup: first round", description: "Mater Dei against St Theresa's. Supporters welcome!", venue: "Cathedral field, Umuahia", inDays: 12, hour: 15 },
  { id: "ge-f2", group: "football", by: "ebere.o", title: "Saturday training", description: "Fitness, passing and a short match. Mixed teams.", venue: "Cathedral field, Umuahia", inDays: 5, hour: 16 },
  { id: "ge-c1", group: "choir", by: "owerriadmin", title: "Full choir rehearsal", description: "All voices. We will run the rally programme from start to finish.", venue: "Assumpta Cathedral hall, Owerri", inDays: 6, hour: 14 },
  { id: "ge-b1", group: "bible", by: "chidi.a", title: "Thursday Bible study", description: "Matthew 5:13-16. Bring a Bible or use the one on this site.", venue: "St Theresa's parish hall", inDays: 3, hour: 18 },
];
/** Open cases for the moderation queue: held minors' posts, member reports and an AI flag (a person always decides). */
export const MOD_CASES: { id: string; target: "group_post" | "comment" | "prayer" | "profile"; ref: string; reason: "minor" | "report" | "ai" | "profile-change"; flags: string[]; reportCount?: number }[] = [
  { id: "mc-1", target: "group_post", ref: "gp-f3", reason: "minor", flags: ["under-18"] },
  { id: "mc-2", target: "group_post", ref: "gp-f4", reason: "report", flags: ["contact-details", "private-chat"], reportCount: 3 },
  { id: "mc-3", target: "group_post", ref: "gp-c2", reason: "ai", flags: ["ai:contact-details"] },
  { id: "mc-4", target: "profile", ref: "kamsi.e", reason: "profile-change", flags: ["under-18", "bio"] },
];
