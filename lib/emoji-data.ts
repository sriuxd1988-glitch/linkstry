/**
 * A curated set of the most used emoji (Unicode 15 and earlier, so they display on current phones and computers),
 * grouped like the system emoji keyboards. Each line is "emoji name | extra search words".
 */

const RAW: Record<string, string> = {
  'Smileys & emotion': `
😀 grinning face | happy smile
😃 grinning face with big eyes | happy joy
😄 grinning face with smiling eyes | happy laugh
😁 beaming face | grin
😆 laughing | haha lol
😅 grinning face with sweat | relief nervous
🤣 rolling on the floor laughing | rofl lol
😂 face with tears of joy | lol crying laughing
🙂 slightly smiling face | smile
🙃 upside-down face | silly sarcasm
😉 winking face | wink
😊 smiling face with smiling eyes | blush happy
😇 smiling face with halo | angel innocent
🥰 smiling face with hearts | love adore
😍 heart eyes | love crush
🤩 star-struck | wow excited
😘 face blowing a kiss | kiss love
😋 face savoring food | yum delicious
😛 face with tongue | playful
😜 winking face with tongue | crazy joke
🤪 zany face | crazy goofy
🤑 money-mouth face | rich money
🤗 hugging face | hug
🤭 face with hand over mouth | oops giggle
🤫 shushing face | quiet secret
🤔 thinking face | hmm think
🫡 saluting face | salute respect
🤐 zipper-mouth face | secret
🤨 face with raised eyebrow | suspicious doubt
😐 neutral face | meh
😑 expressionless face | blank
😶 face without mouth | speechless
🫠 melting face | embarrassed hot
😏 smirking face | smirk
😒 unamused face | annoyed
🙄 face with rolling eyes | eyeroll
😬 grimacing face | awkward
😮‍💨 face exhaling | sigh relief
🤥 lying face | liar pinocchio
😌 relieved face | calm
😔 pensive face | sad thoughtful
😪 sleepy face | tired
🤤 drooling face | hungry
😴 sleeping face | zzz sleep
😷 face with medical mask | sick mask
🤒 face with thermometer | ill fever
🤢 nauseated face | sick gross
🤮 face vomiting | sick
🥵 hot face | heat sweating
🥶 cold face | freezing
🥴 woozy face | dizzy drunk
😵 face with crossed-out eyes | dizzy dead
🤯 exploding head | mind blown shocked
🤠 cowboy hat face | cowboy
🥳 partying face | party celebrate birthday
🥸 disguised face | incognito
😎 smiling face with sunglasses | cool
🤓 nerd face | geek glasses
🧐 face with monocle | inspect
😕 confused face | confused
😟 worried face | worry
🙁 slightly frowning face | sad
😮 face with open mouth | surprised wow
😯 hushed face | surprised
😲 astonished face | shocked
😳 flushed face | embarrassed
🥺 pleading face | puppy eyes please
🥹 face holding back tears | touched grateful
😦 frowning face with open mouth | shocked
😨 fearful face | scared
😰 anxious face with sweat | nervous
😥 sad but relieved face | phew
😢 crying face | sad tear
😭 loudly crying face | sob sad
😱 face screaming in fear | scream horror
😖 confounded face | frustrated
😣 persevering face | struggle
😞 disappointed face | sad
😓 downcast face with sweat | stress
😩 weary face | tired
😫 tired face | exhausted
🥱 yawning face | bored sleepy
😤 face with steam from nose | angry triumph
😡 enraged face | angry mad
😠 angry face | mad
🤬 face with symbols on mouth | swearing cursing
😈 smiling face with horns | devil evil
👿 angry face with horns | devil
💀 skull | dead lol
☠️ skull and crossbones | danger poison
💩 pile of poo | poop
🤡 clown face | clown
👻 ghost | halloween boo
👽 alien | ufo
🤖 robot | bot ai
😺 grinning cat | cat happy
😹 cat with tears of joy | cat lol
😻 smiling cat with heart-eyes | cat love
🙈 see-no-evil monkey | monkey shy
🙉 hear-no-evil monkey | monkey
🙊 speak-no-evil monkey | monkey oops`,
  'People & gestures': `
👋 waving hand | hello bye hi
🤚 raised back of hand | stop
✋ raised hand | high five stop
🖐️ hand with fingers splayed | hand
👌 OK hand | perfect okay
🤌 pinched fingers | italian what
🤏 pinching hand | small little
✌️ victory hand | peace
🤞 crossed fingers | luck hope
🫰 hand with index finger and thumb crossed | love money
🤟 love-you gesture | love
🤘 sign of the horns | rock metal
🤙 call me hand | shaka phone
👈 backhand index pointing left | left
👉 backhand index pointing right | right
👆 backhand index pointing up | up
👇 backhand index pointing down | down
☝️ index pointing up | one first
👍 thumbs up | like yes good approve
👎 thumbs down | dislike no bad
✊ raised fist | fist power
👊 oncoming fist | punch bump
👏 clapping hands | applause bravo
🙌 raising hands | hooray celebrate
🫶 heart hands | love
👐 open hands | hug
🤝 handshake | deal agreement
🙏 folded hands | please thanks pray
✍️ writing hand | write
💪 flexed biceps | strong muscle gym
🧠 brain | smart think
👀 eyes | look see watching
👁️ eye | see
👄 mouth | lips kiss
👶 baby | child newborn
🧒 child | kid
👦 boy | kid
👧 girl | kid
🧑 person | adult
👨 man | adult
👩 woman | adult
🧓 older person | elderly
👴 old man | grandpa
👵 old woman | grandma
👮 police officer | cop
👷 construction worker | builder
💂 guard | soldier
🕵️ detective | spy
🧑‍⚕️ health worker | doctor nurse
🧑‍🎓 student | graduate school
🧑‍🏫 teacher | professor
🧑‍💻 technologist | developer programmer coder laptop
🧑‍🍳 cook | chef
🧑‍🚀 astronaut | space
🦸 superhero | hero
🧙 mage | wizard magic
🧜 merperson | mermaid
🙋 person raising hand | question hi
🤷 person shrugging | shrug dunno
🤦 person facepalming | facepalm ugh
🙇 person bowing | sorry thanks
💃 woman dancing | dance party
🕺 man dancing | dance disco
🚶 person walking | walk
🏃 person running | run exercise
👪 family | parents kids
💑 couple with heart | love relationship`,
  'Hearts & symbols': `
❤️ red heart | love
🧡 orange heart | love
💛 yellow heart | love friendship
💚 green heart | love
💙 blue heart | love
💜 purple heart | love
🖤 black heart | love dark
🤍 white heart | love
🤎 brown heart | love
🩷 pink heart | love
💔 broken heart | heartbreak sad
❤️‍🔥 heart on fire | passion love
❤️‍🩹 mending heart | healing
💕 two hearts | love
💞 revolving hearts | love
💓 beating heart | love
💗 growing heart | love
💖 sparkling heart | love
💘 heart with arrow | cupid love
💝 heart with ribbon | gift love
💯 hundred points | 100 perfect score
💢 anger symbol | angry
💥 collision | boom explosion
💫 dizzy | stars
💦 sweat droplets | water splash
💨 dashing away | fast wind
💬 speech balloon | chat message comment
💭 thought balloon | thinking
💤 zzz | sleep
✅ check mark button | done yes correct
✔️ check mark | done tick
❌ cross mark | no wrong cancel
❎ cross mark button | no
❗ red exclamation mark | important alert
❓ red question mark | question
⚠️ warning | caution alert
🚫 prohibited | no forbidden ban
⛔ no entry | stop
🔞 no one under eighteen | adult 18
♻️ recycling symbol | recycle green
🔥 fire | hot lit trending
✨ sparkles | shiny magic new
⭐ star | favorite
🌟 glowing star | star shine
⚡ high voltage | lightning electric fast
🎉 party popper | celebrate congrats tada
🎊 confetti ball | celebrate
🆕 new button | new
🆓 free button | free
🆗 OK button | ok
🔴 red circle | red dot
🟢 green circle | green dot online
🔵 blue circle | blue dot
🟡 yellow circle | yellow dot
⚫ black circle | black dot
⚪ white circle | white dot
🔺 red triangle pointed up | up
🔻 red triangle pointed down | down
➡️ right arrow | next
⬅️ left arrow | back
⬆️ up arrow | up
⬇️ down arrow | down
🔄 counterclockwise arrows | refresh sync repeat
➕ plus | add
➖ minus | subtract
✖️ multiply | times
➗ divide | division
©️ copyright | c
®️ registered | r
™️ trade mark | tm
#️⃣ keycap number sign | hash
🔢 input numbers | 1234`,
  'Animals & nature': `
🐶 dog face | puppy pet
🐱 cat face | kitten pet
🐭 mouse face | mouse
🐹 hamster | pet
🐰 rabbit face | bunny
🦊 fox | fox
🐻 bear | bear
🐼 panda | panda
🐨 koala | koala
🐯 tiger face | tiger
🦁 lion | lion king
🐮 cow face | cow
🐷 pig face | pig
🐸 frog | frog
🐵 monkey face | monkey
🐔 chicken | hen
🐧 penguin | penguin
🐦 bird | bird
🦅 eagle | eagle
🦉 owl | owl wise
🦄 unicorn | magic
🐝 honeybee | bee
🦋 butterfly | butterfly
🐌 snail | slow
🐞 lady beetle | ladybug
🐢 turtle | slow tortoise
🐍 snake | snake
🐙 octopus | octopus
🦈 shark | shark
🐬 dolphin | dolphin
🐳 spouting whale | whale
🐘 elephant | elephant
🦒 giraffe | giraffe
🐎 horse | horse
🐕 dog | dog
🐈 cat | cat
🌵 cactus | desert plant
🎄 Christmas tree | xmas holiday
🌲 evergreen tree | tree
🌳 deciduous tree | tree
🌴 palm tree | beach tropical
🌱 seedling | plant grow
🍀 four leaf clover | luck irish
🍁 maple leaf | autumn fall canada
🍂 fallen leaf | autumn
🌷 tulip | flower spring
🌹 rose | flower love
🌻 sunflower | flower
🌸 cherry blossom | flower spring
💐 bouquet | flowers
🌍 globe showing Europe-Africa | earth world
🌎 globe showing Americas | earth world
🌏 globe showing Asia-Australia | earth world
🌙 crescent moon | night moon
☀️ sun | sunny weather
⛅ sun behind cloud | weather
🌧️ cloud with rain | rain weather
⛈️ cloud with lightning and rain | storm
❄️ snowflake | snow cold winter
☃️ snowman | snow winter
🌈 rainbow | pride
☔ umbrella with rain drops | rain
🌊 water wave | ocean sea
🌋 volcano | volcano`,
  'Food & drink': `
🍎 red apple | fruit
🍊 tangerine | orange fruit
🍋 lemon | fruit sour
🍌 banana | fruit
🍉 watermelon | fruit summer
🍇 grapes | fruit
🍓 strawberry | fruit
🫐 blueberries | fruit
🍒 cherries | fruit
🍑 peach | fruit
🥭 mango | fruit
🍍 pineapple | fruit
🥥 coconut | fruit
🥝 kiwi fruit | fruit
🍅 tomato | vegetable
🥑 avocado | fruit
🥦 broccoli | vegetable
🌽 ear of corn | vegetable
🌶️ hot pepper | spicy chili
🥕 carrot | vegetable
🥔 potato | vegetable
🍞 bread | toast
🥐 croissant | bread french
🧀 cheese wedge | cheese
🥚 egg | breakfast
🍳 cooking | fried egg breakfast
🥞 pancakes | breakfast
🥓 bacon | breakfast
🍔 hamburger | burger fast food
🍟 french fries | chips fast food
🍕 pizza | pizza
🌭 hot dog | sausage
🥪 sandwich | lunch
🌮 taco | mexican
🌯 burrito | mexican
🥗 green salad | healthy
🍝 spaghetti | pasta italian
🍜 steaming bowl | ramen noodles
🍛 curry rice | curry indian
🍣 sushi | japanese
🍱 bento box | japanese lunch
🥟 dumpling | dumplings
🍦 soft ice cream | dessert
🍩 doughnut | donut dessert
🍪 cookie | biscuit dessert
🎂 birthday cake | birthday party
🍰 shortcake | cake dessert
🧁 cupcake | dessert
🍫 chocolate bar | chocolate sweet
🍬 candy | sweet
🍿 popcorn | movie snack
☕ hot beverage | coffee tea
🍵 teacup without handle | tea green
🧋 bubble tea | boba
🥤 cup with straw | soda drink
🧃 beverage box | juice
🍺 beer mug | beer drink
🍻 clinking beer mugs | cheers beer
🍷 wine glass | wine drink
🥂 clinking glasses | cheers celebrate
🍸 cocktail glass | drink
🍾 bottle with popping cork | champagne celebrate`,
  'Activities & travel': `
⚽ soccer ball | football sport
🏀 basketball | sport
🏈 american football | sport
⚾ baseball | sport
🎾 tennis | sport
🏐 volleyball | sport
🏏 cricket game | cricket sport
🏓 ping pong | table tennis
🏸 badminton | sport
🥊 boxing glove | boxing
🏋️ person lifting weights | gym workout
🚴 person biking | cycling bike
🏊 person swimming | swim
🧘 person in lotus position | yoga meditation
🏆 trophy | win champion award
🥇 1st place medal | gold winner
🥈 2nd place medal | silver
🥉 3rd place medal | bronze
🎮 video game | gaming controller
🎲 game die | dice board game
♟️ chess pawn | chess
🎯 bullseye | target goal
🎨 artist palette | art paint
🎬 clapper board | movie film
🎤 microphone | sing karaoke
🎧 headphone | music listen
🎵 musical note | music
🎸 guitar | music rock
🎹 musical keyboard | piano
🚗 automobile | car
🚕 taxi | cab
🚌 bus | bus
🚑 ambulance | emergency
🚒 fire engine | fire truck
🚓 police car | police
🏍️ motorcycle | bike
🚲 bicycle | bike
🛴 kick scooter | scooter
🚂 locomotive | train steam
🚆 train | train rail
✈️ airplane | flight travel plane
🛫 airplane departure | takeoff travel
🚀 rocket | launch space startup
🛸 flying saucer | ufo
🚁 helicopter | helicopter
⛵ sailboat | boat sailing
🚢 ship | cruise boat
⚓ anchor | ship
🗺️ world map | map travel
🧭 compass | direction
🏔️ snow-capped mountain | mountain
🏖️ beach with umbrella | beach holiday vacation
🏝️ desert island | island vacation
🏕️ camping | camp tent
🏠 house | home
🏢 office building | work office
🏥 hospital | doctor
🏫 school | education
🗽 Statue of Liberty | new york usa
🗼 Tokyo tower | japan
🏰 castle | castle
🎡 ferris wheel | fair
🎢 roller coaster | theme park
🌃 night with stars | city night
🎆 fireworks | celebrate new year`,
  Objects: `
⌚ watch | time
📱 mobile phone | smartphone cell
💻 laptop | computer
⌨️ keyboard | typing
🖥️ desktop computer | computer
🖨️ printer | print
🖱️ computer mouse | mouse
💾 floppy disk | save
💿 optical disk | cd
📷 camera | photo
📸 camera with flash | photo selfie
🎥 movie camera | video film
📺 television | tv
📻 radio | radio
⏰ alarm clock | wake time
⏳ hourglass not done | wait time
🔋 battery | power charge
🔌 electric plug | power
💡 light bulb | idea
🔦 flashlight | torch
🕯️ candle | light
💸 money with wings | spend expensive
💵 dollar banknote | money cash
💰 money bag | money rich
💳 credit card | payment card
💎 gem stone | diamond jewel
⚖️ balance scale | law justice
🔧 wrench | tool fix
🔨 hammer | tool build
🛠️ hammer and wrench | tools settings
⚙️ gear | settings
🧲 magnet | magnet
🔬 microscope | science
🔭 telescope | astronomy
💊 pill | medicine
💉 syringe | vaccine injection
🩺 stethoscope | doctor
🧬 dna | genetics science
🧪 test tube | science lab
🧹 broom | clean
🧻 roll of paper | toilet paper
🛒 shopping cart | shop buy
🎁 wrapped gift | present birthday
🎈 balloon | party birthday
🎀 ribbon | bow gift
✉️ envelope | email letter mail
📧 e-mail | email
📦 package | box delivery shipping
📝 memo | note write
📄 page facing up | document
📅 calendar | date schedule
📈 chart increasing | growth stocks up
📉 chart decreasing | down loss
📊 bar chart | stats analytics
📋 clipboard | list
📌 pushpin | pin
📎 paperclip | attachment
✂️ scissors | cut
🔒 locked | lock secure private
🔓 unlocked | unlock open
🔑 key | password access
🗑️ wastebasket | trash delete
🔍 magnifying glass tilted left | search find
📚 books | study read library
📖 open book | read
✏️ pencil | write edit
🖊️ pen | write
🏷️ label | tag price
🔔 bell | notification alert
📣 megaphone | announcement
🧾 receipt | bill invoice
🪙 coin | money
🏁 chequered flag | finish race
🚩 triangular flag | red flag warning
🏳️‍🌈 rainbow flag | pride lgbt`,
};

export interface Emoji {
  char: string;
  name: string;
  keywords: string;
  category: string;
}

export const EMOJI_CATEGORIES = Object.keys(RAW);

export const EMOJIS: Emoji[] = Object.entries(RAW).flatMap(([category, block]) =>
  block
    .trim()
    .split('\n')
    .map((line) => {
      const [head, keywords = ''] = line.split('|').map((s) => s.trim());
      const space = head.indexOf(' ');
      return { char: head.slice(0, space), name: head.slice(space + 1), keywords, category };
    })
);

/** Emoji whose name or keywords contain every word of the query */
export function searchEmoji(query: string, list: Emoji[] = EMOJIS): Emoji[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((e) => {
    const hay = `${e.name} ${e.keywords}`.toLowerCase();
    return words.every((w) => hay.includes(w)) || e.char === query.trim();
  });
}

/** "U+1F44B" style code points of an emoji (several for sequences) */
export const codePoints = (char: string) => Array.from(char).map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase()}`);
