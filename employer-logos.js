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
