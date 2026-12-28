// Employer marks packaged in the same-origin sprite. Values are zero-based cell indices.
// Confirm the artwork and employer identity before adding aliases or updating the sprite.
const employerLogoColumns = 8;
const employerLogoRows = 11;
const employerLogoCells = new Map([
  // https://assets.2k.com/1a6ngf98576c/6kwxRrfZJukhNb1IVQQ1ej/6cadad09ca1cb84e5c2e138851387cc7/favicon-96x96.png
  ["2k", 0],
  // https://cdn.prod.website-files.com/693fdd7d31634b26ec544201/697752aeedf9d1b0c1282652_Webclip.png
  ["abound", 1],
  // https://www.asosplc.com/media/_favicon/535d68d7-ba97-4b4a-8b12-e17cd747527c/apple-touch-icon.png?v=639306863123630000
  ["asos", 2],
  // https://www.assystem.com/favicon.ico
  ["assystem", 3],
  // https://www.aveva.com/content/dam/aveva/images/icons/fav-icon/favicon.ico
  ["aveva", 4],
  // https://www.bny.com/content/dam/bnymellon/web/favicons/favicon-152.png
  ["bny mellon", 5],
  // https://www.boeing.com/favicon.ico?v=1
  ["boeing", 6],
  // https://butternutbox.com/butternut-favicon/apple-touch-icon.png
  ["butternut box", 7],
  // https://global.canon/apple-touch-icon.png
  ["canon", 8],
  // https://www.capitalone.co.uk/favicon.ico
  ["capital one", 9],
  // https://cdn-ildglal.nitrocdn.com/lceZSCzhratUSZsRGCvGCuGSyiObbmUk/assets/images/optimized/rev-90c826e/www.capstoneco.com/wp-content/themes/capstone/assets/favicons/apple-touch-icon.png
  ["capstone investment advisors", 10],
  // https://www.catapult.com/wp-content/uploads/2023/06/cropped-catapult-icon-192x192.png
  ["catapult sports", 11],
  // https://www.charlottetilbury.com/_next/static/favicon/apple-touch-icon-201902.png
  ["charlotte tilbury", 12],
  // https://app.ashbyhq.com/api/images/org-theme-logo/d555e649-8084-4f6c-b396-4fd8d9812e9a/a22aabbc-7305-420c-98c1-fcaad2faf26e/2b95f894-5b5a-4b84-8738-478d8aa10e5e.png
  ["checkout.com", 13],
  // https://www.team-civic.com/brand/apple-touch-icon.png
  ["civic engineers", 14],
  // https://www.crownagentsbank.com/wp-content/uploads/2025/09/cropped-favicon-192x192.png
  ["crown agents bank", 15],
  // https://framerusercontent.com/images/FFbhOct0BNs7dEup4coNzVsoQ.png
  ["cube", 16],
  // https://cusp.ai/_nuxt/favicon.CoVjIrzm.ico
  ["cuspai", 17],
  // https://www.ef.com/assetscdn/WIBIwq6RdJvcD9bc8RMd/central-media/common/apple-touch-icon.png
  ["ef / hult", 18],
  // https://elevenlabs.io/apple-icon.png?6592732ab34b1d42
  ["elevenlabs", 19],
  // https://www.endava.com/hubfs/favicon.ico
  ["endava", 20],
  // https://cdn.prod.website-files.com/5e29034aff920704d2952c13/66f21654f09ba654a4f9dd3a_FAVICON_256.jpg
  ["eucalyptus", 21],
  // https://expcdn.co.uk/_astro/icon-144x144.Cy66KC3Q.png
  ["experian", 22],
  // https://faculty.ai/favicon/favicon-192x192.png
  ["faculty", 23],
  // https://images.squarespace-cdn.com/content/v1/5ff494b9931735466ce28d5b/0af296b4-363c-495a-b5b8-108753ab3c60/favicon.ico?format=100w
  ["fanatics betting & gaming", 24],
  // https://static.figma.com/app/icon/1/favicon.png
  ["figma", 25],
  // https://app.ashbyhq.com/api/images/org-theme-logo/6f6c58d3-f6b0-4c18-b954-f0400c1b27c0/f53d6d48-0f4c-44b7-bce6-a34e832cb904/52f25208-d79e-4c2c-92f9-0d786a33c92b.png
  ["freetrade", 26],
  // https://app.ashbyhq.com/api/images/org-theme-logo/3e3c14f1-161c-4b09-bb74-f708d10c37d4/eeb3c6db-4385-4d5d-9fa5-e444163caf62/c5b490e2-6898-4616-ac18-97919a5ee423.png
  ["funding circle", 27],
  // https://www.gresearch.com/wp-content/themes/g-research/images/favicons/apple-touch-icon.png
  ["g-research", 28],
  // https://www.getground.co.uk/favicon-192.png
  ["getground", 29],
  // https://www.graphcore.ai/hubfs/favicon.ico
  ["graphcore", 30],
  // https://www.honeywell.com/etc.clientlibs/honeywell/clientlibs/clientlib-common/resources/icons/favicon_HON_48.png
  ["honeywell", 31],
  // https://hozah.com/wp-content/themes/hozah/img/favicon/apple-touch-icon.png
  ["hozah", 32],
  // https://static.ifastgb.com/favicon.ico
  ["ifast global bank", 33],
  // https://www.iggroup.com/~/media/8E0E72D8D6014B128CCD7AEC73D429C7.png
  ["ig group", 34],
  // https://www.intercom.com/intercom-marketing-site/favicons/favicon.ico
  ["intercom", 35],
  // https://invuse.com/wp-content/uploads/2024/10/cropped-favicon-192x192.png
  ["invuse ltd", 36],
  // https://iongroup.com/wp-content/uploads/2017/02/512x512px-Favicon-ION-Group-NZR-300x300.png
  ["ion", 37],
  // https://app.ashbyhq.com/api/images/org-theme-logo/af3a8bbe-386a-473b-9159-52eebbc63cc0/4597d722-258f-48ce-a80f-660cea631e64/e3739fca-4b2b-4485-89f1-d6d128663ca9.png
  ["isembard", 38],
  // https://cdn.prod.website-files.com/62b040bf442187a12361b14f/62dea6c03ec6106c2849cd6c_iwoca-webclip.png
  ["iwoca", 39],
  // https://www.kooth.com/favicon.ico
  ["kooth", 40],
  // https://cdn.prod.website-files.com/64fc9df6b4daf05c9edad27a/652d3e8b4d914232d6664d94_Kpler%20Webclip(1).png
  ["kpler", 41],
  // https://lawhive.co.uk/logos/icon-192.png
  ["lawhive", 42],
  // https://www.legalandgeneral.com/favicon.ico
  ["legal & general", 43],
  // https://lottie.org/favicon.ico
  ["lottie", 44],
  // https://app.ashbyhq.com/api/images/org-theme-logo/98a18f06-a1ab-4642-a668-8f3e5d96d370/20c51aa9-bdd3-4eec-8415-d0b42c66dcd2/b847252e-aec7-4832-a525-67c7623c41ca.png
  ["loveholidays", 45],
  // https://www.lseg.com/favicon.ico
  ["lseg", 46],
  // https://www.lucygroup.com/app/themes/lucygroup/assets/img/favicon/apple-touch-icon.png
  ["lucy group", 47],
  // https://lyst.co.uk/favicon.ico
  ["lyst", 48],
  // https://www.methods.co.uk/hubfs/Methods-Favicon.png
  ["methods business and digital technology", 49],
  // https://motorway.co.uk/favicon-2025/favicon-180x180.png
  ["motorway", 50],
  // https://www.mufg.jp/apple-touch-icon.png
  ["mufg", 51],
  // https://cdn.prod.website-files.com/69381061fef68be00431dd04/69c3d4b040bd33eec71349d4_256x256.png
  ["multiverse", 52],
  // https://cdn.prod.website-files.com/64a2be73942e1d57fed077f3/65425927f27b4efe16573710_webclip-256x256.png
  ["ncr atleos", 53],
  // https://www.necsws.com/wp-content/uploads/2026/09/cropped-favicon-96x96-2-300x300.png
  ["nec", 54],
  // https://static.octopuscdn.com/favicons/apple-touch-icon.png
  ["octopus energy group", 55],
  // https://openai.com/apple-icon.png?apple-icon.3o0tf8iy4mx7y.png
  ["openai", 56],
  // https://s42615.pcdn.co/wp-content/uploads/cropped-favicon-1-192x192.png
  ["our future health", 57],
  // https://www.pearson.com/content/dam/global/shared/brand/evolution/favicons/apple-touch-icon.png
  ["pearson", 58],
  // https://perplexity.ai/favicon.ico
  ["perplexity", 59],
  // https://www.pfizer.co.uk/favicon_20672264.ico
  ["pfizer", 60],
  // https://www.pg.co.uk/assets/favicons/apple-touch-icon.png
  ["procter & gamble", 61],
  // https://www.q5partners.com/wp-content/uploads/2021/07/Artboard-1.png
  ["q5 partners", 62],
  // https://www.quantexa.com/images/quantexa.png
  ["quantexa", 63],
  // https://www.quickrelease.co.uk/apple-touch-icon.png
  ["quick release", 64],
  // https://www.quince.com/apple-touch-icon.png
  ["quince", 65],
  // https://ramp.com/apple-touch-icon.png
  ["ramp", 66],
  // https://cdn.prod.website-files.com/67e45d6018d0db18ac4f81d5/67e9a6276f86c2474a2d7d13_Relay-webclip.png
  ["relay technologies", 67],
  // https://www.saab.com/favicon.ico
  ["saab", 68],
  // https://app.ashbyhq.com/api/images/org-theme-logo/c7affbdb-3281-4464-90f9-7edfb6170e07/43a1cba7-c354-49a8-ba61-0c5efd4c0735/0fdcde6d-c341-4531-844a-b001b25a6921.png
  ["smarkets", 69],
  // https://static.wixstatic.com/media/df6e67_81ee9e770fb242bfbb9c0ed83bead191%7Emv2.png/v1/fill/w_192%2Ch_192%2Clg_1%2Cusm_0.66_1.00_0.01/df6e67_81ee9e770fb242bfbb9c0ed83bead191%7Emv2.png
  ["solirius", 70],
  // https://www.spartaglobal.com/wp-content/themes/sparta/assets/img/favicon/apple-touch-icon.png
  ["sparta global", 71],
  // https://cdn-ileimjk.nitrocdn.com/sKgCfsiSczlMciqAtVqCggydSDKvnOYp/assets/images/optimized/rev-bd03017/sportradar.com/wp-content/uploads/2021/05/favicon-1.png
  ["sportradar", 72],
  // https://www.starlingbank.com/favicon.ico
  ["starling bank", 73],
  // https://cdn.prod.website-files.com/65e89895c5a4b8d764c0d710/6618fd69d436784c0bba5e9e_webclip.png
  ["synthesia", 74],
  // https://app.ashbyhq.com/api/images/org-theme-logo/acf6b543-8f0c-4b9b-ba9d-9f7b4c79a448/460f2638-576d-494c-a48e-098a44f232e7/5a3c6f59-bc96-4249-9230-39d244c9d40e.png
  ["taptap send", 75],
  // https://www.tide.co/apple-touch-icon.png
  ["tide", 76],
  // https://app.ashbyhq.com/api/images/org-theme-logo/5569bbdf-002b-42ce-bec7-270a179a0cd9/8cd03a90-dc2e-4258-8d5f-8d92deb42461/ce77e8e1-1358-4c3d-b6cd-c69ff7c2a2f5.png
  ["trainline", 77],
  // https://cdn.prod.website-files.com/6908d6ea03527a4942fc1cdd/69b2fd42112539d9ae8ba2b3_webclip.png
  ["umed", 78],
  // https://www.validusrm.com/wp-content/uploads/2026/05/cropped-validus-favicon-192x192.png
  ["validus risk management", 79],
  // https://wayve.ai/wp-content/uploads/2026/06/cropped-wayve-favicon-2026-1-192x192.png
  ["wayve", 80],
  // https://wintermute.com/favicon.ico
  ["wintermute", 81],
  // https://wisdomtree.com/favicon.ico
  ["wisdomtree", 82],
  // https://www.zynga.com/storage/2018/09/logo.png
  ["zynga", 83],
]);

