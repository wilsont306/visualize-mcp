// The English words nobody has to look up: those of a bright five-year-old and of a grandmother. A word that some course
// teaches as a term of its own is left out, however common it is (cell, atom, function, index). Words made from these
// (their plurals, moved, mover, unmoved, halfway) are left out too: everyday, in plain.js, makes them. Words of one or two
// letters count as everyday; those here are the ones others are made from (goes, doing).
export const EVERYDAY = new Set(
  `
  a ability able about above absence absolute accident accompany accomplish according accurate accuse ache achieve
  acknowledge acquire across act action active activity actual add additional address adequate adjust admire admit adopt
  adult advance adventure advice aeroplane affect afford afraid afresh after again against age agency agenda agent
  aggressive ago agree ahead aid aim air aircraft alarm album alcohol alert alike alive all allergic allergy allow
  almost alone along alphabet alphabetical already also alter although always am amateur amaze ambition ambulance among
  amount an anchor ancient and anew angle angry animal animate animation ankle anniversary announce annoy annual another answer
  ant anticipate anxiety anxious anybody anyone anything anyway anywhere apart ape apology app apparent appeal apple
  appoint appreciate approach approve approximately april apron arch architect are area argue argument arise arm around
  arrange arrest arrival arrive arrow art article artificial artist as ash aside ask asleep aspect assemble assist
  associate assume asthma at ate athlete atmosphere attach attack attempt attend attention attic attitude attract
  audience august aunt author automatic autumn available average avocado avoid awake award aware away awful awkward ax axe axle
  baby
  back bacteria bad badge bag baggage bait bake balance balcony bald ball ballet balloon ballot ban banana band bandit bang bank
  bar barbecue bare bark barn barrel base basic basis basket bat batch bath bathe battery battle bay be beach bead beak beam
  bean bear beard beast beat beauty beaver became because become bee beef beetle before beg began begin begun behave
  behavior behaviour behind belief believe bell belong below belt bench bend beneath benefit bent beside bet beyond
  bicycle big bike bill billion bin bind biology bird birth biscuit bit bite black bladder blade blame blank blanket
  blast blaze
  bleed blend bless blew blind blink block blog blond blood bloom blossom blow blown blue blueberry blunt blur blush
  board boast boat body boil bold bolt bomb bone bonfire book boot border bore born borrow boss both bottle bottom
  bought bounce bound bow bowel bowl box boy bracelet braid brain brake branch brand brave bread break breath breathe
  breeze
  brew brick bride bridge brief bright brilliant bring brittle broad broadcast broccoli broke bronze broom broth brought brown
  browser
  brush bubble bucket buckle bud buffalo bug build built bulb bulge bulk bull bulldozer bump bun bunch bundle burden
  burglar burn burnt burst bury bus bush bust but butcher butterfly buy buzz by cab cabbage cabin cable cactus cage cake
  calculate calculator calendar calf call calm came camel camera camp campaign campus can canal cancel cancer candidate candle
  candy canoe cap capacity capital captain caption capture car caramel caravan card cardigan care cargo carnival carpenter
  carriage cart cartoon carve case cash castle cat catch category caterpillar caught cause caution cave cavity ceiling
  celebrate celebration celebrity cellar cement cent centimeter centimetre central centre century cereal ceremony
  certain chain chair chalk challenge chamber champion chance change channel chapter character characteristic charcoal
  charge charm chart chase chat cheap cheat check cheek cheer cheese chef chemical chemist chemistry cherry chess chest
  chew chick chief child children chill chimney chimpanzee chin chip chisel chocolate choice choir choke choose chop chord
  chore
  chose chubby chunk church cinema cinnamon circle circumstance circus citizen city civil civilian claim clamp clan
  clap clash
  class classic claw clay clean clear clerk clever click cliff climate climb cling clinic clip cloak clock close closet
  cloth clothespin cloud clown club clue clumsy cluster coach coal coarse coast coat cobweb coconut code coffee coffin
  coil coin colander cold collapse collar colleague collect collection college colony color colour column comb combat
  combination combine come comfort comic command comment commit committee common communicate community commuter compact
  companion company compare compass competition complain complaint complete complex complicated compose compost computer
  concentrate concept concern concert conclude concrete condition confidence confident confirm conflict confuse
  congratulate congratulation connect connection conscious consequence consequently consider consideration consist
  consistent constant construct construction consult consumer contact contain content contest continent continue
  contract contrast contribute contribution control convenient conventional conversation conveyor convince cook cookie
  cool cooperate cooperation cope copper coral cord core cork corn correct corridor cost costume cottage cotton cough
  could couldn council count country couple coupon courage course court cousin cover cow crab crack cradle cram crane crash
  crater crawl crayon crazy cream create creation creative creature credit creep crescent crew cricket crime criminal
  crinkle crisp critic critical criticism crochet crocodile crop cross crow crowd crown crucial cruel cruise crumb
  crumple crunch crush crust cry crystal cub cube cucumber cuff cultivate cultural culture cup cure curious curl
  currency current curse curtain curve cushion custom cut cute cycle cyclist dad daffodil dairy daisy dam damp dance
  danger dangerous dare dark darling dart dash date daughter dawn day dead deaf deal dear death debate debt december
  decent decide decision deck declare decline decorate decoration dedicate deep deer defeat defence defend defense
  define definite definition degree delay delete delicate delicious deliver demand demonstrate demonstration dense dent
  dentist deny department departure depend dependent deposit depth describe description desert deserve design desire
  desk despair desperate despite dessert destination destroy detail detect detective determine develop device devil
  devote dew diagonal dialogue diamond diary dice did didn die diet differ difference different difficult dig dignity
  dim dime dimension dimple dinner dinosaur dip diploma direct direction director dirt disabled disagree disappear
  disappoint disaster disc discount discussion disease disgust dish disk dismiss disorder display dispute dissolve
  distance distant distinct disturb ditch dive diverse diversity divide divorce dizzy do doctor document doesn dog doll
  dollar dolphin dome domestic dominant dominate domino don done doodle door dose dot double doubt dough down dozen
  draft drag dragon drain drama dramatic drank drastic draw drawn dream dress drew dribble drift drill drink drip drive
  drizzle droop drop drove drown drum drunk dry duck due dug dull dumb dump duration during dust duty dynamic each eager
  eagle ear earn earth earthquake ease east eastern eat echo economic economy edge edit edition editor educate education
  effect effective efficient effort egg eight eighteen eighth either elastic elbow elderly elect election electric
  electronic elegant elephant elevator eleven eleventh eliminate else email embarrass embroidery emerge emergency
  emotion emotional emphasis emphasize empire employ employee empty enable encounter encourage end endure enemy energy
  engage engine engrave enhance enjoy enormous enough ensure enter entertain enthusiasm entire entrance entry envelope
  environment episode equal equip era erase errand error escalator escape especially essay essential establish estimate etc eve
  event eventual everybody everyday everyone everything everywhere evidence evident evil evolve exact exaggerate exam
  examination examine example exceed excellent except exception exchange excite exclude exclusive excuse execute
  exercise exhaust exhibit exist existence exit expand expect expectation expense expensive experience experiment expert
  explain explanation explode explore explosion explosive export expose express expression extend extensive extent
  external extra extreme eye eyebrow fable face facility fact fade fail failure faint fair faith fake fall false fame
  familiar famous fan fancy far farm fashion fast fat fatal fate faucet fault favor favorite favour favourite fear feast
  feather feature february fed feed feel feet fell fellow felt female fence fern festival fetch fever few fiction field
  fierce fifteen fifth fifty fig fight figure file fill film filter fin final finance financial find fine finger fire
  firm first fish fist fit five fix fizz flag flame flannel flap flash flask flat flavor flavour flea fleet flesh flew
  flexibility flexible flight fling flip float flock flood floor flop flour flow flown flu fluff flute fly foam focus
  fog fold folk follow food fool foot for forbid force forehead foreign fork form formal fort forth fought found
  foundation fountain four fourth fox fragile frame free freedom freeze frequent fresh friday fridge friend frighten
  fringe frog from front frost frown froze fruit frustrate fry fudge fuel full fun fund fundamental funeral fungus
  funnel fur furious furnace furniture fuss fuzzy gadget gain gale gallery gallon gallop gamble game gang gap garage
  garbage garden garlic gas gasoline gasp gate gather gauge gave gaze gear geese gender general generation generous
  genie
  genius gentle genuine germ gesture get ghost giant gift giggle gimmick giraffe girl give glad glance glass gleam glide
  glitter global globe gloomy glove glow glue go goal goat god goggles gold golf gone good goodbye goose gossip got
  govern gown grab grace grade gradual grain gram grand grandfather grandma grandpa granite granny grant grape graph
  graphics
  grasp grass grateful grave gravel gravity gray graze grease great greedy green greet grew grey grid grief grill grin
  grind grip grit grocery ground group grow grown growth guarantee guard guess guest guide guilt guinea guitar gulf gulp
  gum gun gust gut guy gym gymnast habit habitat had hadn hail hair half hall halt halve ham hamburger hammock hamster
  hand handicap handkerchief handle hang happen happy harbor harbour hard hardware hare harm harness harsh harvest has
  hasn hasty hat hatch hate haul have hawk hay hazard he head heal health heap hear heard heart heat heaven heavy hedge
  heel height held helicopter hello helmet help hem herd here heritage hero herself hesitate hid hide high hike hill him
  himself hinge hint hip hire his historian historic historical hit hive hobby hockey hoist hold hole holiday hollow
  home honest honey honor honour hood hoof hook hoop hop hope horizon horn horrible horror horse hose hospital host
  hostile hot hotel hound hour house hover how howl hug huge hum human humble humor hundred hung hungry hunt hurricane
  hurry hurt husband hut hydrant hygiene i ice iceberg icicle idea ideal identical identification identify identity if
  igloo ignore ill illegal illusion illustrate illustration image imagination imagine imitate immediate immigrant impact
  impatient imply import importance impose impossible impress impression impressive improve impulse in inch incident
  include income increase incredible indeed independence independent indicate indication individual indoors industry
  inevitable infant infect infection infinite inflate influence inform information ingredient inherit initial injure ink
  inn innocent innovation inquiry insect insert inside insight insist inspect inspire install instance instant instead
  instinct institution instruct instruction instructor instrument insult insurance intelligent intend intense intensity
  intent intention interest interfere interior internal internet interpret interrupt interview intestine into introduce
  introduction invade invent invention invest investigate investigation invisible invitation invite involve iron
  irritate is island isn isolate issue it itch item itself ivy jacket jail jam january jar jaw jealous jeans jelly jerk
  jet jewel jigsaw job jog join joint joke journalist journey joy judge jug juice july jump junction june jungle junior
  junk jury just jut kangaroo kayak keen keep kennel kept ketchup kettle key kick kid kidney kill kilo kind kindergarten
  king kingdom kiss kit kitchen kite kiwi knead knee kneel knew knife knight knit knob knock knot know knowledge known
  knuckle koala lab label labor lace lack lad ladle ladybug laid lain lake lamb lame lamp land landscape lane language
  lantern lap large lash last latch late laugh laughter launch laundry lava law lawn lay lazy lead leadership leaf leak
  lean
  leap learn learnt leash least leather leave lecture led left leg legal leisure lemon lemonade lend length lens lent
  lentil less lesson let lettuce level lever liberty licence license lick lid lie life lift light lightning like lily
  limb lime limit limitation limp line link lion lip liquid list lit literally literature litre little live lizard load
  loaf loan lobster local locate location lock locket log lollipop lonely long look loop loose lopsided lord lorry lose
  loss lost lot loud love low loyal loyalty luck luggage lullaby lump lunch lung luxury lying machine mad made magazine
  magic magician magnet magnificent mail main maintain major make male mall mammal man mane manual manufacture map maple
  marble march margin marinate mark market marriage marry marsh mash mask mass massive master mat match material math
  mathematics mattock mattress mature max may maybe mayor maze me meadow meal mean meant measure meat mechanic medal
  medicine medium meet melody melon melt member memory mend mental mention mentor menu meow merchant mercy merely merge
  merit
  merry mesh mess met metal method metre mice microphone microscope microwave middle midnight might mild mile military
  milk mill million min mind mine minister minor mint minus minute miracle mirror miserable misery miss mission mist
  mitten mix mixture moan mob mobile mode model modern modify moisture mom moment monday money monitor monkey monster
  month monument mood moon mop moral more morning mortgage mosaic mosquito moss most moth motion motivate motive motor
  mound mount mountain mouse moustache mouth move movie much mud muffin mug multiple mum muscle museum mushroom music
  musical musician must mustard mustn mutual my myself mystery myth nail naked name nap napkin narrow nasty nation
  native natural nature naughty navy near nearby neat necessary necessity neck nectar need needle negative neglect
  negotiate neighbor neighbour neither neon nephew nerve nervous nest net neutral never new newspaper next nib nice
  nickel nickname niece night nightmare nine ninety ninth no noble nobody nod noise none noodle noon noose nor normal
  north northern nose nostril not note notion nought novel november now nowadays nuclear number numerous nurse nut
  nutmeg
  nutrition oak oar oat obey object objection objective observe obstacle obtain obvious occasion occasional occupation
  occupy occur ocean october octopus odd of off offensive official often oh oil ointment okay old olive omelette on once
  one ongoing onion online onto open operate operation opinion opportunity oppose opposite optimistic option optional or
  orange orbit orchard orchestra order ordinary organ organisation organise organization organize origami origin
  original other ought ounce our ourselves out oval oven over overwhelm owe owl own ownership oxygen pace pack pad
  paddle page paid pail pain paint pair palace pale palm pan pancreas panda panel panic pant paper parachute parade
  paragraph
  parcel parent park parrot parsley part partial participant participate particular partner pass passenger passion
  passive past pasta paste pastime pastry pat patch path patience patient patrol pattern pause paw pay pea peace peach
  peak pear pearl pebble peck peculiar pedal peek peel peep peer peg pen penalty pencil pendulum penguin pennant people
  pepper per perceive percentage perception perfect performance perfume perhaps period permanent permit personal
  persuade pet petal petrol philosophy phone photo phrase physical physician physics piano pick pickle picnic picture
  pie piece pig pigeon pile pill pillar pillow pilot pin pinch pine pink pint pioneer pipe pirate pit pitch pizza place
  plague
  plaid plain plan plane planet plank plant plaster plastic plate plateau platform play plead please pleasure pleat
  pledge plenty pliers plot plough plow plug plum plump plunge plus pocket poem poet poetry point poison poisonous poke
  polar
  pole police polish polite politician politics pollute pollution pond pony pool poor pop popular population porcelain
  porch pork porridge port portion portrait position positive possess possession possibility possible post pot potato
  potential pouch pound pour poverty powder power practical practice practise praise pram pray precious precise predict
  prediction prefer preference pregnancy pregnant prejudice preparation prepare prescribe prescription presence present
  presentation preserve president press pressure presumably pretend pretty prevail prevent previous price prick pride
  priest primarily primitive prince principal principle print prior prism prison privacy private privilege prize probability
  probably problem procedure proceed process procession produce product profession professional professor profile profit
  profound program programme progress prohibit project prolong prominent promise promote promotion prompt prone
  pronounce proof propeller proper property proportion proposal propose prospect prosper protect protection protest
  proud prove provide provision provoke psychological public publication publish pudding puddle puff pull pulley pulse
  pump pumpkin punch punish pupil puppet puppy purchase pure purple purpose purse pursue pursuit push put puzzle
  pyramid quack
  qualify quality quantity quarrel quarry quart queen question queue quick quiet quilt quit quite quiz quota quote
  rabbit raccoon race racial rack racket radar radiator radical radio radish raft rag rage rail rain raise raisin rake
  ramp ran ranch rang rapid rare rash raspberry rat rate rational rattle raw ray razor reach read real realise realistic
  realize rear reason rebel receipt receive recipe recipient reckon recognise recognition recognize recommend recommendation
  recruit rectangle red reduce reel refer referee reference reflect refrigerator refugee refuse regard region regional register
  regret regular regulate rehearse reinforce reject rejoice relation relative relax release relevant relief religion
  religious reluctant rely remedy remote render rent repeat reply representative reputation request require rescue
  resemble residence resident resist respect respond response responsible rest restaurant restriction result resume
  retain reveal revenge revise revive revolution reward rhinoceros rhyme rhythm rib ribbon rice rich rid riddle ride
  ridiculous right rigid rim ring rink rinse riot rip ripe ripple rise risk ritual rival river road roam roar roast rob
  robe robin robot rock rocket rod rode role roll romantic roof room rooster root rope rose rot rough round route
  routine row royal rub rudder rude rug ruin rule rumble run rung rush rust sack sacred sacrifice sad saddle safe safety
  sag said sail sailor salad salary sale salmon salt same sample sand sandal sandwich sang sank santa sat satellite
  satisfaction satisfy saturday sauce sausage save saw say scale scan scandal scar scarce scare scarf scatter scenario
  scene scent sceptical schedule scheme scholar school science scientific scientist scissors scold scoop scooter scope
  score scout scrap scrape scratch scream screen screw scroll scrub sculpture sea seal seam search seat sec second
  secret section secure security see seek seem seldom select selection selfish sell send sense sensible sensitive sent
  sentence sentiment separate separation september series serious servant serve service session set settle seven seventh
  seventy several severe sew shade shadow shaft shake shall shallow shame shampoo shape share shark sharp shave shawl
  she sheep sheet shelf shell shelter shepherd shield shift shin shine ship shirt shiver shock shoe shone shook shoot
  shop
  shore short shot should shouldn shout shovel show shown shrank shrimp shrink shrug shrunk shuffle shut sick side sieve
  sift sigh sight sign signal significance significant silence silent silk silly silver similar simmer simple simplify
  since sincere sing single sink sip sir sister sit site situation six sixth sixty size skate skeleton skeptical sketch
  skewer ski skid skill skin skip skirt skull sky slab slack slam slap slave sled sledge sleep sleeve sleigh slender
  slept slice slid slide slight slim slime sling slip slit slogan slope slot slow slug sly small smart smash smear smell
  smelt smile smoke smooth snack snag snail snake snap snatch sneak sneeze sniff snore snow snowflake so soak soap soar
  sober soccer social society sock socket sofa soft software soil sold sole solid solution solve some son song soon
  sophisticated sore sorry sort sought soul sound soup sour source south southern space spacious spade spaghetti
  spanner spare
  spark sparkle sparrow spatula speak spear special specialist spectacle spectacular spectator spectrum speculate speech
  speed spell spend spent sphere spice spider spike spill spin spinach spine spiral spirit spiritual spit splash split
  spoil spoke sponge sponsor spontaneous spool spoon sport spot spouse sprang spray spread spring sprinkle sprout spy
  square squash squat squeak squeal squeeze squirrel squishy stab stability stable stack stadium staff stage stain stair
  stake stale stalk stamp stand standard star stare start startle starve state station statistics statue stay steady
  steal steam steel steep steer stem step stick stiff still stimulate sting stir stitch stock stole stomach stone stood
  stool stop storage store storm stove straight strain strand strange strap strategic strategy straw strawberry stream
  street strength stress stretch strict strike string strip stripe strive stroke stroll strong struck structural
  structure struggle strum stub stuck student studio study stuff stumble stump stung stunt stupid style subject submarine submit
  subsequent substantial substitute subtle suburb subway succeed success such suck sudden suffer sufficient sugar
  suggest suggestion suit sum summary sun sundial sung sunk super superb superficial superior supervise supper supply
  support suppose suppress supreme sure surface surgeon surgery surplus surprise surrender surround survey survival
  survive survivor suspect suspend suspicion sustain swallow swam swamp swan swap swarm sway swear sweat sweep sweet
  swell swept swift swim swing swipe switch swollen sword swore sworn swum swung symbol sympathy symptom syrup system
  table tablet tack tadpole tag tail tailor take tale talent talk talkative tall tambourine tame tan tangle tank tap
  tape target tart task tassel taste taught tax taxi tea teach teal team tear tease technology teddy teen teeth
  telephone telescope television tell temper temperature temple temporary tempt ten tend tendency tennis tension tent tentacle
  tenth terminal terrible territory terror test text than thank that the theatre their them theme themselves therapist
  therapy there therefore thermometer thermos thermostat these thesis thick thief thigh thimble thin think third thirsty
  thirteen thirty this thorn thorough those though thought thousand thread threat three threw thrive throat throne
  through throw thrown thud thumb thump thunder thursday ticket tickle tidal tide tie tiger tight tile till tilt timber
  time tin tip tire tissue title to toad toast today toe together toggle toilet told tolerate tomato tomb tomorrow ton
  tone tongs tongue tonight too took tool tooth top topic torch tore torment torn tornado tortoise toss total touch
  tough tour tourist towel tower town toxic trace track tractor trade tradition traditional traffic tragedy tragic trail
  train trait tram trampoline transfer transform translate translation transparent transport transportation trap trash
  travel tray treadmill treasure treat tree tremble tremendous trend trial triangle tribe tribute trick tricycle trigger
  trim trip triumph trivial trolley trombone trophy tropical trouble trousers trout trowel truck true truly trumpet trunk trust
  truth try tub tube tuck tuesday tug tulip tumble tuna tune tunnel turkey turmoil turn turnstile turtle tusk tutor
  tutorial
  tweezers twelfth twelve twenty twice twig twin twinkle twirl twist two tying type typical ugly ultimate umbrella
  unanimous uncle under underneath unfortunately uniform unique unite universal universe university until up urge urgent
  us use usual utility utter vacant vacation vaccine vacuum vague valid valley value valve van vanilla variation variety
  various vary vase vast vegetable vehicle veil velvet venture verbal verdict verse version very vest veteran
  veterinarian via victim victory video view vigorous village vine vinegar violate violence violent violet violin
  virtual virtue virus visible vision visit visitor visual vital vitamin vivid voice volcano volleyball volume voluntary
  volunteer vote voyage vulnerable waffle wag wagon waist wait waitress wake walk wall wallet walnut wand want war
  wardrobe warehouse warm warmth warn warrant was wash wasn wasp waste watch water wave wax way we weak wealth weapon
  wear weather weave web wedding wedge wednesday week weep weigh weight weird welcome welfare well went were western wet
  whale what wheat wheel wheelbarrow when where whereas wherever whether which while whip whirl whisk whisper whistle
  white who whole whom whose why wick wide widow width wife wig wiggle wild will win wind window windowsill wine wink
  winter wipe wire wisdom wise wish witch with within witness wizard wobble wok woke wolf woman womb women won wonder wood
  woof wool
  word wore work world worm worn worry worse worship worst worth would wouldn wound wow wrap wreath wreck wrench wrestle
  wring wrinkle wrist write written wrong wrote yard yarn yawn year yeast yell yellow yes yesterday yet yield yoga
  yogurt yolk you young youngster your yourself youth yummy zeal zebra zero zigzag zip zone zoo zoom
`.trim().split(/\s+/),
);
