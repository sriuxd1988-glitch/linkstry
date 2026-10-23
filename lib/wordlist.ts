/**
 * Short, common, easy-to-spell English words for passphrases ("correct-horse-battery-staple" style).
 * Deduplicated at load time; passphrase entropy is computed from the final list size.
 */
const RAW = `
able acid acorn actor adapt admit adopt adult agent agree ahead aisle alarm album alert alien alley allow alpha amber ample angle
ankle apple apron arch arena argue armor army aroma arrow art ashes aside atlas atom attic audio aunt autumn avoid awake award
bacon badge bagel baker balance ball bamboo banana band bank barn barrel basil basket batch beach beam bean bear beard beast
beauty bed beef bell belt bench berry bike bird birth biscuit bison blade blank blast blaze blend bless blind blink block bloom
blossom blue blush board boat body bolt bone bonus book boost boot border bottle bounce bowl box brain brake branch brass brave
bread breeze brick bride bridge brief bright brook broom brown brush bubble bucket buddy budget buffalo build bulb bundle bunny
burst bush butter button cabin cable cactus cake calm camel camera camp canal candle candy canoe canvas canyon cape captain car
card cargo carpet carrot cart castle cat cave cedar cell cereal chair chalk charm chart chase cheese cherry chess chest chicken
chief child chili chimney chip chorus circle citrus city civic clam clap class claw clay clean clerk click cliff climb clock
cloud clover club coach coast coat cocoa coconut code coffee coin comet comic coral cork corn cotton couch country cousin cover
cowboy crab craft crane crater crayon cream creek crew cricket crisp crop crown crumb crust cube cup curve cushion cycle
daisy dance dawn deer delta denim desert desk detail dial diamond diary dinner dish dock dog doll dolphin donkey door dove
dragon drama draw dream dress drift drill drink drum duck dune dust eagle earth easel echo edge eight elbow elder elephant
elm ember emerald empty energy engine equal error event exact exit expert fabric face fact fair falcon fame fancy farm feast
feather fence fern ferry fever fiber field fig film final finch fire first fish flag flame flash flat flavor fleet flint flock
flood floor flour flower fluid flute focus foam fog folk forest fork fort fossil fox frame fresh frog frost fruit fuel future
gadget galaxy game garage garden garlic gate gaze gecko gem genius gentle giant gift ginger giraffe glad glass glide globe glove
glow glue goat gold golf goose gorilla grace grain grape grass gravel gravy great green grid grill grin grove guard guest guide
guitar gulf habit hair half hall hammer hand happy harbor harp harvest hat hawk hazel head heart heat hedge helmet herb hero
heron hill hint hobby honey hood hook hope horizon horn horse host hotel hour house humble hunt husky hut ice icon idea igloo
image inch index ink inlet input iron island ivory ivy jacket jade jaguar jam jar jazz jeans jelly jewel job jog joke journal
joy judge juice jungle jury kayak keen kettle key kid kind king kite kitten kiwi knee knife knot koala label lace ladder lake
lamb lamp lane laptop large laser latch lava lawn layer leaf lemon lens leopard letter level lever library lift light lilac
lily lime linen lion liquid list lizard llama lobby lobster local lock lodge logic lotus loud lunar lunch lynx magnet maize
major mango manor map maple marble march market mask match meadow medal melody melon memo menu merit mesa metal meteor middle
milk mill mimic mind mineral mint minute mirror mist mixer model moment monkey month moon moose morning moss motor mountain
mouse mouth movie muffin mule museum music mustard myth nail name napkin narrow nation nature navy neck needle nest net never
nickel night ninja noble noodle north nose note novel number nurse nut oak oasis ocean octave offer olive omega onion open
opera orange orbit orchid order organ otter outer oven owl owner oxygen oyster pace paddle page paint palace palm panda panel
paper parade park parrot party pasta path patio peace peach peak pearl pebble pedal pelican pen pencil penguin pepper piano
picnic pie pig pigeon pillow pilot pine pink pipe pirate pizza planet plant plate plaza plum pocket poem point polar pond pony
poppy porch potato pottery powder prairie prize puffin pulse pumpkin puppy puzzle pyramid quail quartz queen quest quick quiet
quilt quiz rabbit raccoon radar radio raft rain rainbow raisin ranch range rapid raven razor ready recipe reef relay remote
rhino rhythm ribbon rice ridge ring ripple river road robin robot rocket rose rough round royal ruby rug ruler rumor saddle
safari sage sail salad salmon salt sand satin sauce scale scarf scene school scout screen script seal season seed shadow
shark shell shelf shield ship shirt shore shovel signal silk silver simple siren sister sketch ski sky sled sleep slice slope
smile smoke snack snail snake snow soap soccer sock sofa solar solid sonic soup south space spark sphere spice spider spike
spirit splash spoon sport spring spruce square squid stable stage stamp star steam steel stem step stick stone stool storm
story stove straw stream street stripe studio sugar suit summer summit sun sunset super surf swan sweater swift swing symbol
syrup table tablet taco tail talent tango tank tape target taxi tea teacher team temple tennis tent thunder ticket tide tiger
timber tiny toast token tomato tone tool tooth topic torch tortoise tower town toy track trail train treaty tree trend tribe
trophy truck trumpet tulip tuna tunnel turkey turtle tutor twig twin ultra umbrella uncle unicorn union unit upper urban vacuum
valley value vanilla vapor vase velvet vendor venus verse vessel video village vine violet violin visit vista vivid voice
volcano voyage wagon walnut walrus wand water wave wax wealth weather web wheat wheel whale whisper wild willow wind window
wing winter wizard wolf wonder wood wool world yacht yard yarn year yellow yoga yogurt young zebra zero zinc zone zoom
across acting active actual advice aerial afford agenda airport almond amazing anchor animal annual answer anyway apart
appear arcade arctic around arrive artist aspect assist athlete attach attend auction author autumn average awesome backup
baggage balcony ballet bandit banner barley basin battery bazaar beacon beaver become beetle before begin behave behind
belong beside better beyond binary blanket blender blizzard bonfire booklet border bottom boulder boxer bracket breakfast
breath bronze brother browser buckle buffet builder bullet burger butler cabinet cadet camper campus candid cannon capital
caramel carbon career careful carnival carpenter cascade cashew casino catalog cattle caution ceiling celery cement center
century ceramic chamber channel chapter charcoal cheetah chorus cinema circus citizen clarinet classic climate clinic cluster
cobalt coconut collar college colony column combat comfort common compass concert condor cookie copper corner costume
cottage council counter courage cradle crimson crystal culture cupcake curtain custom cyclone dancer dazzle decade decimal
deluxe dentist deposit desktop dessert device diesel digital dinosaur diploma direct doctor domain donut double dragonfly
drawer driver dynamo eastern editor effect elastic elegant element elevator emblem empire enamel endless engineer enjoy
entire episode equator escape essay estate evening example exhibit expand export express fable factory falcon family
fantasy farmer fashion feature festival fiction figure filter finger firefly fitness flamingo flannel floral fluffy
fold follow forever formula fortune forward fountain fragile freedom freezer friend frozen gallery garnet gather general
genuine geyser giggle glacier glimpse golden gondola gospel gourmet granite graphic gravity grocery guardian gymnast hamster
handle harmony hazard heading healthy helium hidden highway history hockey holiday honest hopeful horizon hostel hundred
hunter iceberg iguana impact import inbox indoor infant insect inside instant island jasmine jelly jigsaw journey jubilee
juggle jumbo junior justice kangaroo karate kernel ketchup keyboard kingdom kitchen ladybug lagoon lantern laundry legend
leisure lettuce liberty lighter limit linear lobster locker lucky lullaby luggage machine magic mammal mandate mansion
marathon marina marker mascot meadow mechanic medium mentor message method micro midnight million miracle mission mobile
modern monday monster mosaic motion muscle mystery napkin native natural nebula network neutral nimble normal notebook
nugget oatmeal object office olympic online orchard origin outdoor outline oxford pajamas pancake panther paradox parcel
parent parsley passage pattern peanut pepper perfect person pewter phantom phoenix photo pickle pilgrim pinball pioneer
planet plaster platform player pocket podium polish popcorn portal postcard potion praise premium pretzel primary prince
printer problem process program project promise protein proud public pudding pulley pumpkin quarter rabbit radish rainy
rattle realm reason record recycle reflex regular rescue result retail reveal ribbon riddle rocket rodeo rooster rotate
rubber saffron sailor salary sample sandal saturn sausage savior scholar science scooter seagull secret segment seminar
senior sequel serene session settle shallow sherbet shimmer shuttle silent silicon simple singer sizzle skater slogan
smooth snooze society socket soldier sonnet spinach splendid sponge spray sprout squirrel stadium station sticker strategy
student subway summit sunflower supply surface surprise sushi symbol system tadpole tandem teapot teaspoon theater thimble
thistle thought tickle timber toddler tornado tractor traffic trapeze travel treasure triangle tropical trumpet tuesday
tulip turbine tuxedo twilight typhoon uniform update useful utility vacation vehicle velcro venture version victory viking
vintage virtue visitor vitamin voyager waffle walker wallet warrior washer weekend welcome western whistle whiskers widget
wildcat windmill wisdom wombat wonder workshop wrestle yearly yodel zigzag zipper zombie zucchini
`;

export const WORDS: readonly string[] = [...new Set(RAW.split(/\s+/).filter((w) => /^[a-z]{3,9}$/.test(w)))];