// Brand aliases are for the artwork only. They do not identify a sponsor licence holder.
const employerLogoAliases = new Map([
  ['amazon uk','amazon'], ['amazon jobs','amazon'], ['amazon operations','amazon'], ['amazon uk services','amazon'],
  ['amazon development centre (london)','amazon'], ['amazon development centre london','amazon'],
  ['barclays bank','barclays'], ['barclays bank uk','barclays'], ['barclays uk','barclays'],
  ['barclaycard','barclays'], ['barclays payments','barclays'],
  ['capgemini uk','capgemini'], ['capgemini careers','capgemini'],
  ['london stock exchange group','lseg'], ['lseg careers','lseg'], ['lseg uk','lseg'],
  ['bny','bny mellon'], ['bank of new york mellon','bny mellon'],
  ['pricewaterhousecoopers','pwc'], ['ernst and young','ey'],
  ['microsoft uk','microsoft'], ['microsoft limited','microsoft'],
  ['vodafone uk','vodafone'], ['vodafone limited','vodafone'],
  ['nhs uk','nhs'], ['nhs england','nhs'], ['national health service','nhs'],
  ['leeds teaching hospitals','nhs'],
  ['british telecommunications','bt group'],
  ['jaguar land rover automotive','jaguar land rover']
]);

function employerLogoKey(name, known) {
  const key=String(name||'').normalize('NFKC').toLowerCase()
    .replace(/&/g,' and ').replace(/[.,]/g,' ').trim().replace(/\s+/g,' ');
  const employer=key.replace(/^nhs uk\s+[—–-]\s+/,'');
  // The NHS Jobs feed also carries jobs for employers outside the NHS.
  if(/\bnhs (?:foundation )?trust$/.test(employer)&&employer!=='online nhs trust')return 'nhs';
  const legal=key.replace(/\s+(?:limited|ltd|plc|llp)$/,'');
  return employerLogoAliases.get(key)||employerLogoAliases.get(legal)||
    (known(key)?key:known(legal)?legal:key);
}

