# Cloudstride: Ride the Wind

[![A traveller in a green cloak spreads their arms on a stone road that winds towards floating gardens](assets/cover.jpg)](https://yibo.work/)

**[Play it in your browser](https://yibo.work/)**. Phone, tablet or computer, free, nothing to install. English and Chinese.

Spread your arms. You are the glider.

The wind is not your enemy. Lean into it and it carries you. Follow the last light along narrow skyways, sail where there is no road at all, and paint six pale worlds back into colour.

## Play with your body

Choose **Play with your body** on the title page and stand in front of a camera. Lean, and the traveller leans. Open your arms, and they take off; keep them open to glide. Squat, and they duck under whatever bars the way. Sitting works too, and so does a single hand.

- Every page can be read and used from two metres away, so you never have to walk back to the computer: stretch one arm out to choose, open both arms to press.
- At the finish you strike a pose, and it becomes a constellation.
- After a ride you read how long you have moved, how often you opened your arms and how often you squatted, and your traveller keeps the sum of today. Give the traveller a weight, and it adds about how many kilocalories that was: a rough estimate, made for adults. All of it stays on your own device.
- The picture is read on your own device. It is never stored or sent anywhere.

## How to play

| | Lean | Leap and glide | Duck |
|---|---|---|---|
| Camera, whole body | lean your body | open your arms, keep them open to glide | squat or bend down |
| Camera, one hand | tilt your hand | open your hand, keep it open to glide | drop your hand |
| Touch | drag a thumb left or right | on the path: tap or flick up to leap, hold in the air to glide. In the open sky: hold to fly, let go or pull down to dive | flick down |
| Touch, tilting | tilt your phone (choose it on the title page) | tap to leap, hold to glide | flick down |
| Keyboard | `A` `D` or `←` `→` | `Space`, `W` or `↑`, hold to glide | `S` or `↓` |
| Mouse | move left or right | press, hold to glide | right button |
| Gamepad | left stick | `A` or right trigger, hold to glide | left trigger |

- **Follow the light.** It marks the best line and brings the colours back.
- **Ride the wind.** When a gust comes, lean until you are in the golden part of the arc.
- **Keep the flow.** Riding the wind, soft landings and close calls raise your multiplier up to ×5.
- **Mind your petals.** You have three. A fall costs one, in Standard a bump often does too, and enough light grows one back.

## What is in it

Pick what you feel like, run or fly: both rows open stage by stage, and you can change over after every one.

- **Six skyways** of 45 to 90 seconds. Each world brings something new: rivers of wind, arches, walls to duck under, low bars with loose stones behind them where you duck first and then leap, swaying bridges, banks of smoke that hide what comes next, tilting ground, low gravity.
- **Six flights** without any ground, only wind, rings and rock spires: one above every world.
- **Play together**, two to four people on one device, in one of two ways:
  - **Lantern relay**: you carry one light between you. Light a beacon, hand it on, and see how far you get with the petals you share. There are no ranks.
  - **Compete**: everyone flies the same sky in turn, and whoever flew before you comes along as a see-through figure in their own colour. Three petals each: when yours are gone, the next one flies.
- **The cloud whale.** It swallowed the colours of the sky, and yet it catches you whenever you fall. It surfaces once in every stage, and in a flight it swims along beside you for a while. Why it did it is for you to find out.
- **Voices**: a narrator and three travellers, each with a mind of their own, speak English. Subtitles in English or Chinese. In front of the camera they tell you what to do next.
- **The Windway of the Day**, endless, new every day and the same for everyone. Carry your light from beacon to beacon, and after each one choose a ring: a calm wind lights one lantern and gives a petal back, a storm lights two, with rain, smoke, narrow paths and lightning far away. Behind every ring waits another kind of way: standing stones, broken isles, low gates, crosswinds, hanging bridges, a flock of birds. The game first decides what your body shall do next, and only then builds the ground that makes you do it. Every lantern shows the lost family of the whale the way home.
- **Challenge links**: a friend opens your link and races your recorded flight.
- **Two levels**, Gentle and Standard, one button apart. In Standard the wind holds you less from stage to stage, and not at all on the endless way. When you play together, everyone picks their own. And a setting for less motion.

## How it is made

- Plain JavaScript modules and [three.js](https://threejs.org) r169. No build step, no game server, no accounts and no tracking in the game. Progress stays in your browser.
- The three travellers and the cloud whale were drawn with image models in [Meshy](https://www.meshy.ai) and sculpted with [Hyper3D Rodin](https://hyper3d.ai). Their running, leaping and gliding, the long cloak, the hair and the skirts are computed live in the wind of the game, and so are the jaw, the fins and the tail of the whale.
- Body and hand control uses [MediaPipe](https://github.com/google-ai-edge/mediapipe), served with the game and loaded only when you ask for it.
- The voices and the calls of the whale were made with [ElevenLabs](https://elevenlabs.io). The game plays the calls like an instrument: each one is tuned to the harmony of the music at that very moment.
- The birds, the water and the wind of the six worlds and the thunder far away were made with ElevenLabs as well. Everything else is computed in the browser: six pieces of music on one theme, the rain and the growl of a storm, and gusts you hear from the side they blow from.
- A challenge link carries the whole flight as a short text after the `#`, so no server ever sees it.
- Made by one human and several AIs. The worlds too were painted with generative image models. Code, words, movement, wind and music were written together with Claude.

## Run it yourself

Any static web server will do. For example, run `python -m http.server 8000` in this folder and open http://localhost:8000.

## Rights

© 2026 esseninnb-yibo. The game, its pictures, voices, code and music are not under an open licence: please play it and link to it, but ask before you reuse anything. three.js belongs to its authors and is used under the [MIT licence](vendor/THREE-LICENSE.txt), and MediaPipe belongs to Google and is used under the [Apache licence 2.0](vision/0.10.35/LICENSE).

---

**中文**：[点这里直接玩](https://yibo.work/)，手机和电脑都可以，不用安装。点“用身体玩”，站到摄像头前：身体倾斜就转向，张开双臂就起飞，一直张着就滑翔，蹲下就从横梁下面钻过去。站在两米外也看得清，从头到尾不用碰电脑：伸出一只手换按钮，张开双臂就是确定。画面只在你的设备里识别，不保存、不上传。一局结束会写你动了几分钟、张臂和下蹲几次；给人物选了体重，再写大约几千卡（按成人粗略估算）。这些也只存在你的设备里。

迎着风倾斜，风就会带着你走；跟着光，把六个褪色的世界重新染上颜色。想跑就选云路，想飞就选滑翔，各有六关，随时可以换；还有每天一条的无尽风路：从灯塔到灯塔一路点灯，每次在微风和风暴之间选一个，点亮的灯会替走散的云鲸照亮回家的路。点“一起玩”，2 到 4 个人可以接力带同一盏灯，也可以轮流飞同一段天空比一比，先飞的人会变成带自己颜色的人影陪你飞。难度有“轻松”和“标准”两档，一起玩时每个人选自己的。

人物说英文，配中文字幕。云鲸每一关都会出现一次，滑翔时还会陪你并排飞一段。

不用摄像头也能玩。手机上单指左右拖是转弯，点一下或上滑是跳，跳起来后按住屏幕就滑翔，下滑是蹲下；到了没有路的天空里，按住就飞，松手就俯冲。也可以在首页选“倾斜手机”来转弯。电脑上用 A、D 转弯，空格跳，S 蹲下。
