// All event data in one place. Names use the "Ideas" column from the assessment sheets.

// Jury codes. Change the names here.
// A code with two "members" is shared by two teachers (they split the startups between them).
// The app then asks "who is scoring on this phone" after sign in.
export const JUDGES = {
  '101': { name: 'Ahsanullah Qureshi' },
  '102': { name: 'Mubeena Ahsan' },
  '103': { name: 'Dr. Hassan Abbas' },
  '104': { name: 'Kainat Majeed' },
  '105': { name: 'Dr. Samar Batool & Dr. Sehrish Bukhari', members: ['Dr. Samar Batool', 'Dr. Sehrish Bukhari'] },
};
export const JUDGE_CODES = Object.keys(JUDGES);
export const judgeName = (code) => JUDGES[code]?.name || `Code ${code}`;

export const CRITERIA = [
  { key: 'innovation', title: 'Innovation and originality', short: 'Innovation and originality', max: 15, hint: 'New idea or a clearly better way of doing something; creative use of resources' },
  { key: 'fit', title: 'Problem-solution fit and customer value', short: 'Problem-solution fit', max: 10, hint: 'Real problem or need, clear target customer, benefit to the customer' },
  { key: 'team', title: 'Team', short: 'Team', max: 10, hint: 'Complementary skills, clear roles, passion, coordination, all members able to explain the business' },
  { key: 'look', title: 'Business look', short: 'Business look', max: 15, hint: 'Booth design, branding, product display, cleanliness, professional appearance, overall first impression' },
  { key: 'executed', title: 'Executed part', short: 'Executed part', max: 15, hint: 'Actual progress: product made, customers served, sales or orders, proof of work done' },
  { key: 'model', title: 'Business model and viability', short: 'Business model and viability', max: 15, hint: 'Pricing, costs, revenue sources, profit potential, scalability, realistic plan' },
  { key: 'pitch', title: 'Pitch and Q&A', short: 'Pitch and Q&A', max: 10, hint: 'Clear, confident explanation in 2 to 3 minutes; honest, informed answers to questions' },
  { key: 'impact', title: 'Sustainability and social impact', short: 'Sustainability and social impact', max: 10, hint: 'Long-term continuity, ethical practice, benefit to community, environment or jobs' },
];
export const MAX = CRITERIA.map((c) => c.max);

export const RECOMMENDATIONS = [
  'Ready to launch as a real business',
  'Promising, needs more work',
  'Needs major improvement',
];

const SECTION_E = [
  ['Notely Bloom', 'Arpita, Fatima'],
  ['eesh.', 'Eesha Imran Shaikh'],
  ['FindmyPet', 'Ghulam Murtaza, Asad Ali, Tariq Mehmood'],
  ['Bringo', 'Hassan Ali, Sarfaraz Ali, Amjad Ali Abro'],
  ['Royal Nuts', 'Jawad Ali, Muneer, M. Taha'],
  ['DIGISTRA', 'Hamza Akhtar, Fahad Hussain, Karan, Inamullah'],
  ['Lifnex Lifestyle Coach', 'Muhammad Azaan, Muhammad Ameen, Neeraj Kumar'],
  ['AMY Tech Solutions', 'Mukesh, Yaqoob, Asadullah'],
  ['Glow Musse', 'Ain-Ul-Shuba, Prerina, Antra'],
  ['HerCare', 'Rida Ayaz, Radhika Kumari, Mahek'],
  ['Flow-ra', 'Sehrish Khemani, Divya Kingrani'],
  ['HisabKitab', 'Yash Raj, M. Yasir Imam, Ali Tawassul'],
  ['PulseMatch', 'Humeera, Anoosha, Rainuka, Zoya'],
];
const SECTION_F = [
  ['SAM Footwear', 'Ali Asghar, Abdul Sattar, Muhammad Muneeb'],
  ['RennovaAI', 'Arslan Ali, Muhammad Daniyal, Hunza Sandeela'],
  ['HariyalHub', 'Hajira Memon, Sumera Suandro, Shehroz Ali'],
  ['Asaaan Move', 'Maryam Khatoon, Hamadullah, Anand Saroop'],
  ['LocalBiz Solutions', 'Sajid Ali, Jeewan, Jameela'],
  ['Innovex Tech', 'M. Areeb, Mubashir, Shahvez Memon'],
  ['Dwell Eye', 'Mussadiq, Abdul Sami, Faizanullah'],
  ['Green Kabbar', 'Imran Khan, Parkash Kumar'],
  ['Mehfooz', 'Rehab Aijaz, Hafsa Javed, Sabahat'],
  ['WEARBACK', 'Sandesh, Umar Daraz, Aisha'],
  ['ZENVIX', 'Muhammad Usama, Hasnain Naveed, Muhammad Muddasir'],
  ['DRAVEN', 'Zainoor, Uzair, Aethbar'],
  ['BizSense', 'Salar Ali, Sameer, Babar Ali'],
  ['Khajoori', 'Halar, Attar'],
];

const build = (sec, rows) =>
  rows.map(([name, members], i) => ({
    id: `${sec}${i + 1}`,
    section: sec,
    group: i + 1,
    name,
    members,
    memberCount: members.split(',').length,
  }));

export const STARTUPS = [...build('E', SECTION_E), ...build('F', SECTION_F)];
export const TOTAL_PAIRS = STARTUPS.length * JUDGE_CODES.length;

export const band = (t) =>
  t >= 90 ? 'Excellent' : t >= 70 ? 'Good' : t >= 50 ? 'Satisfactory' : 'Needs improvement';