// Locally packaged artwork from the employers’ career site or UK website.
const employerLogoImages = new Map([
  ['amazon','data:image/webp;base64,UklGRkoCAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSHkAAAABX6CYkSQ4OU0wBHs+V2AjIpTg4HvPcFNr25u86RkjIWOcVAkNRLB1kAEKOP9K/+TRHlamiP4LBAgaiJA0O9oX96We7gxYSJo+CC6SLobslD0Yzt8YND1R2itlfqccHhRnf095L7wv3iPvl/ee0z8E+Cf8Pz/8Cv9NAFZQOCCqAQAA0AoAnQEqMAAwAD5RJJBFo6Ihk5wEkDgFBLUAXyL2PwDUiOefif+x1Ob/w+0G/2zdAfrp/quAA/pv9u6wD0APM59Rn9ifUM/vpTHfGMJG9cpaRzIEfFdNRySkQqZ59AAA/lMfD4bO87NwLdfkK1f9E18oDjTms70YCCCSzP+rKF/qmTjoITVIvA41TbsinZD64qLfa92t+a0bjqGfjriEe050lHnIIkFJYtjRI4BobI2UwYBOhSYCAfHS07L007uZ50mft++Hf1foC3QW/VJ7hK16EtlwZR1R9/XyVLEhFXoglm2pEv6kl3HG5xobcs7hyMA6kz64FYPSMo8Blojt/D31tzkJRHUFl0wq6OrFl1CNgRYVeF2dDstptTPYg6/krZ2osJQfR5M0OkwKgbP3yhgDnIprxoTo/7m1Z/kLyN7Of9X1wVYpDpp2V3T/rCxzEnCTlEnEmY8ndLyYUoObYac9hZAxhLc7zW+QkcL78/04Z+miqta7RybjTseUJ9nHXfqtvaUB27fwE1P7c0H/Mk5VvbCfNJkt7W3bjlNgD1CqvccSjrk00QAA'],
  ['barclays','data:image/webp;base64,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'],
  ['capgemini','data:image/webp;base64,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'],
  ['nhs','data:image/webp;base64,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'],
  ['microsoft','data:image/webp;base64,UklGRl4AAABXRUJQVlA4TFEAAAAvLUALECdAkG0z36GN4E4HUhCAAKLu++oBAgGK8Mj/Mwb4oLBtG6Tw/8OwKQDYk+dufTtCLSRJ0CiswimcwvljvdlmEf2fgOxSXYvxPLqoazEA'],
  ['vodafone','data:image/webp;base64,UklGRswBAABXRUJQVlA4WAoAAAAQAAAADwAADwAAQUxQSG4AAAABf6AokqQ2ejnySj4oXBARAYbz4j/5MGkgg021bVW+Ax2YicBEBUIweazgbgQj2MDNHEZwt8D97vd1iOi/2rZtGHlyet6Ar6YuGaA87nuICMt933dji5vkeibPTL0y7cmMihot0UF6v/6j/8m/AFZQOCA4AQAAEAcAnQEqEAAQAACADiWwAnS6AfgBSgLEA32DgAP0z6wj9kf2O9k14gnjC5Df6Xyg5T3SgewB+gB7tkwxnJeGQTQA/vsm8m96PvRLR2jeX/9oR/3yM/zQbX36cp/1OH7fRfkaDH/Cy9ytfo6csfr+W9WFzGMHaWgs/njx2RZn9pXsT/7wPXG/baA7b/80sf0FP9BZNxzDtW95P1d2w8KoPXYvJdc4Mdpjk8VA/xUdjqjuflT8lm8v0Xn8E2Zpk9ypUPn9uUoF/Ng0mmvDBx5A+r213jOrM3mnFlP/053lv+KiZ8t6L5TA3cZ/GHj/n354V8dOo0/TVRfY7RuoL/9q4/x2+oD39U0N3HFAUB/ujn+GuXfVeBxFYea3/faX9APd84V7ra+7wjr/vf79o/u+cQxsEUViZ7wA'],
]);
