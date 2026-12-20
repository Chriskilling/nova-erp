# Nova ERP · 个人作品集

打开本地站只需 Node.js。在项目根目录执行 `node portfolio/scripts/serve.mjs`，访问 http://127.0.0.1:4290/ 。服务仅监听本机，视频支持 Range 请求。页面通过 HTTP 读取 gallery.json，直接双击 HTML 无法完整预览。运行作品集无需启动 ERP。

## 按用途选素材

- 国内作品页首图用 [中文封面](posters/zh-CN/01-cover.png)，接着用商品、库存、订单三张图，最后附 [实录](video/nova.mp4)。[猿急送](copywriting/YUANJISONG.md)、[程序员客栈](copywriting/PROGRAMMER_INN.md)、[闲鱼](copywriting/XIANYU.md) 各有独立文案。
- 海外平台有 [英文海报](posters/en-US/)、[英文界面](screenshots/en-US/)、[Upwork](copywriting/UPWORK.md) 和 [Fiverr](copywriting/FIVERR.md)。商品及客户示例名称保留中文。录像使用中文字幕。
- 面试可先看 [技术案例](technical/TECHNICAL_HIGHLIGHTS.md) 和 [面试题](technical/INTERVIEW.md)，从库存联动讲到文件处理与测试。
- 示例数据为虚构。没有真实服务端鉴权、商业客户或公开演示网址。对外发布前删除链接占位文字或换成获准使用的演示地址。不要将本机回环地址当作公开链接。

## 重拍与生成

从 nova-erp 根目录运行，使用 Node 22.23、现有 npm 依赖、Chrome、微软雅黑。首次运行先 npm install。下列脚本覆盖同名作品集素材，手工修图请另存。截图和录制使用新浏览器上下文。不会写入日常浏览器。

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4190 --strictPort
```

另开终端运行以下命令。可通过 BASE 改用其他本地 ERP 地址，保留末尾斜杠。

```powershell
node portfolio/scripts/capture.mjs
node portfolio/scripts/posters.mjs
node portfolio/scripts/catalog.mjs
```

capture 复用 tests/excel-fixtures.mjs，生成 .temp/phase8 测试簿。海报在 templates/messages.mjs 改标题，在 templates/poster.css 改样式，画面选区见 scripts/posters.mjs。UI 大改后需重新核对选区。catalog 校验 PNG 数量与像素并写入索引。

## 视频

录制使用 Chrome DevTools Protocol 获取页面帧，在页面上叠印本地字幕。中间帧在 .temp/film，不放入作品集。需本地有 libx264 的 FFmpeg。可将 FFMPEG 环境变量设为可执行文件绝对路径。本次 Windows x64 在项目临时目录单独安装编码器，无需改动 ERP 的依赖清单。

```powershell
npm install --prefix .temp/media --no-save @ffmpeg-installer/win32-x64
node portfolio/scripts/video.mjs
node portfolio/scripts/check-video.mjs
```

[分镜](video/STORYBOARD.md)对应 [字幕时间轴](video/nova.srt)。重录耗时随机器而变，如时长变化请同步修改 index.html 的时长标签。检查脚本生成 .temp/film/check.png，每五秒抽帧，拼图末尾空位为填充。启动预览站后另开终端执行 `node portfolio/scripts/verify.mjs` 验证页面及视频。
