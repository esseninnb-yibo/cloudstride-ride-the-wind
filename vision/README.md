# Body and hand recognition

Unchanged files from Google's MediaPipe, licence Apache 2.0 (see `0.10.35/LICENSE`). They run on the player's device only and are fetched when the player turns on the camera.

| File | Source |
|---|---|
| `vision_bundle.mjs`, `vision_wasm_module_internal.js`, `vision_wasm_module_internal.wasm` | npm package `@mediapipe/tasks-vision` 0.10.35, sha512 `HOvadwVRE6JC+45nyYhmnywnr5h/J8KZvOeUNVOG9q/0875pZgItznFB9bRTvLc264YSJqiZ1NsIpCStJw/egg==` |
| `pose_landmarker_lite.task` | https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task |
| `hand_landmarker.task` | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task |

Source code: https://github.com/google-ai-edge/mediapipe. Stay on 0.10.35: from 1.0 on the package reports usage numbers to a Google server.
