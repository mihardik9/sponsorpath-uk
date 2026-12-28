const domains = new Set(require('../employer-domains.js').values());

module.exports = async function employerIcon(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }
  const domain = req.query?.domain;
  if (!domains.has(domain)) return res.status(404).end();
  const url = 'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(domain);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3200) });
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !/^image\/(png|webp|jpeg|gif|x-icon|vnd\.microsoft\.icon)\b/i.test(type)) {
      return res.status(404).end();
    }
    const image = Buffer.from(await response.arrayBuffer());
    if (image.length === 0 || image.length > 100000) return res.status(404).end();
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    return res.status(200).end(image);
  } catch {
    return res.status(503).end();
  }
};
