# 場邊戰績的台灣名稱

以 [Go-Shoot 出廠組合](https://go-shoot.github.io/x/db/prod-beys.json) 對應產品編號、[整體戰刃](https://go-shoot.github.io/x/db/part-blade.json)與 [CX 分件](https://go-shoot.github.io/x/db/part-blade-divided.json)的識別碼。組合包內的每顆陀螺分開核對。CX 的分件標籤由完整品名對應到各自槽位，例「帝王威能」對應 Em 鎖定紋章與 Mg 主要戰刃。商品頁確認的是完整品名。分件欄位用語參照 [CX-19-01 圖鑑](https://beybladeai.com/parts/combos/CX-19-01/)，輔助戰刃、超越戰刃與軸心顯示代碼。

可用產品編號、完整品名或目錄舊稱搜尋戰刃。CX 會列出該欄位的對應分件。未收錄的零件沿用目錄名稱或識別碼。新增對照時，請同時核對零件類型、縮寫、系列與槽位，並更新 `src/lib/catalog/field-tw-data.json`。

## 一體型零件

[TAKARA TOMY 的 UX 擴張戰刃說明](https://beyblade.takaratomy.co.jp/beyblade-x/help/noratchet/) 指出此類戰刃不可加裝固鎖或一體型軸心。場邊辨識 [榮耀武神](https://beyblade.takaratomy.co.jp/beyblade-x/lineup/ux20.html)、[野牛豪勇](https://beybladehub.app/parts/combos/UX-00-bison-db) 及 [Op 與 Tr 軸心](https://beybladewiki.com/ja/toys/parts/x/ratchet-integrated-bit)。一體型配置使用專用識別碼，不新增商城零件，也不更改舊戰績。

## 比賽用語

[繁中規則第 12 版，第 1、5 頁（圖鑑站轉載）](https://beybladeai.com/rules/beyblade-x-rules-v12-2026.pdf#page=5) 使用鋼鐵戰刃、主要戰刃、固鎖輪盤和軸心。場邊保留「固鎖」簡稱，收尾鍵以迴轉、擊飛、爆裂、極限呈現，分值同 [TAKARA TOMY 亞洲規則](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation_en.pdf#page=2)。舊單局的「旋轉勝負」仍會計入迴轉。超越戰刃採第 1 頁拆件清單的稱法。

[麗嬰 APP 兌換頁](<https://shop.funbox.com.tw/pages/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-app%E5%85%8C%E6%8F%9B%E8%AA%AA%E6%98%8E>) 另有「天蠍長矛」同名限定版。零件對照保留原 UX-14 的來源。復刻與聯名零件的地區稱呼可能不同，搜尋保留下方名稱與目錄別名。

## 麗嬰 Funbox 商品與公告

| 商品 | 戰刃代碼 | 顯示名稱 | 來源 |
| --- | --- | --- | --- |
| BXG-43 | Wz.Ar.R | 魔導至尊 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/pages/%E9%A0%90%E8%B3%BC%E5%95%86%E5%93%81%E5%88%B0%E8%B2%A8%E5%BB%B6%E9%81%B2%E5%85%AC%E5%91%8A>) |
| CX-00 | Dk.Br.G | 龍神勇氣 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/products/bbpr07739>) |
| CX-11 | Em.Mg.H | 帝王威能 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/products/bb09877>) |
| CX-19 | Cc.Tr.T.Q | 鱷魚裂甲 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/products/bb08062>) |
| UX-00 | ArPg | 空力天馬 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/pages/beyblade%E9%A0%90%E8%B3%BC>) |
| UX-09 | SmSb | 武士星劍 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/products/bb93953>) |
| UX-10 | KnMl | 騎士圓甲 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/products/bb93954>) |
| UX-13 | GlRc | 魔像奇岩 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/products/bb93957>) |
| CX-00 | Bc.An.B | 雄鹿戰角 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/pages/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-app%E5%85%8C%E6%8F%9B%E8%AA%AA%E6%98%8E>) |
| CX-00 | Kr.Wr.S | 海怪扭擺 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/pages/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-app%E5%85%8C%E6%8F%9B%E8%AA%AA%E6%98%8E>) |
| CX-00 | Hr.Ft.R | 黃蜂要塞 | [shop.funbox.com.tw](<https://shop.funbox.com.tw/pages/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-app%E5%85%8C%E6%8F%9B%E8%AA%AA%E6%98%8E>) |

## 台版通路與圖鑑參考

此區尚待代理商一手來源確認。不同通路名稱有出入時，顯示採用的名稱以表格為準，舊稱可查詢。

| 商品 | 戰刃代碼 | 顯示名稱 | 來源 |
| --- | --- | --- | --- |
| BX-01 | DrSw | 蒼龍神劍 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-01>) |
| BX-02 | HlSc | 惡魔紅鐮 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-02>) |
| BX-03 | WzAr | 魔導幻箭 | [shopee.tw](<https://shopee.tw/%E5%85%A8%E6%96%B0%E7%8F%BE%E8%B2%A8-%E6%AD%A3%E7%89%88%E9%BA%97%E5%AC%B0%E5%9C%8B%E9%9A%9B-%E7%9B%92%E6%90%8D%E5%84%AA%E6%83%A0-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-BX-04-%E9%A8%8E%E5%A3%AB%E9%87%8D%E7%9B%BE-BX-03-%E9%AD%94%E5%B0%8E%E5%B9%BB%E7%AE%AD-B179-%E6%AD%BB%E4%BA%A1%E6%89%80%E7%BE%85%E9%96%80-i.12124810.29716581220>) |
| BX-04 | KnSh | 騎士重盾 | [shopee.tw](<https://shopee.tw/%E5%85%A8%E6%96%B0%E7%8F%BE%E8%B2%A8-%E6%AD%A3%E7%89%88%E9%BA%97%E5%AC%B0%E5%9C%8B%E9%9A%9B-%E7%9B%92%E6%90%8D%E5%84%AA%E6%83%A0-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-BX-04-%E9%A8%8E%E5%A3%AB%E9%87%8D%E7%9B%BE-BX-03-%E9%AD%94%E5%B0%8E%E5%B9%BB%E7%AE%AD-B179-%E6%AD%BB%E4%BA%A1%E6%89%80%E7%BE%85%E9%96%80-i.12124810.29716581220>) |
| BX-13 | KnLn | 騎士長槍 | [shopee.tw](<https://shopee.tw/%E5%8F%B0%E7%81%A3%E6%AD%A3%E7%89%88%E7%8F%BE%E8%B2%A8-%E5%85%8D%E9%81%8B-%E5%BF%AB%E9%80%9F%E5%87%BA%E8%B2%A8-BX-13-BEYBLADE-X-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-%E9%A8%8E%E5%A3%AB%E9%95%B7%E6%A7%8D-%E5%8F%B0%E7%89%88-%E5%8F%B0%E7%81%A3%E5%85%AC%E5%8F%B8%E8%B2%A8-%E6%AD%A3%E7%89%88%E6%8E%88%E6%AC%8A-i.405111678.46109205419>) |
| BX-14 | ShEd | 鮫鯊鋒鰭 | [shopee.tw](<https://shopee.tw/%E7%8F%BE%E8%B2%A8%E3%80%8ABX-14-01-%E7%B1%A4%E7%8E%8B-%E9%AE%AB%E9%AF%8A%E9%8B%92%E9%B0%AD%E3%80%8BBx14-6-60-LF%E8%BB%B8-%E6%8A%BD%E6%8A%BD%E5%8C%85%E7%A2%BA%E5%AE%9A%E7%89%88-%E9%BA%97%E5%AC%B0%E5%85%AC%E5%8F%B8%E8%B2%A8-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-X%E4%B8%96%E4%BB%A3-i.2910950.17496079614>) |
| BX-15 | LnCl | 雄獅獵爪 | [www.toysrus.com.tw](<https://www.toysrus.com.tw/zh-tw/beyblade%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-bx-15-%E9%9B%84%E7%8D%85%E7%8D%B5%E7%88%AA-10008185.html>) |
| BX-16 | VpTl | 王蛇鞭尾 | [www.toysrus.com.tw](<https://www.toysrus.com.tw/zh-tw/beyblade%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-bx-16-%E7%8E%8B%E8%9B%87%E9%9E%AD%E5%B0%BE-%E9%9A%A8%E6%A9%9F%E5%BC%B7%E5%8C%96%E7%B5%84-10008187.html>) |
| BX-19 | RhHr | 戰犀號角 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-19>) |
| BX-20 | DrDg | 蒼龍利刃 | [shopee.tw](<https://shopee.tw/%E6%97%A5%E6%9C%AC%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BABX-20-%E8%92%BC%E9%BE%8D%E5%88%A9%E5%88%83%E6%94%B9%E9%80%A0%E7%B5%84-BEYBLADE-X-%E7%8F%BE%E8%B2%A8%E6%96%B0%E5%93%81-%E9%BA%97%E5%AC%B0%E4%BB%A3%E7%90%86-%E9%99%84QR-%E6%9C%AA%E7%A8%85%E5%83%B9-i.25385017.26860447944?extraParams=%7B%22display_model_id%22%3A109256930194%2C%22model_selection_logic%22%3A3%7D>) |
| BX-21 | HlCh | 惡魔鎖鏈 | [www.huataitoys.com.tw](<https://www.huataitoys.com.tw/product/BX-21%E6%83%A1%E9%AD%94%E9%8E%96%E9%8F%88%E6%94%B9%E9%80%A0%E7%B5%84BB913085%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAX/82bf0e8e54c00b8f0be7afc096848ec3>) |
| BX-23 | PhWn | 鳳凰飛翼 | [www.ruten.com.tw](<https://www.ruten.com.tw/item/22626979692167/>) |
| BX-24 | WyGl | 飛龍旋翼 | [shopee.tw](<https://shopee.tw/%E7%8F%BE%E8%B2%A8%E3%80%8ABX-24-01-02-03-04-05-06%E3%80%8B%E6%8A%BD%E6%8A%BD%E5%8C%85%E7%A2%BA%E5%AE%9A%E6%AC%BE-%E9%A3%9B%E9%BE%8D%E6%97%8B%E7%BF%BC%E7%A2%BA%E8%AA%8D%E7%89%88-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-X%E4%B8%96%E4%BB%A3-%E6%AD%A3%E7%89%88%E9%BA%97%E5%AC%B0BX24-i.2910950.25855906994>) |
| BX-26 | UnSt | 獨角刺心 | [shopee.tw](<https://shopee.tw/-%E7%8F%BE%E8%B2%A8-%E5%8F%B0%E7%89%88-%E9%BA%97%E5%AC%B0%E5%85%AC%E5%8F%B8%E8%B2%A8-Beyblade-X-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-BX-26%E7%8D%A8%E8%A7%92%E5%88%BA%E5%BF%83-BB91446-i.22713361.56414674079>) |
| BX-27 | SpCw | 幻神護甲 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-27>) |
| BX-31 | TyBt | 暴龍霸擊 | [shopee.tw](<https://shopee.tw/%E7%8F%BE%E8%B2%A8%E3%80%8ABX-31-01-02-03-04-05-06%E3%80%8B%E6%8A%BD%E6%8A%BD%E5%8C%85%E7%A2%BA%E8%AA%8D%E7%89%88-%E7%A2%BA%E5%AE%9A%E6%AC%BEBX-31-%E6%9A%B4%E9%BE%8D%E9%9C%B8%E6%93%8A-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAX%E4%B8%96%E4%BB%A3-%E9%BA%97%E5%AC%B0-i.2910950.24229785531>) |
| BX-33 | WsTg | 皓戰猛虎 | [shopee.tw](<https://shopee.tw/%E6%AD%A3%E7%89%88%E5%85%AC%E5%8F%B8%E8%B2%A8-%E5%8F%B0%E7%89%88-%E6%9C%89QR-BEYBLADE-X-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAX-BX-33-%E7%9A%93%E6%88%B0%E7%8C%9B%E8%99%8E-BB91455-i.4207362.28904436048>) |
| BX-34 | CbDg | 蒼穹龍騎士 | [www.momoshop.com.tw](<https://www.momoshop.com.tw/product/15856050>) |
| BX-35 | BlSh | 玄冥戰甲 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/021883/index.php?action=product_detail&prod_no=P2188319093037>) |
| BX-36 | WhWv | 巨鯨怒濤 | [royalplayer.com.tw](<https://royalplayer.com.tw/shop/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA/%E3%80%90takaratomy%E3%80%91beyblade-x-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-x-bx-36-%E5%B7%A8%E9%AF%A8%E6%80%92%E6%BF%A4-%E9%9A%A8%E6%A9%9F%E5%BC%B7%E5%8C%96%E7%B5%84-%E9%A0%90%E8%B3%BC10%E6%9C%88/>) |
| BX-37 | BrSc | 悍熊猛爪 | [beyblade.phstudy.org](<https://beyblade.phstudy.org/p/zh-TW/Series/SR-PRD-939481-00.html>) |
| BX-38 | CrGr | 赫燃天鳳 | [www.leeinselect.com](<https://www.leeinselect.com/zh-hant/products/beyblade-x-bx38>) |
| BX-39 | ShDr | 飛龍庇護 | [www.huataitoys.com.tw](<https://www.huataitoys.com.tw/product/BX-39%E9%A3%9B%E9%BE%8D%E5%BA%87%E8%AD%B7%E9%9A%A8%E6%A9%9F%E5%BC%B7%E5%8C%96%E7%B5%84BB93951%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAX%E4%B8%96%E4%BB%A3BeybladeX/79176089fdc19001cc976dd11f7c70e1>) |
| BX-44 | TrPr | 三角強襲 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/%E4%BB%BB%E9%81%B8-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-BX-44-%E4%B8%89%E8%A7%92%E5%BC%B7%E8%A5%B2-BEYBLADE-X-11673222.html>) |
| BX-45 | SmCl | 武士魂斬 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/110267/index.php?action=product_detail&prod_no=P11026719233530>) |
| BX-46 | GtTc | 戰羊阻截 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-46>) |
| BX-46 | CbDr | 蒼穹龍神 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-46>) |
| BX-49 | DrSt | 蒼龍突擊 | [tw.bid.yahoo.com](<https://tw.bid.yahoo.com/item/101772681889>) |
| BX-50 | HvRn | 天堂日輪 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/gdsale.asp?gdid=12281543>) |
| BX-52 | LsDg | 輝耀龍騎士 | [www.ruten.com.tw](<https://www.ruten.com.tw/item/22650358999626/>) |
| BX-54 | SgSp | 凱旋極神 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/076003/index.php?action=product_detail&prod_no=P7600319632298>) |
| CX-01 | Dr.Br.S | 蒼龍勇氣 | [shopee.tw](<https://shopee.tw/%E5%8F%B0%E7%89%88-%E9%BA%97%E5%AC%B0-%E7%8F%BE%E8%B2%A8%E3%80%8ACX-01-%E8%92%BC%E9%BE%8D%E5%8B%87%E6%B0%A3%E3%80%8B%E5%85%A8%E6%96%B0%E6%9C%AA%E9%96%8B%E5%B0%81-%E6%9C%89%E9%99%84%E7%99%BC%E5%B0%84%E5%99%A8S6-60-V%E8%BB%B8-cx-01%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAX-CX01-%E5%8F%B3%E8%BF%B4%E6%97%8B-i.2910950.26083145316>) |
| CX-03 | Pr.Dr.B | 英仙幽冥 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/gdsale.asp?gdid=12287086>) |
| CX-05 | Hl.Rp.T | 惡魔獵魂 | [shopee.tw](<https://shopee.tw/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BACX-05-1%E6%83%A1%E9%AD%94%E7%8D%B5%E9%AD%82-%E6%AD%BB%E7%A5%9E-%E8%BC%94%E5%8A%A9%E6%88%B0%E5%88%83-T-%E5%90%AB4-70%E8%BC%AA%E7%9B%A4K%E8%BB%B8-%E7%B1%A4%E7%8E%8B-LN-%E9%BA%97%E5%AC%B0%E5%85%AC%E5%8F%B8%E8%B2%A8-i.65321062.40622562328>) |
| CX-05 | Rh.Rp.C | 戰犀獵魂 | [beybladexwiki.com](<https://beybladexwiki.com/zh-tw/beys/rhinoreaper-c4-55d>) |
| CX-06 | Fx.Bs.J | 極狐九尾 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/113010/index.php?action=product_detail&prod_no=P11301019224438>) |
| CX-07 | Pg.Bl.A | 天馬爆擊 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/gdsale.asp?gdid=12326075>) |
| CX-08 | Cr.Fl.W | 魔犬烈焰 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/021883/index.php?action=product_detail&prod_no=P2188319196981>) |
| CX-08 | Wh.Fl.M | 巨鯨烈焰 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/113010/index.php?action=product_detail&prod_no=P11301019215655>) |
| CX-09 | Sl.Ec.D | 焰神滅世 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/110267/index.php?action=product_detail&prod_no=P11026719174418>) |
| CX-10 | Wl.Hn.F | 銀狼狩獵 | [24h.pchome.com.tw](<https://24h.pchome.com.tw/prod/DEASR1-B900JHFHU>) |
| CX-11 | ShGl | 鮫鯊撕裂 | [beybladexx.com](<https://beybladexx.com/beyblade/cx11-shark-gill-5-60fb/>) |
| CX-12 | Ph.Fr.Z | 鳳凰閃焰 | [www.huataitoys.com.tw](<https://www.huataitoys.com.tw/product/CX-12%E9%B3%B3%E5%87%B0%E9%96%83%E7%84%B0%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAXBeybladeBB09615/2aa4516c6a117db4c98c884917d96bd4>) |
| CX-13 | Bh.Bl.B.K | 龍王閃擊 | [tw.bid.yahoo.com](<https://tw.bid.yahoo.com/item/101768725717>) |
| CX-14 | Kn.Fr.G.V | 騎士堡壘 | [shopee.tw](<https://shopee.tw/%E7%8F%BE%E8%B2%A8%E9%BA%97%E5%AC%B0%E5%8F%B0%E7%89%88%E3%80%8ACX-14-%E9%A8%8E%E5%A3%AB%E5%A0%A1%E5%A3%98%E3%80%8B%E8%A3%A1%E9%9D%A2%E6%9C%89%E9%99%84%E7%99%BC%E5%B0%84%E5%99%A8-8-70UN-%E9%BA%97%E5%AC%B0%E6%AD%A3%E7%89%88-%E6%9C%89QR-BEYBLADE-X-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-i.2910950.53161408333>) |
| CX-15 | Rg.Rg.F.E | 邪神狂怒 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/021883/index.php?action=product_detail&prod_no=P2188319065994>) |
| CX-17 | Un.Dl.P.O | 獨角極變 | [shopee.tw](<https://shopee.tw/%E5%8F%B0%E7%89%88-%E7%8F%BE%E8%B2%A8-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-CX-17-%E7%8D%A8%E8%A7%92%E6%A5%B5%E8%AE%8A-%E6%8A%BD%E6%8A%BD%E5%8C%85-01-02-03-04-05-06-%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BAX-CX17-i.8463710.48412142132>) |
| CX-18 | Br.Wh.O.W | 腕龍鞭打 | [www.ruten.com.tw](<https://www.ruten.com.tw/item/22641851825341/>) |
| UX-01 | DrBs | 蒼龍爆刃 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/076003/index.php?action=product_detail&prod_no=P7600319560624>) |
| UX-02 | HlHm | 惡魔戰鎚 | [beybladehub.app](<https://beybladehub.app/parts/combos/UX-02>) |
| UX-03 | WzRd | 魔導神杖 | [www.books.com.tw](<https://www.books.com.tw/products/N014717062?loc=P_0033_003>) |
| UX-05 | ShSh | 忍者闇影 | [www.huataitoys.com.tw](<https://www.huataitoys.com.tw/product/UX-05%E5%BF%8D%E8%80%85%E9%97%87%E5%BD%B1%E9%9A%A8%E6%A9%9F%E5%BC%B7%E5%8C%96%E7%B5%84BB91454%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA/47862e5f740b04cbaca510fd9d4a74eb>) |
| UX-06 | LnCr | 雄獅巔峰 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-UX-06-%E9%9B%84%E7%8D%85%E5%B7%94%E5%B3%B0-BEYBLADE-X-BB91460-%E5%8F%B0%E7%81%A3%E7%89%88%E9%BA%97%E5%AC%B0%E4%BB%A3%E7%90%86-12154730.html>) |
| UX-07 | PhRd | 鳳凰尾翼 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/021883/index.php?action=product_detail&prod_no=P2188319236852>) |
| UX-08 | SlWl | 霜輝銀狼 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/021883/index.php?action=product_detail&prod_no=P2188319236914>) |
| UX-10 | PtSw | 翼龍神翼 | [search.books.com.tw](<https://search.books.com.tw/search/query/key/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA%2Bx?sloc=reprod_k_8>) |
| UX-11 | ImDr | 衝擊龍神 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/021883/index.php?action=product_detail&prod_no=P2188319394807>) |
| UX-12 | GhCr | 幽靈元魂 | [shopee.tw](<https://shopee.tw/%E7%8F%BE%E8%B2%A8%E3%80%8AUX-12-01%E5%B9%BD%E9%9D%88%E5%85%83%E9%AD%82-0-80GB%E3%80%8B%E7%B1%A4%E7%8E%8B-%E6%8A%BD%E6%8A%BD%E5%8C%85%E7%A2%BA%E5%AE%9A%E6%AC%BE-%E7%A2%BA%E8%AA%8D%E7%89%88-UX12-ux12%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-%E6%AD%A3%E7%89%88-%E9%BA%97%E5%AC%B0-i.2910950.27375314718>) |
| UX-14 | ScSp | 天蠍長矛 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/%E6%88%B0%E9%AC%A5%E9%99%80%E8%9E%BA-UX-14-%E5%A4%A9%E8%A0%8D%E9%95%B7%E7%9F%9B0-70Z-BEYBLADE-X-%E5%8F%B0%E7%81%A3%E7%89%88%E9%BA%97%E5%AC%B0%E4%BB%A3%E7%90%86-12154744.html>) |
| UX-15 | ShSc | 鮫鯊狂鱗 | [mall.iopenmall.tw](<https://mall.iopenmall.tw/076003/index.php?action=product_detail&prod_no=P7600319627171>) |
| UX-16 | ClMr | 時鐘幻象 | [tw.bid.yahoo.com](<https://tw.bid.yahoo.com/item/101777060092>) |
| UX-17 | MtDg | 隕星龍騎士 | [www.momoshop.com.tw](<https://www.momoshop.com.tw/product/15867247>) |
| UX-18 | MmCr | 古屍詛咒 | [e-shop.honhui.com.tw](<https://e-shop.honhui.com.tw/zh-hant/products/ux-18>) |
| UX-19 | BlGr | 子彈獅鷲 | [tw.buy.yahoo.com](<https://tw.buy.yahoo.com/gdsale/gdsale.asp?act=ACT241002010&gdid=12169083&hpp=ACT241002010&sw=d05816e4263b4c22>) |
| UX-20 | GlVl | 榮耀武神 | [24h.pchome.com.tw](<https://24h.pchome.com.tw/prod/DEASR1-B900K8AYJ>) |
| UX-21 | HlNt | 惡魔幽冥 | [www.momoshop.com.tw](<https://www.momoshop.com.tw/TP/TP0010136/goodsDetail/TP00101360000207>) |
| CX-00 | Vl.Vl.S | 戰神伏特 | [beybladexwiki.com](<https://beybladexwiki.com/zh-tw/beys/valkyrievolt-s4-70v>) |
| UX-00 | BsVl | 野牛豪勇 | [beybladehub.app](<https://beybladehub.app/parts/combos/UX-00-bison-db>) |
| UX-00 | WyHv | 飛龍凌空 | [beybladexwiki.com](<https://beybladexwiki.com/zh-tw/blades/hover-wyvern>) |
| BX-00 | PhFt | 鳳凰翔羽 | [beyblade.phstudy.org](<https://beyblade.phstudy.org/p/zh-TW/SR-FRB-CR2312-00.html>) |
| BX-00 | MmTs | 猛獁獠牙 | [beybladehub.app](<https://beybladehub.app/parts/combos/BX-00-bxg32>) |
| BX-00 | CrCr | 巨鱷碾碎 | [beybladexx.com](<https://beybladexx.com/beyblade/bx00-croco-crunch-2-60q/>) |
| BXG-07 | LLd_r | 雷霆天龍（連打型） | [www.sen-sen.com.tw](<https://www.sen-sen.com.tw/blogs/news/166395>) |
| BXG-07 | LLd_u | 雷霆天龍（強擊型） | [www.sen-sen.com.tw](<https://www.sen-sen.com.tw/blogs/news/166395>) |
| BXG-01 | DZS | 烈焰飛鳳S | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-04 | DRS | 銀牙烈虎S | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-11 | DCS | 堅甲戰龜S | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-13 | X2 | 神力聖劍 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-20 | RLn | 巨岩雄獅 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-21 | S2 | 暴風巨神 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-22 | DGS | 暴風龍騎士 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BX-00 | SPg | 暴風天馬 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-00 | V2 | 勝利戰神 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-03 | Capt | 美國隊長 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-03 | Redh | 紅浩克 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-04 | Mile | 終極蜘蛛人 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-04 | Gree | 綠惡魔 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-05 | Obiw | 歐比王肯諾比 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-05 | Gene | 葛里維斯將軍 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-06 | Chew | 丘巴卡 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXA-06 | Stor | 風暴兵 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-29 | Iron | 鋼鐵人 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-29 | Than | 薩諾斯 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-30 | Spid | 蜘蛛人 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-30 | Veno | 猛毒 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-33 | Luke | 路克天行者 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-33 | Dart | 達斯維達 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-34 | Mand | 曼達洛人 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-34 | Moff | 星區長吉迪恩 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-36 | Opme | 柯博文 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-36 | Mega | 密卡登 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-37 | Opal | 金剛王 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
| BXG-37 | Star | 天王星 | [goshoot.com.tw](<https://goshoot.com.tw/beyblade-parts.html>) |
