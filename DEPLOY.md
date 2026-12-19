# 32 · 巴公房子 | T06 评委及部署维护人

仓库 https://github.com/clinsons-cloud/saig-32-guest-assistant
在 main 的交付快照执行 git rev-parse HEAD，核对包内 VERSION.txt 的完整提交号。
web/ 提供 HTML、CSS、原生 JavaScript，serve.py 启动 HTTP 服务。
backend/ 处理问答、派单与结伴，knowledge/ 保存五语资料及出处。

## 本机启动

使用含 SQLite 的 Python 3.9+ 和现代浏览器，无第三方包。用 unzip 解压。
在项目目录运行 ./deploy.sh，权限丢失可用 sh deploy.sh。端口冲突加 --port 0。
看到启动地址后打开 http://127.0.0.1:8732/host，端口按输出替换。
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
