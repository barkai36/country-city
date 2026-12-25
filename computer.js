/* The computer player: what it knows at each age, how it answers, and its face. */
let CATS;   // set by useLang in lang.js
const KIDS = {6:{name:'Pip',note:'Age 6'},12:{name:'Max',note:'Age 12'},18:{name:'Zoe',note:'Age 18'},30:{name:'Dan',note:'Age 30'},60:{name:'Ruth',note:'Age 60'}};
const AGES = [6,12,18,30,60];

/* One line per category, in the order of CATS.
   Each line: known at 6 / learned by 12 / learned by 18 / only adults know it.
   Within a group the most obvious answer comes first. Celebrities go by first name. */
const WORDS_EN = {
A:`Australia/Argentina,Austria/Albania,Algeria
Atlanta/Athens,Amsterdam/Austin,Auckland
Ant,Alligator/Antelope/Aardvark,Armadillo
Apple tree/Avocado,Aloe vera/Azalea,Asparagus
Airplane/Arrow,Alarm clock/Anchor
Alex,Adam/Andrew,Aiden/Anthony
Anna,Ava/Alice,Abigail/Amelia
Ariana Grande/Adele,Adam Sandler/Angelina Jolie,Anne Hathaway`,
B:`/Brazil,Belgium/Bulgaria,Bolivia
Boston/Berlin,Barcelona,Bangkok/Brussels,Budapest
Bear,Bird/Bat,Beaver/Badger
Banana,Broccoli/Bamboo,Basil/Begonia
Ball,Bed/Book,Bottle/Broom
Ben,Bobby/Brandon,Blake/Brian
Bella/Brianna,Brooke/Beatrice
Bruno Mars/Beyoncé,Billie Eilish/Brad Pitt,Britney Spears`,
C:`Canada,China/Cuba,Chile/Croatia,Colombia
Chicago/Cairo,Cape Town/Copenhagen,Cologne
Cat,Cow/Cheetah,Crocodile/Chinchilla
Carrot,Corn/Cactus,Clover/Chrysanthemum
Car,Cup/Chair,Clock/Candle
Charlie/Chris,Caleb/Connor
Chloe/Charlotte,Claire/Caroline
Cristiano Ronaldo/Chris Hemsworth,Cardi B/Cate Blanchett`,
D:`/Denmark/Dominican Republic/Djibouti
Dallas/Dublin,Denver,Dubai/Delhi
Dog,Duck/Dolphin,Deer/Dingo
Daisy,Dandelion/Daffodil/Dahlia
Door,Doll/Desk,Drum/Dice
Daniel,David/Dylan,Dominic/Derek
Daisy/Diana,Danielle/Daphne
Dwayne Johnson/Drake,Dua Lipa/Denzel Washington`,
E:`Egypt/England/Ethiopia,Ecuador,Estonia
//Edinburgh,El Paso/Eindhoven
Elephant,Eagle/Eel,Elk/Emu
/Eggplant/Eucalyptus,Elm/Echinacea
Eraser/Envelope,Earring/Easel
Ethan,Eli/Eric,Evan/Edward
Emma,Ella/Emily,Evelyn/Eleanor
/Ed Sheeran,Emma Watson/Eminem,Eddie Murphy`,
F:`France/Finland/Fiji
//Florence,Frankfurt/Fukuoka,Fez
Fish,Frog,Fox/Flamingo,Falcon/Ferret
/Fern,Fig/Foxglove/Forsythia,Freesia
Fork,Flag/Fan,Flashlight/Frame
Finn/Frank,Fred/Felix,Francis
/Faith,Fiona/Florence,Frances
//Florence Pugh,Frank Sinatra/Freddie Mercury`,
G:`/Germany,Greece/Ghana,Guatemala/Gabon
//Geneva,Glasgow/Guadalajara,Genoa
Goat,Giraffe,Gorilla/Gecko,Goose/Gazelle
Grapes,Grass/Garlic/Geranium,Ginger
Glue,Guitar/Glass,Glove/Globe
George/Gabriel,Grayson/Gavin,Greg
Grace/Gabby,Gianna/Gwen,Georgia
/Gal Gadot,Gordon Ramsay/George Clooney,Gwen Stefani`,
H:`/Hungary,Haiti/Honduras
/Houston,Honolulu/Hong Kong,Helsinki/Hamburg,Haifa
Horse,Hippo,Hamster/Hedgehog/Hyena
/Holly,Hibiscus/Hydrangea,Hyacinth/Hawthorn
Hat,Hammer/Helmet,Headphones/Hook
Henry,Harry/Hunter,Hudson/Howard
Hannah,Hailey/Hazel/Heather,Helen
/Harry Styles,Hugh Jackman/Halle Berry,Hailey Bieber/Harrison Ford`,
I:`India/Italy,Ireland,Israel/Iceland,Indonesia
/Indianapolis/Istanbul/Islamabad,Incheon
Iguana/Insect/Ibex,Impala
/Ivy/Iris/Impatiens
iPad/Iron,Ice skates/Inkwell
/Isaac,Ian/Ivan,Isaiah/Igor
Isabella/Ivy/Isla,Irene/Ingrid
/Ice Spice/Idris Elba,Ice Cube/Ian McKellen`,
J:`Japan/Jamaica/Jordan
/Jerusalem/Jakarta,Johannesburg/Jaipur,Jacksonville
Jaguar,Jellyfish/Jackrabbit/Jackal
/Jasmine/Juniper/Jacaranda,Jackfruit
Jar,Jacket/Jug,Jump rope/Jigsaw
Jack,Jacob/James,Josh/Julian
Julia/Jessica,Jasmine/Jennifer,Josephine
Jack Black/Justin Bieber,Jennifer Lopez/Johnny Depp,Jennifer Lawrence`,
K:`/Kenya/Kuwait,Kazakhstan/Kiribati,Kyrgyzstan
/Kansas City/Kyoto,Kuala Lumpur/Kyiv,Krakow
Kangaroo,Koala/Komodo dragon/Kingfisher,Kookaburra
/Kiwi,Kale/Kelp/Kohlrabi,Kumquat
Key,Kite/Knife,Keyboard/Kettle
Kevin/Kyle,Kai/Kenneth,Keith
Kate,Kayla/Katie,Kylie/Kimberly
Katy Perry/Kim Kardashian,Kylie Jenner/Keanu Reeves,Kendrick Lamar`,
L:`//Lebanon,Luxembourg,Libya/Laos,Latvia,Lithuania,Liberia
London,Los Angeles/Las Vegas/Lisbon,Liverpool/Lima
Lion,Lizard/Leopard,Lobster/Lemur
Lemon,Lettuce/Lavender,Lily/Lilac
Lamp,Lego/Ladder,Laptop/Lantern
Liam,Lucas/Logan,Leo/Lawrence
Lily,Lucy/Lauren,Layla/Laura
Lionel Messi/LeBron James,Lady Gaga/Leonardo DiCaprio`,
M:`Mexico/Morocco/Malaysia,Malta/Mongolia,Moldova
Miami/Moscow,Madrid/Milan,Melbourne/Manila,Marrakesh
Monkey,Mouse/Moose,Meerkat/Mongoose
Mango/Mint,Maple tree/Marigold,Magnolia
Mirror,Map/Mug,Microphone/Magnet
Max,Michael/Mason,Matthew/Marcus
Mia,Maya/Madison,Megan/Margaret
MrBeast/Michael Jackson,Miley Cyrus/Morgan Freeman,Matt Damon`,
N:`/New Zealand,Netherlands,Norway/Nigeria,Nepal/Namibia,Nicaragua
New York/New Orleans,Nashville/Naples/Nairobi,Nice
Narwhal/Newt/Nightingale/Numbat
/Nectarine/Nettle/Nasturtium
Nail,Necklace/Notebook,Needle/Napkin
Noah,Nick/Nathan,Nolan/Neil
Nora,Natalie/Nicole,Naomi/Nancy
/Neymar,Nicki Minaj/Natalie Portman,Nicole Kidman/Nicolas Cage`,
O:`//Oman
Orlando/Oklahoma City/Oslo,Ottawa/Osaka,Oxford
Octopus,Owl/Otter,Ostrich/Orangutan
Orange,Onion/Olive,Oak tree/Orchid,Oregano
Oven/Oar,Ornament/Ottoman
Oliver,Owen/Oscar/Otto,Omar
Olivia/Olive/Ophelia/Octavia
/Olivia Rodrigo/Oprah Winfrey,Owen Wilson/Orlando Bloom`,
P:`/Portugal,Poland,Peru/Philippines,Panama,Pakistan/Paraguay
Paris/Philadelphia,Phoenix/Prague,Pittsburgh/Porto
Pig,Penguin/Panda,Parrot/Porcupine
Pumpkin,Potato/Pine tree,Pineapple/Peony
Pencil,Pen/Phone,Pillow/Plate
Peter/Parker,Paul/Patrick,Phillip
Penelope/Paige,Piper/Phoebe,Paula
/Post Malone,Pink/Pedro Pascal,Paris Hilton,Paul McCartney/Penélope Cruz`,
Q:`/Qatar
//Quebec City/Quito
/Quail/Quokka/Quetzal
//Quinoa/Quince
/Quilt,Quarter/Quill
/Quinn/Quentin,Quincy
/Quinn//Queenie
//Quentin Tarantino,Queen Latifah/Questlove`,
R:`/Russia,Romania/Rwanda
/Rome/Rio de Janeiro,Raleigh/Rotterdam,Riga,Riyadh
Rabbit,Raccoon/Rhino,Rat/Reindeer
Rose/Raspberry,Radish/Rosemary,Rhubarb
Ring,Rug/Ruler,Remote control/Rope
Ryan/Robert,Ryder/Richard,Raymond
Ruby,Riley/Rachel,Rose/Rebecca
/Rihanna,Ryan Reynolds,Robert Downey Jr./Robert De Niro,Reese Witherspoon`,
S:`/Spain,Sweden,Switzerland/South Korea,Singapore,Scotland/Senegal,Slovenia
San Francisco/Seattle,Sydney,San Diego/Stockholm,Seoul/Santiago,Seville
Snake,Shark/Sheep,Squirrel/Seahorse
Strawberry,Sunflower/Spinach/Sage,Snapdragon
Spoon,Scissors/Shoe,Skateboard/Stapler
Sam/Sebastian,Steven/Simon,Scott
Sophia,Sarah/Samantha,Scarlett/Stephanie
/Selena Gomez,Shakira,Snoop Dogg/Scarlett Johansson,Serena Williams`,
T:`/Turkey,Thailand/Taiwan,Tunisia,Tanzania/Togo,Tajikistan
/Tokyo,Toronto/Tampa,Tel Aviv/Tallinn,Turin
Tiger,Turtle/Turkey,Toucan/Tarantula
Tomato,Tulip/Turnip/Thyme,Thistle
Table,Toothbrush/Television,Towel/Tent
Tom,Tyler/Thomas,Theo/Timothy
Taylor/Tessa,Tiffany/Teresa,Tara
Taylor Swift/Tom Holland,Tom Cruise/Tom Hanks,Timothée Chalamet`,
U:`USA/United Kingdom,Ukraine/Uganda,Uruguay/United Arab Emirates,Uzbekistan
///Utrecht,Ulaanbaatar,Uppsala
//Urchin (sea urchin)/Uakari,Umbrellabird
///Umbrella plant,Ube
Umbrella/Uniform,Ukulele/Urn
//Ulysses/Uriah,Umar
//Uma/Ursula,Uriel
/Usher/Usain Bolt,Uma Thurman`,
V:`/Vietnam,Venezuela/Vatican City/Vanuatu
/Venice,Vancouver/Vienna/Valencia,Venlo,Vilnius
/Vulture,Viper/Vole,Vampire bat
/Violet,Vanilla/Venus flytrap/Verbena
Vacuum/Vase,Violin/Vest
/Victor,Vincent/Vince,Vance
Violet/Victoria,Vanessa/Valerie,Vivian
/Vin Diesel/Viola Davis,Venus Williams/Vince Vaughn`,
W:`//Wales
Washington D.C./Winnipeg/Warsaw,Wellington/Wuhan
Wolf,Whale/Walrus,Worm/Wombat
Watermelon/Wheat,Willow tree/Wisteria/Wasabi
Window,Watch/Wallet,Wheel/Wrench
William/Wyatt,Wesley/Walter,Warren
/Wendy,Willow/Whitney,Winnie/Wanda
/Will Smith/Will Ferrell,Whoopi Goldberg/Winona Ryder`,
X:`
//Xi'an/Xiamen
//X-ray tetra/Xerus,Xenops
///Xeranthemum,Xanthosoma
Xylophone/Xbox
/Xavier/Xander/Xerxes
//Ximena,Xena/Xiomara
//Xochitl Gomez/Xavi,Xzibit`,
Y:`//Yemen
//York/Yokohama,Yangon,Yerevan
Yak//Yellowjacket
/Yam/Yucca/Yew,Yarrow
Yo-yo/Yarn,Yoga mat/Yacht
//Yusuf/Yosef,Yuri,Yves
//Yasmin,Yvonne/Yolanda,Yara
//Yo-Yo Ma/Yoko Ono,Yungblud`,
Z:`/Zimbabwe/Zambia
//Zurich/Zagreb,Zanzibar City
Zebra/Zebrafish/Zebu
/Zucchini/Zinnia
Zipper/Ziploc bag/Zither
Zach/Zane/Zion,Zayn
Zoe/Zara/Zelda
Zendaya/Zac Efron/Zayn Malik,Zoe Saldaña`
};
/* What adults think of first for boy; girl; celebrity. It differs by generation.
   A blank part means they use the main list above. */
