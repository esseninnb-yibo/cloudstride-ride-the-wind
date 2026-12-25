# Cloudstride: Ride the Wind

[![A traveler in a green cloak looks along a narrow stone road that winds towards floating gardens](assets/cover.jpg)](https://esseninnb-yibo.github.io/cloudstride-ride-the-wind/)

**[Play it in your browser](https://esseninnb-yibo.github.io/cloudstride-ride-the-wind/)**. Phone, tablet or computer, free, nothing to install. English and Chinese.

The wind is not your enemy. Lean into it and it carries you. Follow the last light along narrow skyways and paint six pale worlds back into colour.

## How to play

| | Lean | Leap and glide |
|---|---|---|
| Touch | drag a thumb left or right | tap or flick up, keep holding to glide |
| Keyboard | `A` `D` or `←` `→` | `Space`, `W` or `↑`, hold to glide |
| Mouse | move left or right | press, hold to glide |
| Gamepad | left stick | `A` or right trigger, hold to glide |
| Camera, whole body | lean your body | open your arms, keep them open to glide |
| Camera, one hand | tilt your hand | open your hand, keep it open to glide |

- **Follow the light.** It marks the best line and brings the colours back.
- **Ride the wind.** When a gust comes, lean until you are in the golden part of the arc.
- **Keep the flow.** Riding the wind, soft landings and close calls raise your multiplier up to ×5.
- **Mind your petals.** You have three. A fall costs one, and enough light grows one back.

**Play with your body** is on the title page. Stand or sit in front of a camera, try each move once and set off. The picture is read on your own device and is never stored or sent anywhere.

There are six skyways of 45 to 75 seconds, a new endless Windway every day that is the same for everyone, and challenge links: a friend opens your link and races your recorded flight.

## How it is made

- Plain JavaScript modules and [three.js](https://threejs.org) r169. No build step, no game server, no accounts and no tracking in the game. Progress stays in your browser.
- The three travelers were drawn with GPT Image and sculpted and rigged with [Hyper3D Rodin](https://hyper3d.ai). Their running, leaping and gliding, the long cloak, the hair and the skirts are computed live in the wind of the game.
- Body and hand control uses [MediaPipe](https://github.com/google-ai-edge/mediapipe), served with the game and loaded only when you ask for it.
- All sound is computed in the browser: six pieces of music on one theme, and a wind you hear from the side it blows from.
- A challenge link carries the whole flight as a short text after the `#`, so no server ever sees it.
- Made by one human and several AIs. The worlds too were painted with generative image models. Code, movement, wind and music were written together with Claude.

## Run it yourself

Any static web server will do. For example, run `python -m http.server 8000` in this folder and open http://localhost:8000.

## Rights

© 2026 esseninnb-yibo. The game, its pictures, code and music are not under an open licence: please play it and link to it, but ask before you reuse anything. three.js belongs to its authors and is used under the [MIT licence](vendor/THREE-LICENSE.txt), and MediaPipe belongs to Google and is used under the [Apache licence 2.0](vision/0.10.35/LICENSE).

---

**中文**：[点这里直接玩](https://esseninnb-yibo.github.io/cloudstride-ride-the-wind/)，手机和电脑都可以，不用安装。迎着风倾斜，风就会带着你走；跟着光跑，把六个褪色的世界重新染上颜色。手机上单指左右拖是倾斜，点一下或上滑是跳，不松手就滑翔。也可以点“用身体玩”，站在摄像头前倾斜身体、张开双臂来玩；画面只在你的设备里识别，不保存、不上传。
