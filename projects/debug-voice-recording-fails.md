# Debug Session: voice-recording-fails

Status: [OPEN]

## Bug
用户已开启权限后，聊天页“按住说话”仍无法使用，页面提示无法使用麦克风或无法语音说话。

## Hypotheses
1. 浏览器实际返回 `NotAllowedError`，麦克风仍被系统/浏览器拒绝。
2. 当前页面运行在不支持录音的 WebView/预览环境，`navigator.mediaDevices` 或 `MediaRecorder` 不可用。
3. 按住/松开事件没有正确触发，导致没有真正开始或停止录音。
4. 录音成功了，但音频为空或格式不被 ASR 接口接受。
5. ASR 接口报错，前端只显示通用失败提示。

## Evidence
待采集。

## Changes
待添加 instrumentation。