const ADULT = {
30:{A:'Andrew,Austin;Ashley,Amanda;Adele,Adam Sandler',B:'Brandon,Brian;Brittany,Brooke;Beyoncé,Brad Pitt',C:'Chris,Cody;Courtney,Caitlin;Channing Tatum,Chris Evans',
D:'David,Dylan;Danielle,Destiny;Drake,Daniel Radcliffe',E:'Eric,Evan;Emily,Erin;Eminem,Emma Stone',F:'Frank,Felix;Faith,Fiona;Frank Ocean,Florence Pugh',
G:'Greg,Garrett;Gabrielle,Grace;George Clooney,Gwen Stefani',H:'Hunter,Henry;Hannah,Haley;Harry Styles,Hugh Jackman',I:'Ian,Isaac;Isabel,Ivy;Idris Elba,Ice Cube',
J:'Josh,Jake;Jessica,Jennifer;Justin Timberlake,Jennifer Lawrence',K:'Kyle,Kevin;Kayla,Katie;Kanye West,Kim Kardashian',L:'Luke,Logan;Lauren,Lindsay;Leonardo DiCaprio,Lady Gaga',
M:'Matt,Mike;Megan,Morgan;Miley Cyrus,Margot Robbie',N:'Nick,Nathan;Nicole,Natalie;Nicki Minaj,Natalie Portman',O:'Oliver,Owen;Olivia,Olive;Owen Wilson,Oprah Winfrey',
P:'Patrick,Paul;Paige,Paula;Paris Hilton,Pedro Pascal',Q:'Quentin,Quinn;Quinn,Queenie;Quentin Tarantino,Queen Latifah',R:'Ryan,Robert;Rachel,Rebecca;Rihanna,Ryan Gosling',
S:'Sam,Sean;Sarah,Samantha;Scarlett Johansson,Selena Gomez',T:'Tyler,Taylor;Taylor,Tiffany;Taylor Swift,Tom Hanks',U:';;Usher,Usain Bolt',
V:'Victor,Vincent;Victoria,Vanessa;Vin Diesel,Vanessa Hudgens',W:'Will,Wesley;Whitney,Wendy;Will Smith,Will Ferrell',X:';;',Y:';;',Z:'Zach,Zane;Zoe,Zara;Zac Efron,Zendaya'},
60:{A:'Alan,Arthur;Ann,Angela;Al Pacino,Audrey Hepburn',B:'Bob,Bill;Barbara,Betty;Barbra Streisand,Bruce Springsteen',C:'Charles,Craig;Carol,Cindy;Clint Eastwood,Cher',
D:'David,Donald;Debbie,Donna;Dolly Parton,Dustin Hoffman',E:'Edward,Ernie;Elizabeth,Ellen;Elvis Presley,Elton John',F:'Frank,Fred;Frances,Faye;Frank Sinatra,Freddie Mercury',
G:'George,Gary;Gail,Gloria;George Harrison,Goldie Hawn',H:'Harold,Howard;Helen,Heather;Harrison Ford,Humphrey Bogart',I:'Ian,Irving;Irene,Ida;Ingrid Bergman,Isabella Rossellini',
J:'John,Jim;Judy,Janet;John Lennon,Jane Fonda',K:'Ken,Keith;Karen,Kathy;Kevin Costner,Kirk Douglas',L:'Larry,Lou;Linda,Laura;Liza Minnelli,Lionel Richie',
M:'Mark,Mike;Mary,Margaret;Madonna,Marilyn Monroe',N:'Norman,Neil;Nancy,Norma;Neil Diamond,Nat King Cole',O:'Oscar,Otis;Olive,Opal;Oprah Winfrey,Olivia Newton-John',
P:'Paul,Peter;Patricia,Pam;Paul McCartney,Paul Newman',Q:'Quentin,Quincy;Queenie;Quincy Jones,Quentin Tarantino',R:'Richard,Ron;Ruth,Rose;Robert De Niro,Robert Redford',
S:'Steve,Stanley;Susan,Sandra;Sean Connery,Stevie Wonder',T:'Tom,Tim;Theresa,Tina;Tom Hanks,Tina Turner',U:';;Uma Thurman,Ursula Andress',
V:'Victor,Vernon;Vicki,Vera;Vivien Leigh,Van Morrison',W:'Walter,Wayne;Wendy,Wanda;Whitney Houston,Whoopi Goldberg',X:';;Xavier Cugat',Y:';Yvonne,Yolanda;Yoko Ono,Yul Brynner',Z:'Zachary;Zelda;Zsa Zsa Gabor'}};
const adult = (age,l,c) => {
  if(c<5||age<30) return [];
  /* Other languages: at 60 the computer prefers names and stars from the last, classic group; at 30 from the one before */
  if(LANG!=='en'){const g=groups(l,c);return age===60?(g[3].length?g[3]:g[2]):g[2].length?g[2]:g[1]}
  return (ADULT[age][l].split(';')[c-5]||'').split(',').filter(Boolean);
};
const allWords = (l,c) => [...new Set([...groups(l,c).flat(),...adult(30,l,c),...adult(60,l,c)])];
let WORDS, AZ;
const groups = (l,c) => {const g=(WORDS[l].split('\n')[c]||'').split('/').map(s=>s.split(',').filter(Boolean));while(g.length<4)g.push([]);return g};

