# ViScriptShop 1.2.5fix 大型商店开店、购买后刷新和保存时的主线程卡顿

作者您好，我们在化龙 1.4.1 多人服上遇到商店操作引起的卡顿。排查后，在仅加载商店和必要依赖的独立服务端也复现了主要开销。想请您优先看下面三处。

1. **买一件商品也要复制并重新发送整家商店。** 521 条商品的本机测试中，只改一个玩家的一项库存，构造玩家副本和编码刷新参数合计中位耗时约 419 ms，远超 20 TPS 下每刻 50 ms 的预算。
2. **一次性编码过程中，嵌套对象被反复编码用于变化检测。** ViScriptLib 注册访问器时显式启用了 `codecMark()`。只在隔离实验中跳过这部分标记，刷新耗时中位数下降约 72%。建议保留真正需要持续监听的对象的变化检测。
3. **查询商店会将其标为待保存。** 即便只浏览、不买东西，下次世界保存也可能重新编码全部商店。只读查询和实际修改最好分开。

## 如何复现

- 多人服环境为 Minecraft 1.21.1、NeoForge 21.1.268、Java 21.0.8、ViScriptShop 1.2.5fix、内嵌 ViScriptLib 1.2.1、LDLib2 2.2.52、spark 1.10.124。6～7 人正常游玩，化龙核心在开店前接入库存刷新。
- 启动日志确认加载了 8 个分类。对应发行包的 `beloong.shop` 有 521 个商品条目，277 个限量、244 个不限量，启用个人库存。未逐项核对线上当时的运行时存档。
- 可用原版物品建立类似规模的商店，开启 `isPersonalStock`，配置一个限量商品。预热后依次测试打开商店、购买单件、购物车结算。另测打开 JEI 配方页。将各入口分别计时，记录商店条目数和 RPC 参数长度。
- 世界保存后确认 `ShopSavedData.isDirty()` 为假，分别对比无操作、查询已有商店、查询不存在的商店和实际购买。每组独立开始，观察查询后标记和下一次保存，排除脚本、编辑、重载或补货写入。

## 多人服上的证据

