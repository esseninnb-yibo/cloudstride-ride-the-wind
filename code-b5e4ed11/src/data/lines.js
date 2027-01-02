// What is said aloud, [English, Chinese]. The voices speak English; the words under the picture follow the language of the game.
// Everything here has a recording in assets/voice (tools/voice makes them). What the narrator reads from the screen stays in strings.js.
import { STRINGS } from './strings.js';

/** The three travelers. A list holds different ways to say the same thing, so that nobody hears one sentence all day. */
export const TALK = {
  // steady, friendly, dry
  aerin: {
    pick: [['Steady hands, light feet. Let\'s go.', '手要稳，脚要轻。走吧。'], ['Any wind will do.', '什么风都行。']],
    leap: [['And... up.', '起——跳。'], ['Nice and easy.', '稳稳的。'], ['Here we go.', '走起。']],
    sky: [['No more path. Just trust the wind.', '没有路了。相信风吧。'], ['Don\'t look down. All right, look down. It\'s beautiful.', '别往下看。好吧，看吧，真美。']],
    ring: [['Right through the middle.', '正中间穿过去。'], ['Good. Keep that line.', '很好，就这样飞。']],
    dive: [['Hold on... and up!', '抓稳……上去！'], ['Falling is just flying downwards.', '往下掉，也算是飞。']],
    wind: [['Lean in. The wind does the rest.', '迎上去，剩下的交给风。'], ['There. We\'re riding it.', '好，乘上风了。']],
    perfect: [['Soft as snow.', '像雪一样轻。'], ['Didn\'t feel a thing.', '一点感觉都没有。']],
    close: [['That was close.', '好险。'], ['A little more room next time.', '下次离远一点。']],
    save: [['Got it. Got it.', '稳住，稳住。'], ['Still standing.', '还站着呢。']],
    bump: [['Ow. My fault.', '哎哟，怪我。'], ['That one was here before us.', '它比我们先来的。']],
    fall: [['Oh no.', '糟了。'], ['Well... down we go.', '好吧……掉下去了。']],
    back: [['Thanks, big one.', '谢啦，大家伙。'], ['So gentle, for something that size.', '这么大的个子，动作倒挺轻。'], ['Right. Once more.', '好，再来一次。']],
    feather: [['A golden feather. Keep it safe.', '金羽。收好它。']],
    low: [['One petal left. Careful now.', '只剩一片花瓣了，小心。']],
    won: [['We made it.', '我们到了。'], ['Look at that light.', '看那束光。']],
    bloom: [['Look. The colour is coming back.', '看，颜色回来了。'], ['Every light helps. Keep going.', '每一点光都有用。继续。']],
    lantern: [['One more light.', '又亮了一盏。'], ['That should help somebody find their way.', '这下，迷路的就能找到方向了。']],
    storm: [['Storm it is. Stay close.', '那就闯风暴。跟紧了。'], ['I like a bit of weather.', '有点风雨，挺好。']],
    smoke: [['Can\'t see a thing. Trust the light.', '什么都看不见。相信手里的光。']],
    under: [['Heads down. That\'s the trick.', '低头。诀窍就是低头。'], ['Whoever built this was not very tall.', '造这个的人，个子一定不高。']],
    taken: [['I\'ve got it. Let\'s go.', '接到了。走吧。']],
    kin: [['Look. It isn\'t alone any more.', '看，它不再孤单了。']],
  },
  // gentle, full of wonder, hears what others miss
  lyra: {
    pick: [['Listen. The wind is already singing.', '听，风已经在唱歌了。'], ['I can feel it. It wants to carry us.', '我感觉到了，它想带我们走。']],
    leap: [['Up we go.', '起飞。'], ['Like a leaf.', '像一片叶子。'], ['Light as air.', '好轻啊。']],
    sky: [['Oh... we\'re really flying.', '哇……真的飞起来了。'], ['Look how small everything is.', '你看，下面的一切都变小了。']],
    ring: [['They\'re singing! Did you hear?', '它们在唱歌！听见了吗？'], ['One more... and one more.', '再一个……再一个。']],
    dive: [['Down... and let it catch us.', '往下……让风接住我们。'], ['So fast. But I\'m not afraid.', '好快。可是我不怕。']],
    wind: [['The wind knows us now.', '风认识我们了。'], ['Lean on it, like on a friend.', '靠着它，像靠着朋友。']],
    perfect: [['Like a feather.', '像羽毛一样。'], ['Not a sound.', '一点声音都没有。']],
    close: [['That was... very close.', '刚才……真的好近。'], ['Oh! Excuse us!', '啊！借过一下！']],
    save: [['Breathe. We\'re still here.', '呼吸。我们还在。'], ['There. I caught it.', '好了，站住了。']],
    bump: [['Ow. It\'s all right.', '哎呀，没事的。'], ['Oh! I didn\'t see that.', '啊！我没看见。']],
    fall: [['Catch us!', '接住我们！'], ['Oh... we\'re falling!', '啊……掉下去了！']],
    back: [['Thank you, old friend.', '谢谢你，老朋友。'], ['It carried us so carefully.', '它好小心地托着我们。'], ['Again. I\'m ready.', '再来，我准备好了。']],
    feather: [['A golden feather. It\'s still warm.', '金羽，还是暖的。']],
    low: [['Only one petal. Gently, gently.', '只剩一片花瓣了。轻一点，轻一点。']],
    won: [['It\'s lit. We did it.', '亮了。我们做到了。'], ['Look. The colours are coming home.', '你看，颜色都回来了。']],
    bloom: [['The sky remembers. Look!', '天空想起来了。你看！'], ['It\'s waking up. Can you see it?', '它醒过来了。看见了吗？']],
    lantern: [['It\'s awake. Hear it humming?', '它醒了。听见它在哼歌吗？'], ['Somewhere, somebody sees this light.', '在很远的地方，有谁看见了这盏灯。']],
    storm: [['The sky is angry. Stay with me.', '天空生气了。别离开我。'], ['Even storms get tired. Come on.', '风暴也会累的。走吧。']],
    smoke: [['It\'s all right. The light knows the way.', '没事的。光认得路。']],
    under: [['The wind went right over our heads.', '风从我们头顶上过去了。'], ['Small as a mouse... and through.', '缩成一只小老鼠……过去啦。']],
    taken: [['It\'s so warm. I\'ll keep it safe.', '好暖。我会护好它的。']],
    kin: [['They found each other. Listen!', '它们找到彼此了。你听！']],
  },
  // bold, quick, laughs at everything
  faye: {
    pick: [['Finally! What took you so long?', '终于选我啦！等你好久了！'], ['Last one to the beacon is a turnip!', '最后到的是大萝卜！']],
    leap: [['Woohoo!', '呜呼！'], ['Higher! Higher!', '再高！再高！'], ['And jump!', '跳！']],
    sky: [['We\'re flying! We\'re actually flying!', '飞起来了！真的飞起来了！'], ['Nothing below us but clouds!', '脚下全是云！']],
    ring: [['Another one! Another one!', '还要！还要！'], ['Don\'t stop now!', '别停下来！']],
    dive: [['Faster! Faster!', '再快点！再快点！'], ['My stomach is still up there!', '我的肚子还在上面呢！']],
    wind: [['Best wind ever!', '最棒的风！'], ['Push all you like, wind!', '风啊，尽管吹吧！']],
    perfect: [['Did you see that landing?', '看见我落地了吗？'], ['Perfect. Obviously.', '完美。那还用说。']],
    close: [['Ha! Missed me!', '哈！没碰到！'], ['Too slow!', '太慢啦！']],
    save: [['Whoa, whoa, whoa! Phew.', '哇哇哇！呼。'], ['I meant to do that!', '我是故意的！']],
    bump: [['Ow! Who put that there?', '哎哟！谁放在这儿的？'], ['Hey! That was my nose!', '喂！撞到鼻子了！']],
    fall: [['Not again!', '怎么又来了！'], ['Whale! Hey, whale!', '鲸鱼！喂，鲸鱼！']],
    back: [['Can we do that again? No? All right.', '能再来一次吗？不行？好吧。'], ['Eww. Thanks. But eww.', '咦，湿湿的。谢啦。可是，咦。'], ['I\'m fine! I\'m fine. Go!', '我没事！我没事。走！']],
    feather: [['Shiny! Mine!', '亮闪闪的！归我啦！']],
    low: [['Only one petal? One is plenty!', '只剩一片？一片就够了！']],
    won: [['Yes! Yes! Yes!', '耶！耶！耶！'], ['First place! Wait, who else was flying?', '第一名！等等，还有别人在飞吗？']],
    bloom: [['Ha! It works! Look at that!', '哈！真的有用！快看！'], ['More! Give it more light!', '再来！多给它一点光！']],
    lantern: [['Boom! Lit!', '嘭！亮了！'], ['Next one! Where\'s the next one?', '下一盏！下一盏在哪儿？']],
    storm: [['Yes! The scary one!', '好耶！吓人的那个！'], ['Come on, storm! Is that all you\'ve got?', '来呀，风暴！就这点本事？']],
    smoke: [['Who turned the world off?', '谁把世界关掉啦？']],
    under: [['Can\'t catch me down here!', '我蹲着呢，抓不到我！'], ['My hair! It touched my hair!', '我的头发！碰到我头发了！']],
    taken: [['My turn! My turn!', '到我啦！到我啦！']],
    kin: [['A whole family! Hello, all of you!', '一大家子！你们好呀！']],
  },
};

