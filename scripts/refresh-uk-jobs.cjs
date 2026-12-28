const endpoint = new URL('https://uksponsoredjobs.online/api/jobs');
const roles = [
  'Data Analyst', 'Software Engineer', 'Business Analyst', 'DevOps Engineer',
  'Data Engineer', 'Cyber Security Analyst', 'Mechanical Engineer', 'ServiceNow',
  'SAP Consultant', 'Risk Analyst', 'Robotics Engineer', 'Graduate Software Engineer'
];

async function request(params) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    signal: AbortSignal.timeout(75000),
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

async function main() {
  try {
    const home = await request({ warm: '1' });
    console.log('Employer feed', home.checkedAt, home.snapshot, home.jobs.length);
  } catch (error) {
    console.error('Employer feed refresh failed:', error.message);
    process.exitCode = 1;
  }

  const pending = [...roles];
  let failedRoles = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (pending.length) {
      const query = pending.shift();
      const common = { query, location: 'United Kingdom' };
      const checks = await Promise.allSettled([
        request(common),
        request({ ...common, part: '0' })
      ]);
      const counts = checks.map(check => check.status === 'fulfilled' ? check.value.jobs.length : 'unavailable');
      console.log(query, 'PortalKit / discovery', counts.join(' / '));
      if (checks.every(check => check.status === 'rejected')) failedRoles++;
    }
  }));
  if (failedRoles) {
    console.error('Both PortalKit sources were unavailable for', failedRoles, 'roles');
    process.exitCode = 1;
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
