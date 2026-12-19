# 32 · 巴公房子 | T06 评委及部署维护人

仓库 https://github.com/clinsons-cloud/saig-32-guest-assistant
在 main 的交付快照执行 git rev-parse HEAD。用完整提交号核对线上版本。若另有独立交付包，核对其 VERSION.txt。
web/ 提供 HTML、CSS、原生 JavaScript，serve.py 启动 HTTP 服务。
backend/ 处理问答、派单与结伴，knowledge/ 保存五语资料及出处。

## 电脑菜单与打印复验

- 在正常电脑浏览器打开住客首页。右上角 Tools · 工具 → Guest QR code · 顾客扫码。服务台和员工页为「员工工具」。不需要登录后台或另外维护网址。关闭弹窗后原来的页面与输入仍在。
- 弹窗选择四张桌卡或一张对折立牌，点击打印。按 A4 纵向、单面、原始比例预览。核对每种版式只出一页，所有图码均指向同一个固定的 /guest 网址，不带桌号、片段、票据或演练参数。打印区不含员工卡片、底层界面或日志。首批印刷前用实体手机检查。
- 公网使用经确认的 --public-origin 和 --public-prefix 生成固定码。本机和同网预览统一使用 serve.py 的 PUBLISHED_BASE，对应本站 https://saig.lantian.online/32 。更换门店部署时核对这个值。顾客图码 /journey/guest-card.svg 只由受信配置生成，不取请求头和页面网址。服务台原有 /scan 保留作同网测试，二者用途不同。
- 旧版服务升级后须重启本单进程以加载资源清单。保持原数据目录。核对 /journey/desktop.js、/journey/desktop.css 与 /journey/guest-card.svg 返回 200。手机模式不显示此下拉菜单。禁止向公网开放员工与管理端口。

## 住客与扫码

- 住客入口为 /guest，默认英语，简中审阅用 /guest?lang=zh。通用住客码固定指向 /guest，不附桌位或票据。/guest/table 专供短时桌牌，需现场打开本机 /host 生成。桌牌和员工权限分开。
- 本机默认运行时打开 /guest 即可预览。/scan 只在电脑本机可访问，缺少独立住客地址时不展示二维码。局域网执行示例如下。把地址和网段长度改成本机真实私网参数。省略网段长度时按 /24 限制来源。

```sh
./deploy.sh --port 8834 --offline --data-dir data/mobile-32 --lan 192.168.1.23/24
```

电脑从 http://127.0.0.1:8834/scan 展示。手机与电脑连接同一可互访的可信网络后扫码。该模式使用本地资料和 HTTP。地址或端口变化后取新码，停止服务后无法访问。请勿与 --rehearsal 共用。无须提交任何住客资料。

### 公网住客入口与固定二维码

[English](https://saig.lantian.online/32/guest) · [简体中文](https://saig.lantian.online/32/guest?lang=zh)

```sh
./deploy.sh --port 8732 --public-origin https://saig.lantian.online --public-prefix /32 --guest-port 18732 --data-dir /var/lib/saig32
```

1. 入口域名须为人工确认的 HTTPS 站点。域名参数不含路径、查询串、端口或凭据。子路径只允许一级，如 /32。站点位于根路径时省略 --public-prefix。正式站点的二维码只使用启动参数。
2. 本机 HTTPS 代理仅把 /32/ 下的请求转到 http://127.0.0.1:18732/ ，去除 /32 前缀，传递正确的 Host 并保留 Origin。配置请求速率、连接数和正文上限。不可转发管理端口 8732，不开放源码目录。员工、服务台、演练和制码均不走公网。不要用公网演示真实住客业务。
3. 使用经核验的 Git 快照。每个版本单独解压到以 40 位提交号命名的目录。通过 current 软链接加载，数据目录与程序分离。仅由服务管理器从服务端私有环境文件加载模型配置。程序目录没有 .env 时才读环境变量。可用 --offline 禁止模型调用。
4. 在服务器本机读取 http://127.0.0.1:8732/guest-qr.svg ，核对解码值恰为 https://saig.lantian.online/32/guest 。从外网访问后检查 X-SAIG32-Revision 与发布提交一致。核对英文首页、切换语言、问答、地图、联系前台。验证 /32/ 下的 host、staff、api/codes、api/host、api/staff、scan、演练脚本和私有文件均不可访问。
5. 批量印刷前用实体手机关闭 Wi-Fi 测试蜂窝网络扫码，并复核电话、授权和模型额度。更新前保全服务配置、反向代理、当前版本和数据库。回退时只切回本单匹配版本，检查配置后平滑重载代理，复验同一张码。

## 本机角色演练与复验边界

角色演练只限本机。旧截图和旧部署包不作为本版验收依据。先读 [README](README.md)。使用 python3 -B serve.py --port 8832 --rehearsal 启动虚构角色，打开 http://127.0.0.1:8832/?lang=zh&demo=1 。用 python3 -B serve.py --port 8833 --data-dir data/field-D 分开验证，打开 http://127.0.0.1:8833/host 。演练只限回环地址。新库使用第 3 版，旧库不升级。多语问答可另加 --offline 禁用外部模型。

## 常规启动

使用含 SQLite 的 Python 3.9+ 和现代浏览器，无需安装额外包，Leaflet 随静态资源提供。用 unzip 解压。
在项目目录运行 ./deploy.sh，权限丢失可用 sh deploy.sh。端口冲突加 --port 0。
看到启动地址后打开 http://127.0.0.1:8732/guest。本机服务台使用 /host，端口按输出替换。
默认可离线运行。需要模型时由维护人单独配置根目录 .env，权限 600，见空模板。
请勿分发配置、员工配对码或运行数据。仅用于可信本机演练。

## 逐项交接

1. 在 /host 先配对窗边员工并开始当班，从 A08 进入住客页。
2. 按 tests/questions.json 换中英文提问，对照答案。检查巴公往事的来源链接。
3. 询问未知服务并叫人。核对 A08 的接单、到桌和 /host?view=events 记录。
4. B03 与 A08 分别同意参与后，发布路线、申请、确认并核对会面码。只用虚构数据。
5. 运行 python3 -B -m unittest discover -s tests。说明和五图随正式材料交付。

## 停止与回退

按 Ctrl+C 停止。data/saig32-restaurant.sqlite3 由 backend/schema.sql 初始化。
部署包附空库，源码包首次启动建库。重启保留数据。请勿混用早期数据库。
回退前停服并单独保全整个 data 目录和配置，在新目录解压原版本，
使用原版本匹配的备份或空库，重新启动并复验。不要覆盖现场。
