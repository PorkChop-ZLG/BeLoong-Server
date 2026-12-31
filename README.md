# 『化龍』1.4.1-fix 官方服务端

配套『化龍』1.4.1-fix 客户端，使用 Minecraft 1.21.1、NeoForge 21.1.268 和 Java 21。

## 整合包项目地址

[『化龍』整合包项目](https://github.com/PorkChop-ZLG/BeLoong)

## 服务端更新原则

通常等整合包完成开发并正式发布后，再更新对应版本的服务端。开发期间无需实时同步每次改动。

## 开服前

1. 解压到独立目录，确认 `java -version` 显示 Java 21。请先阅读并同意 [Minecraft EULA](https://aka.ms/MinecraftEULA)。
2. 在 `user_jvm_args.txt` 中按机器内存设置堆上限，例如单独添加一行 `-Xmx6G`。以 `#` 开头的示例不会生效。
3. 本包默认使用 `online-mode=false`，自选模组「龙之登录」未启用。开放外网前请配置玩家身份验证。
4. 从旧版升级时，先停服并备份完整目录，在副本中迁移世界和服主设置。使用新包整套模组、脚本和运行库，避免留下旧版 JAR。保留 `template` 目录，它提供龙宫维度的地图。

## 从 1.4.1 升级到 1.4.1-fix

**升级前请备份整个世界，尤其是龙宫里的玩家建筑和容器。** 本版将 `config/beloong-common.toml` 中的 `templateVersion` 从 4 调至 5。默认配置下，旧存档的版本标记缺失或不等于 5 时，首次开服会用模板替换整个龙宫维度。需要保留原龙宫时，在首次启动前将该文件中 `[template_update]` 下的 `enabled` 设为 `false`，先在存档副本中验证。重新启用时若标记仍不匹配，迁移仍会触发。

使用新目录部署，整套更新模组、配置、任务、脚本和商店数据。请勿从旧服复制整个 `mods/` 或 `config/`。核对以下文件，完整变动见[模组对照表](docs/服务端模组对照-1.4.1至1.4.1-fix.csv)。

- 化龙核心现为 `[化龙核心] beloong-1.2.0.jar`。移除旧的无前缀核心、旧版机械龙及其专用兼容补丁。
- 商店仍显示 1.2.5，需替换为随包的 `[商店] ViScriptShop-neoforge-1.21.1-1.2.5.jar`，配套 LDLib2 2.2.53 和新版 `ldlib2/assets/viscript_shop/shop/beloong.shop`。旧的 `1.2.5fix.jar` 不可并存。

## 选装创世神（WorldEdit）

日常生存通常用不上创世神，启用后使用木斧还可能误选区域。从 1.4.1-fix 起，创世神默认关闭。

需要复制或建造建筑时，停服并备份世界，将 `mods/自选模组/【服务器】[创世神] worldedit-mod-7.3.8.jar` 移到 `mods/` 后再开服。建造完成后可停服移回。旧服升级时检查 `mods/` 根目录，避免遗留旧版创世神。

## 选装龙之登录（LoongAuth）

停服后，将 `mods/自选模组/【服务器】[龙之登录] loongauth-1.1.0.jar` 移入 `mods/`。只需服务端安装，离线服默认启用，开启正版验证的服务器默认跳过。玩家首次进入用 `/reg <密码> <确认密码>` 注册，以后用 `/l <密码>` 登录。

**从 AuthShield 换装时，两个模组不能同时加载，旧密码不会自动导入。** 先停服并备份世界、权限配置和旧账号库，移除 AuthShield。限制外部连接后启动一次，在 `config/loongauth/config.toml` 的 `[registration]` 下设置 `mode = "INVITE"`，在控制台执行 `loongauth reload`。核对玩家身份后按原名发放邀请码，避免旧名被抢注。具体步骤见[自选模组说明](mods/自选模组/README.txt)。

## 选装自然刷怪优化（ServerCore）

1.4.1-fix 新增 [ServerCore 1.5.19](https://modrinth.com/mod/servercore/version/6N9hXiRa)，默认关闭，仅服务端需要。建议在多人分散活动、自然刷怪耗时较高时试用。停服备份后，将自选目录中带有 `[自然刷怪优化]` 的 JAR 移至 `mods/`，保留 `config/servercore/` 下的两份配置，重启后在控制台执行 `servercore status`。停用时停服并将 JAR 移回自选目录。

预设开启快速群系查询、区块刻列表缓存和减少同步区块加载，不动态调整视距和模拟距离，也不降低刷怪上限。群系边缘可能刷出邻区生物，原版地图只更新已加载区块。区块刻列表缓存与 Moonrise 不兼容。实测范围及多人对照流程见 [ServerCore 测试说明](docs/1.4.1fix-ServerCore与spark对照测试.md)。

## 使用方式

### Windows

在服务端根目录双击 `run.bat`，或在命令行中运行：

```bat
run.bat
```

### Linux

在服务端根目录运行以下命令。首次解压后如没有执行权限，请先运行 `chmod +x run.sh`。

```bash
./run.sh nogui
```

控制台出现 `Done` 后，使用同版本客户端连接。关闭服务端时在控制台输入 `stop` 并等待存档完成。

自选模组默认关闭。需要时请先阅读 [自选模组说明](mods/自选模组/README.txt)，停服后再将选中的 JAR 移到 `mods` 根目录。

## 目录结构

| 目录 | 作用 |
| --- | --- |
| config | 模组配置文件 |
| kubejs | 注册脚本、配方、掉落、结构、NPC 剧情和教学数据 |
| ldlib2 | 商店系统 |
| libraries | 运行库 |
| mods | 模组列表 |
| template | 龙宫固定地图模板 |
