async function test() {
  const apiKey = 'AIzaSyBYqiEiJlVzR6RuvWo-fdIL-iVLT0iTCjs';
  
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gemini-2.5-flash',
      messages: [{role: 'user', content: 'hello'}]
    })
  });
  console.log('Status:', res.status);
  console.log('Response:', await res.text());
}
test();
