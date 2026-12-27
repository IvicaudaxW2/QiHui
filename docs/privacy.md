# 棋回 · QiHui 隐私政策 / Privacy Policy

v0.9.2 · 2026-12-28

## 中文

棋回用于复盘已完成的国际象棋对局和练习错题。没有开发者账号、数据后台、广告或使用统计。点评由本机程序生成，不能代表多邻国的官方复盘。

**示例**　自编的五局示例随插件提供。示例练习与个人棋库隔离，退出示例后不计入个人进度。语言选择仍会保留。

**本地棋库**　PGN 文件在浏览器内处理。棋回存储标准化走法、执棋颜色、结果、可识别的对局日期（按天）、对局标识摘要、分析和进度。不会保留原始姓名、赛事标签、评注或上传棋谱。离线功能无需多邻国账号。语言包和 Stockfish 随扩展提供。切换语言时，标签页会临时保留棋盘和练习步骤，恢复后移除。

**可选的站点同步**　仅在 [中国站对战记录页](https://www.duolingo.cn/chess-matches) 和 [国际站对战记录页](https://www.duolingo.com/chess-matches) 加载网站脚本以显示入口。两站的同步和打开时自动检查默认关闭。首次升级到加密棋库时，两站需重新确认，自动检查需单独开启。勾选确认不能授予平台许可。请先核对 [中国站条款](https://www.duolingo.cn/terms) 和 [国际站条款](https://www.duolingo.com/terms?wantsPlainInfo=1)。未获明确许可时请选择本机 PGN。国际站只做过模拟验证。

用户同意上述处理并发起同步，或明确启用打开时自动检查后，扩展可能打开所选站点的后台标签页。站点脚本识别该页自身加载的记录地址，使用浏览器现有登录状态向该站请求最近最多 100 条记录及必要详情。请求可能包含账号和对局标识，由对应站点处理。不会定时轮询，不读取密码或复制 Cookie，不访问无关浏览记录。开发者不接收棋谱、账号或练习记录。

**存档与账号**　棋库、账号摘要、练习记录和升级前副本用 AES-256-GCM 加密后保存在 IndexedDB。切换语言用的临时局面也会加密。密钥由浏览器生成，保存在同一配置中，网页加密接口不允许将它导出。打开棋回时会自动解密。界面语言、音效、默认来源、迁移标记和同步开关留在浏览器本地，未加密。登录站点的账号和对局标识在本机转换为摘要，用于分开存储、去重和避免覆盖。摘要依然可能关联到具体账号。没有可靠归属的历史记录单独保留。一个 Chrome 配置里可以手动查看其他本机棋库，这项区分不能代替登录验证。共用电脑请分别使用 Chrome 配置，避免他人查看存档。

**备份与删除**　下载备份和升级前副本时，需设置至少 12 个字符的独立密码。文件使用 PBKDF2-SHA256（60 万次）派生密钥，以 AES-256-GCM 加密。棋回不保存密码，忘记后无法解锁该文件。旧版明文备份仍可导入，原文件不会自动加密或删除。备份含本机 PGN、两站全部账号的存档、账号与对局摘要、分析、练习和偏好，不含登录信息、站点访问确认和自动检查开关。只恢复可信文件。恢复会替换所有棋库并关闭两站同步。若替换已提交但设置尚未更新，下次打开会完成恢复。迁移会清理旧记录，但不能保证磁盘历史副本已被抹除。从旧版升级时，如有记录，会单独保留一次升级前副本，供「备份与恢复」下载。副本保存在本机 IndexedDB，恢复普通备份不会抹去该副本。

可在「我的总结 → 同步设置与帮助」关闭同步。关闭同步不会清除已保存的内容。移除扩展会删除浏览器内的扩展数据，包括升级前副本。操作前请先备份。单局 PGN 不加密，包含走法、颜色和结果。下载文件、剪贴板内容需由自己另行管理。移除扩展不影响多邻国账号。

**用途限制**　数据只用于用户可见的复盘、练习、存档和设置。不会出售数据或用于广告、信用评估、训练共享模型。棋回使用和传输用户数据时遵守 [Chrome 网上应用店用户数据政策](https://developer.chrome.com/docs/webstore/program-policies/policies) 中的有限使用要求，包括通过 Chrome API 获取的信息。

## English

QiHui reviews completed chess games and turns positions into practice. It does not operate a user account service, analytics backend or ads. Commentary is generated on the device independently of Duolingo.

**Sample games**　Five original examples are bundled with the extension. Practice in sample mode does not update your personal game library or review schedule. Your language choice is kept.

**Offline use**　PGN processing and practice work locally. The extension saves normalized moves, side, result, available game date at day precision, game digests, analysis and practice progress. Names, event fields, annotations and original PGN files are not retained. The chess engine and translations are bundled. Switching languages briefly saves the current position and exercise state in tab storage until resumption.

**Optional sync**　A site script displays an entry point on the [China](https://www.duolingo.cn/chess-matches) and [international](https://www.duolingo.com/chess-matches) match history pages. Both sync and automatic checks start off. Migrating to encrypted storage resets consent and automatic checks on both sites. Each option must be enabled separately. Use only if permitted under the applicable [China terms](https://www.duolingo.cn/terms) or [international terms](https://www.duolingo.com/terms?wantsPlainInfo=1). A checkbox cannot grant platform permission. International sync was tested with simulated data only.

On request, or when opening the extension after enabling automatic checks, QiHui may open a background tab for the chosen site. It uses that page’s own history address and browser sign-in to request up to 100 recent records and relevant details from that site. These requests may include account and match identifiers processed by that site. The extension does not poll, read passwords, copy cookies or inspect unrelated browsing history. Developers do not receive accounts, games or progress.

**Storage**　QiHui uses AES-256-GCM for libraries, account digests, practice records and the pre-upgrade copy in IndexedDB. Temporary board state used during a language change is also encrypted. The browser generates a non-exportable Web Crypto key in the same profile. QiHui unlocks the data automatically. Display language, sound, source, migration status and sync switches are local, unencrypted settings. Locally derived account and game digests separate records and detect duplicates. Digests may still be linkable to an account. Unattributed records are kept separate. Anyone using the same browser profile can manually select a saved notebook. Use different Chrome profiles on a shared device.

**Backup and removal**　Downloads of current and pre-upgrade records require a separate password of at least 12 characters. QiHui derives a key using PBKDF2-SHA256 with 600,000 iterations and encrypts the file with AES-256-GCM. It does not save the password or recover lost passwords. Older plain JSON files can still be imported. Their original files remain unchanged. Backups contain local PGN games, all saved site accounts, digests, analysis, progress and settings. They exclude sign-in data, permission acknowledgments and automatic checks. Only restore trusted files. Restoring replaces all notebooks and turns off sync. If the replacement commits before a settings update is interrupted, the next launch finishes the restore. Migration removes old records from active storage but does not guarantee erasure of disk remnants. When upgrading an existing library, one separate pre-upgrade snapshot stays in IndexedDB for download from Backup & restore, including after a regular restore. Turn off sync under Review → Sync settings & help. Removing the extension deletes its local data including that snapshot. Back up first. Exported PGNs are plain text and contain moves, side and result. Manage downloads and clipboard contents separately.

Data is used only for visible review, practice, storage and settings. It is not sold or used for ads, credit decisions or shared model training. QiHui’s use and transfer of user data, including information received through Chrome APIs, adhere to the Limited Use requirements of the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies).

[联系 / Contact](https://github.com/IvicaudaxW2/QiHui/issues) · 公开反馈请勿附上账号、私人棋谱或备份。Please omit private information, games and backups from public reports.
