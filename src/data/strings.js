// Every word on screen, English first. {a} marks a key cap or a value.
export const STRINGS = {
  title: ['Cloudstride', '云途行者'], subtitle: ['Ride the Wind', '乘风'],
  tagline: ['Lean into the wind. Carry the last light home.', '迎着风，把最后的光带回家。'],
  start: ['Step into the wind', '踏上风路'], resume: ['Continue', '继续旅途'], skyways: ['Skyways', '六条云路'], windway: ['Windway of the Day', '今日风路'], windwayNote: ['Endless · the same sky for everyone today', '无尽模式 · 今天所有人同一条路'],
  settings: ['Settings', '设置'], credits: ['Credits', '制作'], back: ['Back', '返回'], close: ['Close', '关闭'], language: ['中文', 'English'],
  prologue: [['One breath of the cloud whale,', 'and the sky lost its colours.', 'The last windseed still glows. Carry it home.'], ['云鲸深深吸了一口气，', '天空的颜色全都不见了。', '最后一枚风种还亮着。带它回家吧。']],
  skip: ['Press any key', '按任意键继续'], tapSkip: ['Tap to go on', '点一下继续'],
  places: [['Dawn Gardens', '晨光花园'], ['Windmill Meadows', '风车草甸'], ['Whispering Ruins', '回声遗迹'], ['Mistwood Chasm', '雾林深涧'], ['Ember Canyon', '余晖峡谷'], ['Astral Sanctuary', '星海圣域']],
  lines: [['Carry the windseed to the garden beacon.', '把风种送到花园的风塔。'], ['Wake the sails. They have been still too long.', '唤醒风帆，它们沉睡太久了。'], ['The old wind still lives between the arches.', '旧日的风，还住在拱门之间。'], ['Two shores are waiting for one light.', '两岸都在等同一束光。'], ['Reach the canyon before the last light does.', '赶在最后的余晖之前抵达峡谷。'], ['Bring the sky home.', '把天空带回家。']],
  endings: [['The first beacon answers. The garden remembers its spring.', '第一座风塔回应了。花园想起了它的春天。'], ['The sails turn. The whole meadow breathes again.', '风帆转动，整片草甸又开始呼吸。'], ['Light runs through the carvings. The stones remember.', '光沿着雕纹流转，古石都想起来了。'], ['Across the mist, a second light. Nobody is alone.', '雾的另一边亮起了第二盏灯。谁都不再孤单。'], ['Far away, a window glows. Someone has seen you.', '远处有一扇窗亮了。有人看见了你。'], ['The whale lets go of its breath, and the sky is whole.', '云鲸呼出那口气，天空完整了。']],
  finale: [['You gave the sky its colours back.', 'The wind will know your name.', 'Thank you for riding.'], ['你把颜色还给了天空。', '风会记得你的名字。', '谢谢你走完这段旅途。']],
  prompt: {
    lean: { keys: ['{A} {D} lean — follow the light', '{A} {D} 倾斜身体，跟着光走'], touch: ['Drag left or right to lean', '左右拖动，倾斜身体'], mouse: ['Move the mouse to lean', '移动鼠标，倾斜身体'], pad: ['{Stick} lean — follow the light', '{摇杆} 倾斜身体，跟着光走'] },
    leap: { keys: ['{Space} leap', '{空格} 跳跃'], touch: ['Tap or swipe up to leap', '点一下，或上滑，就能跳跃'], mouse: ['Click to leap', '点击鼠标跳跃'], pad: ['{A} leap', '{A} 跳跃'] },
    glide: { keys: ['Hold {Space} — your cloak catches the air', '按住 {空格}，披风会兜住风'], touch: ['Swipe up and keep holding to glide', '上滑后别松手，就能滑翔'], mouse: ['Hold the button — your cloak catches the air', '按住鼠标，披风会兜住风'], pad: ['Hold {A} — your cloak catches the air', '按住 {A}，披风会兜住风'] },
    wind: { keys: ['Wind from the {from}! Lean into it: {key}', '风从{from}来！迎着风倾斜：{key}'], touch: ['Wind from the {from}! Lean {from}, into it', '风从{from}来！往{from}倾斜，迎着风'] },
    wind2: ['Keep your head in the glowing arc to ride the wind', '让头保持在发光的弧线里，就能乘风'],
    draft: ['Rising air: run in, then sail on', '上升气流：跑进去，然后滑翔'], gate: ['Through the arches!', '穿过拱门！'], split: ['Two paths. The far one holds more light.', '两条路，其中一条光更多。'], branch: ['Branches ahead: pass on the open side', '前面有树枝，从空的一侧过去'], bird: ['The bird dives where the light is not', '鸟会俯冲到没有光的一侧'], tilt: ['The ground tilts. Lean uphill.', '地面在倾斜，往高处靠。'], moon: ['Everything is lighter here. Leap far!', '这里一切都更轻，跳远一点！'],
  },
  left: ['left', '左边'], right: ['right', '右边'],
  pop: { perfect: ['Soft landing', '轻盈落地'], close: ['Close!', '好险！'], gate: ['Through the arch', '穿过拱门'], save: ['Saved!', '稳住了！'], surge: ['Wind ridden', '乘风完成'], feather: ['Golden feather', '金羽'], petal: ['A petal regrows', '花瓣重生'], finish: ['Beacon reached', '抵达风塔'], mult: ['Flow ×{n}', '心流 ×{n}'], ghost: ['You passed {name}!', '你超过了 {name}！'], best: ['New best!', '新纪录！'] },
  light: ['Light', '光'], score: ['Score', '分数'], best: ['Best', '最佳'], distance: ['Distance', '距离'], feathers: ['Feathers', '金羽'], flow: ['Best flow', '最高心流'], ridden: ['Wind ridden', '乘风时间'], perfects: ['Soft landings', '轻盈落地'], metres: ['{n} m', '{n} 米'], seconds: ['{n} s', '{n} 秒'],
  paused: ['Resting', '歇一会儿'], again: ['Again', '再来一次'], next: ['Next skyway', '下一条云路'], leave: ['Leave', '离开'], onward: ['Onward', '继续'],
  won: ['The colours are back', '颜色回来了'], lost: ['The clouds caught you', '云接住了你'], lostNote: ['The whale gives every traveler back. Try again?', '云鲸会把每位旅人送回来。再试一次？'], ended: ['The wind sets you down', '风把你轻轻放下'],
  newBest: ['New best', '新纪录'], challenge: ['Challenge a friend', '向朋友挑战'], copyLink: ['Copy the link', '复制链接'], sendLink: ['Send the link', '发送链接'], copied: ['Link copied. Send it to a friend!', '链接已复制，发给朋友吧！'], copyFail: ['Copy this link:', '请复制这个链接：'], postcard: ['Save postcard', '保存明信片'],
  invite: ['{name} rode {where} and scored {score}.', '{name} 走过{where}，得了 {score} 分。'], accept: ['Race their light', '追上那道光'], someone: ['A friend', '一位朋友'], yourName: ['Your name', '你的名字'], shareText: ['I scored {score} on {where} in Cloudstride. Can you catch my light?', '我在《云途行者》的{where}得了 {score} 分。你能追上我的光吗？'],
  locked: ['Reach the beacon before it first', '先抵达前一座风塔'], traveler: ['Traveler', '旅人'], cloak: ['Cloak', '披风'], cloakLocked: ['{n} golden feathers', '需要 {n} 枚金羽'], cloakNew: ['A new cloak, woven from {n} golden feathers', '{n} 枚金羽织成了一件新披风'],
  travelers: { aerin: [['Aerin', 'Steady in every wind'], ['艾伦', '什么风都稳']], lyra: [['Lyra', 'Sails longer, feels less wind'], ['莉拉', '滑翔更久，风的影响更小']], faye: [['Faye', 'Quick lean, high leap'], ['菲伊', '倾斜更快，跳得更高']] },
  music: ['Music', '音乐'], sound: ['Sounds', '音效'], gentle: ['Gentle mode', '轻松模式'], gentleNote: ['Slower, soft kerbs, endless petals', '更慢，路边有缓冲，花瓣不会用完'], calm: ['Less motion', '减少晃动'], calmNote: ['Still camera, no speed blur', '镜头平稳，没有速度模糊'], quality: ['Picture', '画质'], q: { auto: ['Auto', '自动'], high: ['High', '高'], low: ['Light', '流畅'] }, tilt: ['Tilt to lean', '倾斜手机控制'], reset: ['Clear progress', '清除进度'], resetSure: ['Clear all progress?', '确定清除全部进度？'], cleared: ['A new journey begins.', '新的旅途开始了。'],
  help: ['{A} {D} lean   {Space} leap · hold to glide   {Esc} pause   {R} again', '{A} {D} 倾斜   {空格} 跳跃 · 按住滑翔   {Esc} 暂停   {R} 重来'], helpTouch: ['Drag to lean · swipe up to leap · keep holding to glide', '拖动倾斜 · 上滑跳跃 · 不松手就滑翔'],
  creditsText: [['A game by one human and several AIs.', 'Worlds painted with generative image models. Code, movement, wind and music written together with Claude.', 'Built with three.js (MIT).'], ['由一个人和几位 AI 一起完成。', '画面由生成式图像模型绘制；代码、动作、风和音乐与 Claude 共同编写。', '使用 three.js（MIT 许可）。']],
  noGl: ['This journey needs WebGL. Please try a current browser.', '这段旅途需要 WebGL，请换用较新的浏览器。'], loading: ['Listening for the wind …', '正在聆听风声……'], sky: ['Entering {place}', '进入{place}'], dayLeft: ['New sky in {h} h', '{h} 小时后换新天空'], freeRide: ['Another sky', '换一片天空'],
};
let lang = 0;
export const language = () => (lang ? 'zh' : 'en');
export function setLanguage(id) { lang = id === 'zh' ? 1 : 0; try { document.documentElement.lang = lang ? 'zh-Hans' : 'en'; } catch { /* no document in tests */ } }
/** t('key'), t('pop.perfect'), t('metres', {n: 5}) */
export function t(path, values) {
  let v = path.split('.').reduce((o, k) => o?.[k], STRINGS); if (Array.isArray(v)) v = v[lang]; if (typeof v !== 'string') return v;
  return values ? v.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m)) : v;
}