/** The whale swims along near the end of every ride, and the traveler finds out a little more about it: twelve moments, world by world, on the path and then above it. You choose what you ride, so each of them has to make sense without the one before. */
export const WHALE = {
  aerin: [
    ['There. Down in the clouds. That\'s the whale.', '看，在云海里。那就是云鲸。'], ['It\'s watching us. It doesn\'t look angry.', '它在看我们。好像没有生气。'],
    ['It\'s back. I think it\'s following us.', '它又来了。它好像一直跟着我们。'], ['Every time we fall, it brings us back. Why would it do that?', '每次我们掉下去，它都把我们送回来。为什么呢？'],
    ['Look at the carvings. Whales. A whole family of them.', '看这些雕刻。是云鲸，一大家子。'], ['These gates are huge. They were built for whales.', '这些拱门好大。原来是给云鲸造的。'],
    ['I can\'t see it in here. But I can hear it.', '雾里看不见它。可是我听得见。'], ['It keeps calling. And nobody calls back.', '它一直在呼唤，却没有谁回答。'],
    ['Maybe it got scared, and took one big breath.', '也许它是害怕了，才吸了那么大一口气。'], ['It\'s still holding its breath. All this time.', '它还憋着那口气，一直憋到现在。'],
    ['Easy, big one. We\'ve brought the light.', '别怕，大家伙。我们把光带来了。'], ['You can breathe out now. We\'re right here.', '现在可以呼气了。我们就在这儿。'],
  ],
  lyra: [
    ['Oh... there it is. The whale that swallowed the sky.', '啊……就是它。吞掉天空的云鲸。'], ['Look at its eyes. It isn\'t angry at all.', '你看它的眼睛。它一点都没有生气。'],
    ['It\'s swimming with us. Can you feel it?', '它在陪我们一起游。你感觉到了吗？'], ['We fall, and it carries us back. A thief wouldn\'t do that.', '我们掉下去，它就把我们托回来。小偷才不会这样。'],
    ['The carvings are whales. So many, all together.', '刻的都是云鲸。那么多，全在一起。'], ['They built these gates for whales. Where did they all go?', '拱门是为云鲸造的。它们都去哪儿了？'],
    ['Listen. It\'s humming in the mist.', '听，它在雾里轻轻哼着。'], ['It\'s singing to someone. And no one answers.', '它在唱给谁听呢？没有人回答它。'],
    ['I think it was afraid. So it breathed in, and held on.', '我想它是害怕了，所以吸了一口气，不敢松开。'], ['It\'s been holding its breath all this time. Poor thing.', '它一直憋着这口气。好可怜。'],
    ['Don\'t be afraid. We brought you a light.', '别怕。我们给你带来了光。'], ['You can let go now. You\'re not alone.', '可以松开了。你不是一个人。'],
  ],
  faye: [
    ['Hey! That\'s it! That\'s the one who ate the sky!', '喂！就是它！就是它把天空吃掉的！'], ['Is it staring at us? Hi! Hello, big one!', '它在盯着我们看吗？嗨！你好呀，大家伙！'],
    ['It\'s following us! I knew it liked me.', '它跟着我们呢！我就知道它喜欢我。'], ['It spits me out every single time. I think we\'re friends.', '它每次都把我吐出来。我们算是朋友了吧。'],
    ['Look, whales! Everywhere! There used to be lots of them!', '看，到处都是云鲸！以前有好多好多！'], ['Who needs a gate this big? Oh. Whales. Of course.', '谁要用这么大的门？哦，云鲸。对哦。'],
    ['I can\'t see a thing! But... do you hear that?', '什么都看不见！不过……你听见了吗？'], ['It\'s calling and calling. Why does nobody answer?', '它喊了又喊。怎么没有谁理它？'],
    ['You know when you\'re so scared you stop breathing? That.', '吓得不敢喘气的时候，你有过吗？就是那样。'], ['It\'s still holding it in! Its cheeks must hurt!', '它还憋着呢！腮帮子一定好疼！'],
    ['Hey, big one! Look what we\'ve got! It\'s all right!', '喂，大家伙！看我们带了什么！没事啦！'], ['Come on, breathe out. We\'ve got you. Promise.', '来，呼气吧。有我们在呢。说好了。'],
  ],
};

