import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const key = process.env.OPENAI_API_KEY?.trim();

console.log('OPENAI_API_KEY:', key ? `<set, len=${key.length}>` : 'MISSING');
console.log('OPENAI_MODEL:', process.env.OPENAI_MODEL || 'gpt-4.1-mini');
console.log('OPENAI_EMBEDDING_MODEL:', process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small');

if (key) {
  console.log('\nChecking OpenAI Responses API...');
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      input: 'Say ok in one word.',
    }),
  });

  console.log('HTTP', response.status);
  if (response.ok) {
    const data = await response.json();
    console.log('OK. Response id:', data.id || '<none>');
  } else {
    console.log('Error:', (await response.text()).slice(0, 300));
  }
}