[第二轮 spark](https://spark.lucko.me/ujj1EGUpq2) 使用 4 ms 主线程采样，30 分钟内仅保留超过 200 ms 的 tick。34 个入选周期合计 15,464 ms。下表是入选周期中各路径的**累计采样时间**，没有每次操作的计数。

| 入口 | 合计 | 其中复制 ShopInfo | 其中 RPC 参数编码 |
|---|---:|---:|---:|
| BuyMerchantPayload.buyMerchant | 1,680 ms | 944 ms | 688 ms |
| C2SPayload.openFtbShop | 748 ms | 400 ms | 340 ms |
| NPC 调用 serverOpenShop | 444 ms | 284 ms | 160 ms |
| ShopJeiC2SPayload.refresh | 312 ms | 未采到 | 312 ms |

四条交互路径合计 3,184 ms，占慢样本的 20.6%。其中复制和 RPC 编码合计 3,128 ms。购买路径的复制可再分为 NBT 编码 724 ms、解码 220 ms。单看购买路径，按每条栈最外层的 `ReadOnlyRef.obtainValueMark` 计有 1,084 ms，已包含在上述耗时里。

[第一轮](https://spark.lucko.me/5Tsb2sLROU)、[第二轮](https://spark.lucko.me/ujj1EGUpq2)、[第三轮](https://spark.lucko.me/PmoUJVEFqt) 的 14 次定期保存均采到 `ShopSavedData.save`，合计约 1,156 ms，其中约 902 ms 经过上述标记方法。采样无法区分每次保存前是查询还是实际写入触发了标记，也无法把整服保存卡顿全部归给商店。

## 本机隔离验证

使用相同版本的 NeoForge、商店及必要依赖，另加测试入口。Windows 11，i5-12450H，Java 21.0.11，最大堆 2 GiB，JVM 可用处理器数设为 4。保留原商店层级和商品配置，把模组物品或携带组件的物品栈替换为原版石头，共替换 541 个带 ID 和数量的条目中的 441 个。测试由服务端主线程使用模拟玩家执行，未加载化龙核心、FTB 或 JEI 本体。

### 单项个人库存从 10,000 改为 9,999

这组没有向商店或 LDLib2 注入诊断代码。将一项个人库存设为 9,999，保留定义中的 10,000，检查每次副本与原定义各自的库存。预热 12 次后测 30 次。

| 独立测量项目 | 中位耗时 | P95 | 当前线程累计分配量中位数 |
|---|---:|---:|---:|
| 玩家副本及库存覆盖 | 231.5 ms | 289.8 ms | 184.7 MiB |
| RELOAD_SHOP_UI 参数编码 | 189.3 ms | 259.3 ms | 152.4 MiB |
| **以上两步合计** | **419.2 ms** | **542.1 ms** | **337.1 MiB** |
| 另测 ShopSavedData.save 构造 NBT | 185.1 ms | 300.5 ms | 156.1 MiB |
| 另测 JEI 展示条目生成及 17 批参数编码 | 102.8 ms | 134.2 ms | 95.4 MiB |

合计按每轮实际总时长统计。分配量是 `ThreadMXBean` 测到的累计分配，包含短命对象，不代表常驻内存。测试未包含结算、网络传输、客户端渲染或磁盘写入。同机有其他负载，绝对耗时仅供定位，不能据此估算线上单次延迟。

可用下面两步单独复测购买后的主要开销。使用已加载的 `shopInfo`，在服务端主线程分段计时即可。

```java
ShopInfo visible = ViScriptShopServerUtil.getPlayerVisibleShopInfo(player, shopLocation, shopInfo);
byte[] args = RPCPacketDistributor.getPacketHandler(S2CPayload.RELOAD_SHOP_UI)
        .args2Bytes(visible);
```

这份测试目录的完整参数长 **429,331 字节**。同一分类 ID、商品 ID 和库存值，用现有 `UPDATE_OUT_OF_STOCK` 的参数格式只需 **56 字节**。两者都是封包和压缩前的数据。缺货处理器会把购买数量清零，这里仅用其比较字段大小，成功购买需要独立定义更新语义。

### 为什么一次编码会这么重

以下源码位置相对 ViScriptShop 的 `src/main/java/com/viscriptshop`，参考提交 `09f3998`，关键调用已核对发行 JAR。

- `util/ViScriptShopServerUtil.java:79–87,253–260,293–296` 中，开店时先用 `CodecUtil.serializeNBT` 和 `deserializeNBT` 复制整个 `ShopInfo`，再遍历商品填入实际库存。`network/c2s/BuyMerchantPayload.java:225–268` 中，成功购买扣库存后，刷新物品计数并再次执行同一复制流程，随后通过 `RELOAD_SHOP_UI` 发送全部数据。`network/s2c/S2CPayload.java:95–115` 收到后替换整个商店并刷新列表。
- `gui/data/ShopInfo.java:56–59` 使用 `PersistedParser`。`event/ShopRegisterAccessorEvent.java` 注册分类、商品、商店和 JEI 批次。内嵌 ViScriptLib 的 `RegisterAccessorEvent.register(Class, Supplier)` 同时设置 `createCodec`、`createStreamCodec` 和 `codecMark()`。
- LDLib2 的 `PersistedParser` 读写字段时会创建引用。对非空只读值，`ManagedKey.createRef → ReadOnlyRef.<init> → obtainValueMark` 会建立用于以后对比的快照。集合经 `CollectionAccessor.obtainManagedMark` 继续处理子元素，`CustomDirectAccessor$CodecMark.encode` 又用 `JavaOps` 执行 `codec.encodeStart`。当分类和商品都采用这种方式时，制作上层快照会再次触发下层编码。

对 521 条目录单独计数，**一次**刷新 RPC 编码进入 `ReadOnlyRef.obtainValueMark` **15,270 次**。其中 `CodecMark.encode` 处理了 8 次分类、1,042 次商品和 12,520 次 `ViScriptItemStack`。复制中的 NBT 编码和单店保存各自也出现了相同计数。这里统计的是嵌套调用，不能将次数相加当成商品数。

### 隔离对照实验

另起一轮，在同一 JVM 里交替改变两组执行顺序。取目录前 20、100、521 条，预热后每种规模各做 30 对。按原实现分段执行 NBT 编码、解码、库存覆盖和实际 RPC 参数编码，并与直接调用商店方法的输出核对。对照组仅在测试线程的指定调用期间，将 `ReadOnlyRef.obtainValueMark` 的结果替换为占位值。

| 商品数 | 正常生成标记 | 诊断时跳过标记 | RPC 参数字节数 |
|---:|---:|---:|---:|
| 20 | 22.7 ms | 7.0 ms | 17,852 |
| 100 | 104.4 ms | 29.4 ms | 87,653 |
| 521 | 495.9 ms | 140.9 ms | 429,331 |

表中为刷新耗时中位数。521 条时当前线程累计分配中位数从 338.8 降至 87.3 MiB，单独测得库存覆盖仅约 0.065 ms。90 对测试中，复制和保存生成的 NBT 分别相等，RPC 参数逐字节一致。该实验仅解释重复编码的代价，没有验证长期变化监听、编辑器或全部数据类型。**不建议全局禁用变化检测。**

## 建议的优化顺序

1. **先减少全量复制和重复编码。** 可先保持协议不变，显式构造玩家副本，独立复制需要修改的可变字段，共享部分只读。若能与 LDLib2 协作，可为一次性编码提供无需保存旧值快照的路径，编辑器和持续同步仍走原有变化检测。避免直接改共享商店库存再还原。
2. **购买成功只同步变化。** 首次开店发送带版本号的目录。购买后按分类 ID 和商品 ID 批量返回实际库存、余额及必要的物品计数，购物车统一刷新一次。保留服务端校验，考虑购买事件、指令、促销、阶段和脚本导致的额外变化。版本不符或无法确认变化范围时回退到全量同步。
3. **将只读查询与写入分开。** `gui/data/ShopSavedData.java:32–34` 取值前无条件调用 `setDirty()`，未命中也会触发。实验每次先清除标记，再独立调用开店用的 `getOrInitSavedShopInfo`、JEI 用的 `getSavedShopInfo` 和普通 `getShopInfo`，已有商店均重新变脏。第 146 行起的 `save` 会编码整张商店表再写库存。建议引入只读接口，审查取回可变对象后直接改字段的脚本和调用方，实际修改时显式标记。购买后对非空路径的 `setShopInfo` 也可检查是否必要。后续可将目录和运行时库存拆开保存。
4. **JEI 的分包可再配合按需刷新。** `compat/jei/ShopJeiClient.java` 在运行时可用和打开配方页时可请求刷新。`util/ShopJeiCatalog.java:28–60` 每批 32 条，仍在一次循环中发完。本机按该逻辑构造 521 条展示，17 批参数共 360,081 字节，仅编码中位耗时就有 101.1 ms。可按玩家、目录版本和展示条件去重，必要时跨刻发送，保持同一版本的批次顺序并丢弃过期结果。

建议复测时记录各接口请求次数、中位耗时、P95、参数字节数和只读后的保存次数。再用两个账号验证个人库存隔离、共享库存一致性、阶段和促销变化、失败交易回滚及重启持久化。