/* The computer says the most obvious word it knows for its age. When the only words it knows are
   at the edge of that knowledge, it sometimes goes blank under pressure (less often at 60). */
function kidAnswer(l,c,age,rnd=Math.random){
  const lv=Math.min(AGES.indexOf(age),3), own=adult(age,l,c), g=groups(l,c).slice(0,lv+1), first=g.findIndex(x=>x.length);
  if(first<0) return '';
  if(!own.length && first===lv && rnd()<(age===60?.1:.25)) return '';
  const w=own.length?own:g[first];
  return w.length>1 && rnd()<.3 ? w[1] : w[0];
}

const face=age=>{
  const skin={6:'#f7c9a3',12:'#c98a5b',18:'#eab38c',30:'#d9a077',60:'#f3cdb0'}[age], shade={6:'#eab087',12:'#b27547',18:'#d99c72',30:'#c08558',60:'#e0b08e'}[age];
  const back={6:'<circle cx="20" cy="40" r="12" fill="#e2622f"/><circle cx="80" cy="40" r="12" fill="#e2622f"/>',12:'',18:'<path d="M20 88Q12 18 50 14T80 88z" fill="#4b2a6b"/>',30:'',60:'<circle cx="50" cy="17" r="13" fill="#b9bccb"/>'}[age];
  const hair={6:'<path d="M24 50Q22 18 50 18T76 50Q62 32 50 36T24 50z" fill="#e2622f"/>',12:'<path d="M23 44h54Q76 16 50 16T23 44z" fill="#2f7de1"/><path d="M50 38h40q0 8-8 8H50z" fill="#1b56a8"/>',18:'<path d="M25 52Q26 22 54 22 76 24 76 52 66 44 58 32 46 46 25 52z" fill="#4b2a6b"/>',30:'<path d="M24 50Q18 24 44 22 58 10 74 24 80 34 76 50 72 38 62 36 42 40 34 34 28 40 24 50z" fill="#5a3420"/>',60:'<path d="M23 56Q18 22 50 22T77 56Q74 38 50 34 26 38 23 56z" fill="#d3d5e0"/>'}[age];
  const extra={6:'<path d="M45 68h10v5H45z" fill="#fff"/>',12:'',18:'<g fill="none" stroke="#231942" stroke-width="2.5"><circle cx="40" cy="56" r="8"/><circle cx="61" cy="56" r="8"/><path d="M48 56h5"/></g>',30:'<path d="M24 58Q26 86 50 87T76 58Q70 66 62 64 50 60 38 64 30 66 24 58z" fill="#5a3420"/><path d="M41 69q9 8 18 0z" fill="#fff"/>',60:'<g fill="none" stroke="#d81e5b" stroke-width="2.5"><path d="M32 53h16q0 11-8 11t-8-11zM53 53h16q0 11-8 11t-8-11zM48 54h5"/></g>'}[age];
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${back}<path d="M16 100q4-18 34-18t34 18z" fill="${{6:'#ffcb2e',12:'#d81e5b',18:'#1c9c8c',30:'#2f7de1',60:'#7a4bb0'}[age]}"/><path d="M43 74h14v14H43z" fill="${shade}"/><ellipse cx="50" cy="56" rx="26" ry="27" fill="${skin}"/><path d="M62 33Q80 54 58 82 76 78 76 56 75 40 62 33z" fill="${shade}"/><circle cx="40" cy="56" r="3.4" fill="#231942"/><circle cx="61" cy="56" r="3.4" fill="#231942"/><path d="M40 67q10 11 20 0z" fill="#8c1d3f"/>${extra}${hair}</svg>`};

