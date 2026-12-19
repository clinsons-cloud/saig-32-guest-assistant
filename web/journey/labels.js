// Same order as the verified hotel catalogue. No country is inferred from the UI language.
export const ids=['zh','en','de','ko','yue'];
export const names=['简体中文','English','Deutsch','한국어','廣東話（香港）'];
export const short=['简','EN','DE','한','粵'];
const entries=`
demo|本机演练 · 虚构角色|Local demo · Fictional guests|Lokale Demo · fiktive Gäste|체험용 가상 인물|本機演練 · 虛構角色
demoTab|换角色|Switch role|Rolle|역할 변경|轉角色
myTrip|我的行程|My trip|Mein Tag|내 일정|我嘅行程
local|本地|Local|Vor Ort|현지|本地
nextDay|明天|Tomorrow|Morgen|내일|聽日
homeDay|从巴公出发|From Bagong House|Ab Bagong|바궁에서 출발|由巴公出發
tripLine|行程地图|My map|Reisekarte|일정 지도|行程地圖
peopleLine|找旅伴|Find companions|Mitreisen|동행 찾기|搵旅伴
hostMine|我的邀请|My invites|Einladungen|내 초대|我嘅邀請
doNew|用我的行程发起|Invite to my trip|Zu meiner Tour einladen|내 일정으로 초대|用我嘅行程邀請人
goMap|查看行程|View trip|Reiseplan|일정 보기|睇行程
under|孩子交朋友|New friends for the kids|Kinder lernen sich kennen|아이들끼리 친구 되기|小朋友識新朋友
watch|家长各自照看，不必全程同行|Each family stays with their children. No need to spend the day together.|Eltern bleiben bei ihren Kindern. Danach kann jede Familie für sich weiterziehen.|보호자가 곁에서 지켜봐요. 하루 종일 동행하지 않아도 돼요.|家長各自睇住，唔使全程同行
meetKids|只约孩子一起玩|Just a play break|Nur zum Spielen|아이들 놀이만|只約小朋友一齊玩
chimes|孩子一起找编钟|Find the bells together|Gemeinsam die Glocken entdecken|함께 편종 찾기|小朋友一齊搵編鐘
forKids|让孩子认识新朋友|For kids to make friends|Spielkontakte für Kinder|아이에게 새 친구를|畀小朋友識新朋友
wishCross|认识其他国家的孩子|Meet children from abroad|Spieltreffen über Grenzen hinweg|다른 나라 아이들과 만나기|識其他國家嘅小朋友
friendsTask|一起打个招呼|Say hello together|Sagt euch Hallo|같이 인사하기|一齊打招呼
shortGame|只约这一站 · 家长在场|One stop only · parents stay|Nur ein Halt · Eltern bleiben dabei|이곳에서만 · 보호자 동반|只約呢一站 · 家長在場
firstHi|你好！用你的语言怎么说“你好”？|Hi! How do you say hello in your language?|Hallo! Wie sagt ihr in eurer Sprache Hallo?|안녕! 너희 말로 안녕은 뭐라고 해?|你好！用你嘅語言點講「你好」？
pairGame|轮流找一种相同的颜色，用自己的语言说给新朋友听|Take turns finding the same colour and saying it in your own languages.|Sucht abwechselnd die gleiche Farbe und sagt sie in eurer Sprache.|같은 색을 찾아 각자 자기 나라 말로 알려 주세요.|輪流搵同一隻顏色，用自己嘅語言講畀新朋友聽
activityGate|双方家长在入口核对会面码|Parents compare codes at the entrance|Eltern vergleichen ihre Codes am Eingang|입구에서 보호자끼리 코드 확인|雙方家長喺入口對碼
intro|想认识谁？|Who would you like to meet?|Wen möchten Sie treffen?|누구를 만나고 싶나요?|想識邊啲人？
sameN|同国/地区|Same origin|Gleiche Herkunft|같은 나라·지역|同國或地區
crossN|跨国|Different origins|International|다른 나라|跨國
students|大学生|Students|Studierende|대학생|大學生
allPlans|看大家的行程|Browse all trips|Alle Touren|모든 일정|睇大家嘅行程
matchPlan|匹配我的行程|Match my trip|Passende Touren|내 일정과 매칭|配對行程
overlap|同站 · 时间相近|Same stop · similar time|Gleicher Halt · ähnliche Zeit|같은 장소 · 비슷한 시간|同一站 · 時間相近
matching|按日期、同站前后 60 分钟和共同语言匹配|Same day and language, same stop within one hour|Gleicher Tag, Ort und Sprache, max. 60 Min. Abstand|같은 날·장소, 60분 이내, 같은 언어|同日同站、相差一小時內、同一語言
share_kids|孩子一起玩|Play together|Spieltreffen|아이들 놀이|小朋友一齊玩
share_familyGuide|亲子拼讲解|Family guide share|Familienführung teilen|가족 해설 나누기|親子夾導賞
guideIn|合请{n}讲解|Share a guide in {n}|Führung teilen · {n}|{n} 해설 함께 듣기|夾請{n}導賞
gLang|讲解语言|Guide language|Sprache der Führung|해설 언어|導賞語言
meetFirst|餐厅入口会合 · 双方核对|Meet at the restaurant entrance · Compare codes|Am Restauranteingang Code abgleichen|식당 입구에서 코드 확인|餐廳門口見 · 雙方對碼
invite|一起去|Join in|Mitkommen|같이 가기|一齊去
adult|由成年人发起。孩子不建档，监护人全程在场|Adults arrange this and stay present. No child profiles.|Nur Erwachsene verabreden sich und bleiben dabei. Keine Kinderprofile.|성인만 신청하고 보호자가 함께해요. 아동 정보는 저장하지 않아요.|大人安排，監護人全程在場，唔記錄小朋友資料
soloLabel|各自走，只在活动时碰面|Meet just for the activity|Nur zur Aktivität treffen|활동 시간에만 만나요|各自行，只喺活動時見
timeShare|一起走一段|Join for part of the day|Eine Etappe zusammen|일부 구간만 함께|一齊行一段
planEdit|调整行程|Edit itinerary|Plan ändern|일정 수정|改行程
setPlan|设为我的行程|Use this itinerary|Als meinen Plan nutzen|내 일정으로 설정|設做我嘅行程
save|保存行程|Save trip|Plan speichern|일정 저장|儲存行程
preset1|编钟与湖畔|Bells & lakeside|Glocken und See|편종과 호수|編鐘同湖畔
preset2|登楼看长江|Tower & river|Turm und Fluss|누각과 강|登樓望長江
noFit|暂时没有合适的同路人|No matches yet|Noch keine Treffer|아직 맞는 일정이 없어요|暫時未搵到啱嘅人
origin|我来自|From|Herkunft|출신|我嚟自
chosenLang|我想使用|I speak|Meine Sprache|사용 언어|我想用
DE|德国|Germany|Deutschland|독일|德國
AT|奥地利|Austria|Österreich|오스트리아|奧地利
CH|瑞士|Switzerland|Schweiz|스위스|瑞士
CN|中国|China|China|중국|中國
HK|中国香港|Hong Kong, China|Hongkong, China|홍콩, 중국|中國香港
CA|加拿大|Canada|Kanada|캐나다|加拿大
GB|英国|UK|Großbritannien|영국|英國
FR|法国|France|Frankreich|프랑스|法國
US|美国|USA|USA|미국|美國
KR|韩国|South Korea|Südkorea|한국|韓國
JP|日本|Japan|Japan|일본|日本
AU|澳大利亚|Australia|Australien|호주|澳洲
NL|荷兰|Netherlands|Niederlande|네덜란드|荷蘭
family_only|此行程需亲子家庭至少两人|At least two from a family|Nur Familien ab zwei Personen|가족 두 명 이상|親子家庭最少兩位
sameLang|此邀请需要共同的讲解语言|A shared tour language is required|Gleiche Führungssprache nötig|해설 언어가 같아야 해요|導賞語言要一致
joinBtn|同意并查看同行|Agree & see trips|Zustimmen und ansehen|동의하고 보기|同意並睇行程
changeMe|更换身份会结束公开邀请|Changing profile ends public invitations|Profilwechsel beendet offene Einladungen|프로필 변경 시 공개 초대 종료|轉身份會結束公開邀請
consentInfo|仅自愿参加的成年住客能看见标签，离线后隐藏|Only participating adult guests see your tags. Hidden when inactive.|Nur teilnehmende Erwachsene sehen Ihre Angaben. Inaktiv werden sie ausgeblendet.|참여하는 성인에게만 표시하고 비활성 시 숨겨요.|只限自願參加嘅成年住客睇標籤，離線後隱藏
notBooked|只确认同行。讲解、门票和车需另行确认|Companions only. Guides, tickets and rides are separate.|Nur die Verabredung gilt. Führung, Tickets und Fahrt separat klären.|동행만 확정돼요. 해설·입장·차량은 별도 확인하세요.|只確認同行，導賞、門票同車要另行確認
seatsLeft|余 {n} 位|{n} spots|{n} Plätze|{n}자리|餘 {n} 位
used|已保存|Saved|Gespeichert|저장됨|已儲存
guestNo|如想结伴，请联系现场员工开通。参加前需本人同意。|Ask the team to set up group finder. You choose whether to join.|Das Team hilft beim freiwilligen Mitreisen.|동행 찾기는 현장 직원에게 문의 후 직접 동의해 주세요.|想搵旅伴，請聯絡現場職員，由你決定參唔參加。
onDuty|餐厅 · {n} 位服务员在线|Restaurant · {n} on duty|Restaurant · {n} im Dienst|식당 직원 {n}명 근무 중|餐廳 · {n} 位服務員在線
nearest|最近的是{n}服务员|Nearest · {n}|Am nächsten · {n}|가장 가까운 직원 · {n}|最近係{n}服務員
byArea|按服务区域就近安排|Matched by service area|Nach Servicebereich|담당 구역 기준|按服務區域就近安排
pickSeat|我坐在|My table|Mein Tisch|내 자리|我坐喺
chooseSeat|选座位查看谁最近|Choose your table to find the nearest server|Tisch für die nächste Bedienung wählen|자리를 선택해 가까운 직원을 확인하세요|揀座位睇吓邊位最近
changeSeat|更换座位|Change table|Tisch wechseln|자리 변경|轉位
checking|正在查看当班人员|Checking who’s on duty|Dienstplan wird geladen|근무 직원 확인 중|查緊當值職員
offlineTeam|请向身边的服务员示意|Wave to a nearby server|Winken Sie dem Service zu|가까운 직원에게 손을 들어 주세요|向身邊嘅服務員招手
noStaff|请向身边的服务员示意|Wave to a nearby server|Winken Sie dem Service zu|가까운 직원에게 손을 들어 주세요|向身邊嘅服務員招手
alreadyCalled|这桌已有人呼叫，请稍候|Someone at this table has already called|An diesem Tisch wurde schon gerufen|이 테이블은 이미 호출했어요|呢枱已經叫咗人，請稍等
invalid_qr|可在下方直接选择座位|Choose your table below|Bitte unten den Tisch wählen|아래에서 자리를 선택하세요|可以直接喺下面揀座位
expired|座位已过期，请在下方选座|Select your table below to continue|Bitte unten den Tisch wählen|아래에서 자리를 선택하세요|請喺下面揀座位
guestAssistant|住客助手|Guest assistant|Gästeservice|투숙객 안내|住客助手
ask|想问点什么？|Ask the hotel|Frage zum Hotel?|호텔에 문의하기|有咩想問？
askTitle|住店问答|Ask the hotel|Fragen zum Hotel|호텔 문의|住店問答
quick_arrival|几点入住|Check-in|Check-in|체크인|幾點入住
quick_departure|几点退房|Check-out|Check-out|체크아웃|幾點退房
quick_hours|早餐时间|Breakfast|Frühstück|조식 시간|早餐時間
quick_luggage|行李寄存|Bag storage|Gepäck|짐 보관|寄存行李
deskLink|服务员|Server|Bedienung|직원|服務員
frontDesk|前台|Front desk|Rezeption|프런트|前台
navCards|双语卡|Phrases|Karten|회화 카드|雙語卡
navStory|巴公往事|History|Historie|건물 이야기|巴公往事
sampleFamily|德国 · 亲子家庭|German family|Deutsche Familie|독일인 가족|德國 · 親子家庭
sampleWish|认识其他国家的孩子|Meet kids from abroad|Kinder aus aller Welt|다른 나라 아이들과 교류|識其他國家嘅小朋友
atTable|一楼餐厅|Restaurant|Restaurant|1층 레스토랑|一樓餐廳
liMini|黎黄陂路|Lihuangpi|Lihuangpi|리황피루|黎黃陂路
hanMini|汉街|Han St|Han-Str.|한제|漢街
call|呼叫最近的服务员|Call nearest server|Nächste Bedienung rufen|가장 가까운 직원 호출|呼叫最近嘅服務員
leave|退出结伴|Leave group finder|Abmelden|동행 찾기 종료|退出結伴
team|身边的服务员|Nearby team|Team in der Nähe|가까운 직원|附近嘅同事
terrace|露台|Terrace|Terrasse|테라스|露台
lobby|大堂|Lobby|Lobby|로비|大堂
window|窗边|Window|Fenster|창가|窗邊
inside|内厅|Dining room|Saal|홀|內廳
first|离我最近|Nearest|Am nächsten|가장 가까움|最近
backup|可支援|Backup|Unterstützung|지원|支援
rinAgain|再请人过来|Call again|Erneut rufen|다시 호출|再叫人
handed|已转给同事|Reassigned|Weitergeleitet|담당 변경|已轉畀同事
wait|已发出|Sent|Gesendet|요청됨|已發出
han|楚河汉街|Han Street|Han-Straße|한제|楚河漢街
lake|东湖听涛|East Lake|Donghu-See|동호|東湖聽濤
tower|黄鹤楼|Yellow Crane Tower|Kranichpagode|황학루|黃鶴樓
banovMini|巴公|Bagong|Bagong|바궁|巴公
museumMini|省博|Museum|Museum|박물관|省博
lakeMini|东湖|East Lake|Donghu|동호|東湖
towerMini|黄鹤楼|Tower|Pagode|황학루|黃鶴樓
clockMini|江汉关|Customs|Zollhaus|세관|江漢關
aboutMuseum|曾侯乙编钟有 65 件。和新朋友找一找，哪件最小？|There are 65 bells. Can you and a new friend spot the smallest?|65 Glocken. Findet ihr gemeinsam die kleinste?|편종은 65개예요. 새 친구와 제일 작은 종을 찾아보세요.|曾侯乙編鐘有 65 件，同新朋友搵吓邊件最細？
aboutTower|从蛇山上的黄鹤楼找长江大桥|Look for the Yangtze Bridge from the tower on Snake Hill.|Sucht die Jangtse-Brücke vom Turm auf dem Schlangenberg aus.|서산 황학루에서 장강대교를 찾아보세요.|喺蛇山黃鶴樓望吓長江大橋
aboutLake|沿听涛湖岸，散步去行吟阁|Walk along Tingtao to Xingyin Pavilion.|Am Ufer von Tingtao zum Xingyin-Pavillon spazieren.|팅타오 호숫가에서 행음각까지 걸어요.|沿聽濤湖邊行去行吟閣
aboutHan|午间休息，找一份喜欢的武汉小吃|Take a lunch break and try a Wuhan snack.|Mittagspause mit einer Spezialität aus Wuhan.|점심에 우한 간식을 맛보세요.|食晏時試吓武漢小食
aboutClock|在沿江大道看看老海关的钟楼|Look for the old customs clock tower by the river.|Am Ufer den Uhrturm des alten Zollhauses suchen.|강변에서 옛 세관 시계탑을 찾아보세요.|喺沿江大道望吓舊海關鐘樓
play23|听中文导览 · 合成语音|Mandarin tour · AI voice|Chinesisch · KI-Stimme|중국어 해설 · 합성 음성|聽普通話導覽 · 合成語音
past|公寓与酒店|Then & now|Damals und heute|어제와 오늘|公寓同酒店
fit|看全程|Full route|Übersicht|전체 보기|睇全程
street|看这条街|Street view on map|Straßenkarte|거리 지도|睇呢條街
addressTo|给司机看|Show driver|Fürs Taxi|기사에게 보여주기|畀司機睇
mapHint|按序看站点 · 非导航|Stops in order · not navigation|Stationen · keine Navigation|방문 순서 · 내비 아님|順序睇站 · 非導航
detour|沿途加一站|Add a nearby stop|Noch ein Halt|주변 들를 곳 추가|沿途加一站
around|沿途的武汉|Wuhan on the way|Wuhan unterwegs|가는 길의 우한|沿途嘅武漢
localLife|体验中国本地生活|Live like a local|China vor Ort erleben|중국 현지 생활|體驗中國本地生活
foodK|餐饮|Food|Essen|맛집|飲食
shopK|购物|Shopping|Einkaufen|쇼핑|購物
experienceK|体验|Experiences|Erlebnisse|체험|體驗
guideK|讲解|Guide|Führung|해설|導賞
tea|老街过早|Old town breakfast|Altstadtfrühstück|구시가지 아침|老街食早餐
giftStop|茶与明信片|Tea & postcards|Tee & Postkarten|차와 엽서|茶同明信片
picnic|湖畔散步|A lakeside stroll|Am See spazieren|호숫가 산책|湖邊散步
viewTower|看江与飞檐|Rooftops & river|Dächer und Fluss|강과 처마|望江同飛簷
cityGuide|听懂编钟|Discover the bells|Glocken verstehen|편종 해설|聽懂編鐘
eats|武汉热干面|Hot dry noodles|Wuhan-Nudeln|러간몐|武漢熱乾麵
byCity|外部平台 · 美团|Meituan · external|Meituan · extern|메이퇀 · 외부|美團 · 外部平台
toPartner|复制中文关键词后到平台搜索。价格、可用语种与预订以对方为准|Copy the Chinese search term. Check prices, languages and bookings with the provider.|Chinesischen Suchbegriff kopieren. Preise, Sprache und Buchung beim Anbieter prüfen.|중국어로 검색하세요. 가격·언어·예약은 업체에 확인하세요.|複製中文關鍵詞去平台搵。價錢、語言同預訂要問商戶
copy|复制|Copy|Kopieren|복사|複製
copyOk|已复制|Copied|Kopiert|복사됨|複製咗
motto|物理空间有限，数字空间无限|Limited floor space, limitless digital possibilities|Begrenzter Raum, unbegrenzte digitale Möglichkeiten|한정된 공간, 무한한 디지털 가능성|實體空間有限，數碼空間無限
vision|无限想象|More possibilities|Mehr Möglichkeiten|더 많은 가능성|無限想像
tableCity|一张餐桌，一座城|One table, a whole city|Ein Tisch, eine Stadt|한 테이블에서 도시 전체로|一張餐枱，一座城
visionText|一楼的面积有限，手机里的服务可以延伸到整座武汉。酒店撮合需求，合作方提供服务|The dining room has walls. Guest service can reach all of Wuhan. The hotel connects guests to local providers.|Die Fläche ist begrenzt. Der Service reicht in die ganze Stadt. Das Hotel vermittelt, lokale Partner leisten den Service.|공간은 한정돼도 서비스는 도시 전체로 뻗어요. 호텔이 연결하고 현지 업체가 제공해요.|一樓面積有限，手機服務可以去到全武漢。酒店牽線，商戶提供服務
future|设想 · 未接入|Idea · not connected|Idee · nicht aktiv|구상 · 미연동|構想 · 未接駁
partners|同语讲解、餐桌预订、文创配送|Guides, dining bookings and gift delivery|Führungen, Reservierungen und Geschenklieferung|해설·식당 예약·선물 배송|同語導賞、餐廳訂枱、手信配送
illustration|AI 生成的建筑插画|AI-generated illustration|KI-generierte Illustration|AI 생성 건축 일러스트|AI 生成建築插畫
credits|资料与图片出处|Sources & credits|Quellen und Bildnachweise|자료 출처|資料同相片來源
done|完成|Done|Fertig|완료|完成
`.trim().split('\n').map(row=>row.split('|'));
const extra=Object.fromEntries(entries.map(([key,...v])=>[key,v]));
export const t=(i,k,n='')=>(extra[k]?.[i]??words[k]?.[i]??k).replace('{n}',String(n));