/** What the narrator says besides the words on the screen. body, hand: for players in front of a camera, who cannot come close to read. */
export const GUIDE = {
  // on the way
  lean: ['Lean, and follow the light.', '倾斜身体，跟着光走。'], leap: { any: ['And now... leap!', '现在……跳！'], body: ['Open your arms, and leap!', '张开双臂，跳！'], hand: ['Open your hand, and leap!', '张开手，跳！'] },
  glide: { any: ['Hold on, and you glide.', '别松开，就能滑翔。'], body: ['Keep your arms open, and you glide.', '双臂一直张着，就能滑翔。'], hand: ['Keep your hand open, and you glide.', '手一直张着，就能滑翔。'] },
  wind: ['Wind from the side. Lean into it.', '旁边来风了。迎着它倾斜。'], sail: ['Spread your wings. From here on, the wind carries you.', '展开翅膀。从这里开始，风会托着你。'], ring: ['Follow the rings.', '跟着光环飞。'],
  flap: ['One beat of your wings, and you rise.', '扇一下翅膀，就会往上升。'], dive: { any: ['Fold your wings, and dive... then open them again!', '收起翅膀，俯冲……再张开！'], body: ['Arms down, and dive... then open them again!', '放下双臂，俯冲……再张开！'], hand: ['Close your hand, and dive... then open it again!', '握起手，俯冲……再张开！'] },
  lift: ['Lean into the wind, and it lifts you.', '迎着风倾斜，风会把你托高。'], windway: ['Nobody has flown this wind before.', '今天的风，还没有人飞过。'], smoke: ['Smoke ahead. Follow the light.', '前面有烟雾。跟着光走。'],
  fold: { body: ['Arms down when you land... and open them again at the edge.', '落地就放下双臂……到边缘再张开。'], hand: ['Close your hand when you land... and open it again at the edge.', '落地就握拳……到边缘再张开。'] },
  duck: { any: ['Down low, and slip under it!', '压低身子，从下面钻过去！'], body: ['Squat down, and slip under it!', '蹲下去，从下面钻过去！'], hand: ['Dip your hand, and slip under it!', '手往下沉，从下面钻过去！'] },
  loose: ['The path is loose ahead. Duck under... then leap!', '前面的路松了。先蹲过去……再起跳！'],
  // in front of the camera
  come: { body: ['Stand right in front of the camera.', '站到摄像头正前方。'], hand: ['Hold one hand up to the camera.', '把一只手举到摄像头前。'] }, near: ['Take two steps back.', '往后退两步。'], still: { body: ['Now stand still for a moment. Arms down.', '站好，先别动。双臂放下。'], hand: ['Now make a loose fist, and hold still.', '轻轻握拳，停住。'] },
  left: { body: ['Lean to your left.', '身体向左倾。'], hand: ['Tilt your hand to the left.', '手向左斜。'] }, right: { body: ['And to your right.', '再向右倾。'], hand: ['And to the right.', '再向右斜。'] }, down: { body: ['Now squat down once... and stand up again.', '现在蹲下去一次……再站起来。'], hand: ['Now dip your hand once... and bring it back up.', '现在手往下沉一下……再抬起来。'] }, open: { body: ['Now open your arms, wide.', '现在张开双臂，张大一点。'], hand: ['Now open your hand, wide.', '现在把手张开，张大一点。'] },
  begin: { body: ['Open your arms, and we begin.', '张开双臂，我们就出发。'], hand: ['Open your hand, and we begin.', '张开手，我们就出发。'] }, onward: { body: ['Open your arms, and we fly on.', '张开双臂，我们继续飞。'], hand: ['Open your hand, and we fly on.', '张开手，我们继续飞。'] }, lost: ['I can\'t see you. Come back into the picture.', '我看不到你了。回到画面里来。'],
  // two to four people taking turns
  ask: ['How many are you?', '几个人一起玩？'], first: [['Gold flies first.', '金色先飞。'], ['Blue flies first.', '蓝色先飞。'], ['Red flies first.', '红色先飞。'], ['Violet flies first.', '紫色先飞。']], turn: [['Gold, your turn!', '金色，到你了！'], ['Blue, your turn!', '蓝色，到你了！'], ['Red, your turn!', '红色，到你了！'], ['Violet, your turn!', '紫色，到你了！']],
  wins: [['Gold wins!', '金色赢了！'], ['Blue wins!', '蓝色赢了！'], ['Red wins!', '红色赢了！'], ['Violet wins!', '紫色赢了！']], tie: ['It\'s a tie!', '打成平手！'], how: ['One light for all of you, or a race?', '一起带一盏灯，还是比一比？'],
  // the endless way, alone or with one light for all of you
  relay: ['One light, and all of you carry it.', '一盏灯，大家轮流带。'], lamp: ['Carry your light to the old beacon, and wake it.', '把光带到前面的风塔，点亮它。'], fork: ['Choose a ring. A storm lights two lanterns.', '选一个光环。风暴能点两盏灯。'],
  homes: ['A lost whale has seen your lights. It\'s coming home.', '一头迷路的云鲸看见了你的灯。它回家了。'], together: ['Look how far one small light can go, when you carry it together.', '看，一盏小小的灯，大家一起带，能走这么远。'],
};

/** Every recording by its name, 'aerin/leap-0' or 'narrator/line-3', with its words. */
export const SAID = {};
const put = (name, v) => { if (Array.isArray(v) && typeof v[0] === 'string') SAID[name] = v; else for (const [k, x] of Object.entries(v)) put(name + (name.endsWith('/') ? '' : '-') + k, x); }, S = STRINGS;
for (const who of Object.keys(TALK)) { put(who + '/', TALK[who]); put(who + '/whale', WHALE[who]); }
put('narrator/', { ...GUIDE, prologue: S.prologue[0].map((_, l) => S.prologue.map((v) => v[l]).join(l ? '' : ' ')), homeward: S.homeward, line: S.lines, fly: S.flightLines, end: S.endings, flown: S.flightEndings, ended: S.ended, gone: S.lostNote, finale: S.finale[0].map((v, i) => [v, S.finale[1][i]]) });
