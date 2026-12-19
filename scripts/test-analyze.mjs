const ENDPOINT = 'http://localhost:8888/api/analyze';

const sampleProfile = {
  skills: ['Python', 'SQL', 'HTML', 'CSS', 'JavaScript', 'Git'],
  education: "Bachelor's Degree",
  experience: 'Less than 1 year',
  interests: ['AI & Machine Learning', 'Web Development'],
  targetRole: 'AI / ML Engineer',
  location: 'Pakistan',
};

async function main() {
  console.log(`POST ${ENDPOINT}`);
  console.log('Sample profile:', JSON.stringify(sampleProfile, null, 2));

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(sampleProfile),
    });

    const text = await response.text();
    console.log(`\nStatus: ${response.status} ${response.statusText}`);

    try {
      const json = JSON.parse(text);
      console.log('Response JSON:\n', JSON.stringify(json, null, 2));
    } catch {
      console.log('Response Body:\n', text);
    }

    if (!response.ok) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Request failed:', err.message);
    process.exitCode = 1;
  }
}

main();
