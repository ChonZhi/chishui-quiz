# 赤水知行 · 四渡赤水题库

> 联合出品：茂奇机器人编程中心

把 Excel 题库变成手机刷题应用：**选完立即判对错、显示正确答案与解析、自动收集错题、可下一题**。

![首页](docs/screenshots/home.png)
![答题反馈](docs/screenshots/answer.png)

本项目包含两套同源界面：

- **手机网页版（H5 / PWA）**：微信里直接打开链接就能用，无需安装、无需登录；已配置 GitHub Pages 自动部署。
- **微信原生小程序**：完整 WXML/WXSS/JS 工程，导入微信开发者工具即可真机预览；正式发布只需替换 AppID 并扫码上传。

题库共 **80 题**，来自《四渡赤水题库总表.xlsx》，包含：

| 篇章 | 题数 |
| --- | --- |
| 四渡赤水 | 20 |
| 长征精神 | 20 |
| 机器人原理与编程 | 20 |
| 机器人竞赛与安全 | 20 |

题型：单选 56、判断 16、多选 8；基础 56、提高 24。

## 功能

- 顺序练习、随机 20 题、按篇章练习、错题重练、单题回顾
- 单选/判断点击即判；多选选好后提交
- 答对/答错反馈，正确选项高亮，显示解析
- 答错自动进错题本，之后答对自动移出
- 练习进度、正确率、连续答对、篇章掌握度、最近作答
- 进度与错题保存在本机（`localStorage` / `wx.setStorageSync`），无后端、无需登录
- 手机优先布局，支持安全区；网页版可添加到主屏幕离线使用

## 目录

```text
wechat-quiz/
├─ docs/                    # 手机网页版，GitHub Pages 发布目录
│  ├─ index.html
│  ├─ css/app.css
│  ├─ js/app.js
│  ├─ data.js               # 由 Excel 自动生成
│  ├─ icons/
│  ├─ manifest.webmanifest
│  └─ sw.js
├─ miniprogram/             # 微信原生小程序，导入这个目录
│  ├─ app.js / app.json / app.wxss
│  ├─ pages/
│  │  ├─ index/             # 首页
│  │  ├─ quiz/              # 刷题
│  │  ├─ result/            # 本轮结果
│  │  ├─ wrong/             # 错题本
│  │  └─ report/            # 学习报告
│  ├─ data/questions.js     # 由 Excel 自动生成
│  ├─ utils/
│  ├─ assets/tab/           # tabBar 图标
│  └─ project.config.json
└─ tools/
   ├─ build_data.py         # Excel → H5 + 小程序数据
   ├─ make_icons.py         # 图标
   └─ screenshot.mjs        # 本地视觉验收
```

## 更新题库

修改 Excel 后，在项目根目录执行：

```powershell
python tools\build_data.py "D:\QQTemp\四渡赤水题库总表.xlsx"
```

脚本会读取 `题库总表` 工作表，校验题干、选项、答案、解析，并同时重写：

- `docs/data.js`
- `miniprogram/data/questions.js`

如果列名有变化，改 `tools/build_data.py` 里的列名映射即可。答案支持 `A`、`ABC`、`A、C`、`正确/错误` 等写法；判断题没有选项时会自动补“正确/错误”。

当前解析结果：**80 题全部有效，无跳过行**。

## 本地预览网页版

```powershell
cd docs
python -m http.server 8765
```

浏览器打开 `http://127.0.0.1:8765/`。手机与电脑同一 Wi-Fi 时，也可以用电脑局域网 IP 访问。

## 部署网页版

仓库已配置 GitHub Pages，发布目录为 `docs/`。更新后：

```powershell
git add .
git commit -m "Update quiz"
git push
```

Pages 会自动重新构建。当前线上地址见仓库的 **Settings → Pages**，或直接访问：

```text
https://chonzhi.github.io/chishui-quiz/
```

> 题库会随网页公开可访问；页面已加 `noindex` 和 `robots.txt`，但这不是访问控制。如果题库不能公开，请改成本机/局域网部署，或只使用小程序版本。

## 导入微信小程序

1. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。
2. 选择“导入项目”，目录选本仓库的 `miniprogram/`。
3. AppID 可以先用 `touristappid` 本地体验；要真机预览/上传，填自己的小程序 AppID。
4. 在开发者工具里点“编译”“预览”，扫码即可在手机上刷题。
5. 正式发布：开发者工具点“上传” → 微信公众平台提交审核 → 发布。

`project.config.json` 中：

```json
"appid": "touristappid"
```

把它替换成你的 AppID（`wx` 开头）。**上传和发布必须由该小程序的开发者/管理员扫码授权，第三方无法在没有 AppID 和扫码的情况下自动完成微信审核发布。**

小程序上线前建议在公众平台补齐：

- 小程序名称（如“赤水知行”）、头像、简介
- 服务类目：教育 / 在线教育（以平台可选项为准）
- 用户隐私保护指引：本项目不收集、不上传任何个人信息，所有数据仅存本机

## 数据与隐私

- 无服务器、无数据库、无埋点、无第三方 SDK。
- 网页版进度存在浏览器 `localStorage`；小程序存在 `wx` 本地缓存。
- 清除浏览器数据/删除小程序会同时清除进度。
- 网页版是静态公开站点，题库内容可被访问；请勿放入不适合公开的题目。

## 已知限制

- 进度不跨设备同步（没有账号体系）。
- 微信小程序正式上线需要注册主体、AppID、类目审核；代码本身已就绪。
- 网页版在微信内打开时，部分旧版微信可能不支持 PWA 离线缓存，但在线使用不受影响。

## 验收记录

- Excel：80 行全部解析成功，4 个篇章各 20 题；答案分布与选项校验通过。
- H5：390×844、360×800 手机视口下检查首页、答题反馈、多选提交、结果页、错题本、报告页。
- 小程序：JS/JSON 语法检查、WXML 标签结构检查、事件处理函数一致性检查、存储判题逻辑单元测试通过；真机效果需在微信开发者工具中最终确认。
