const KeyAuthApp = new KeyAuth({
    name: "_ury1's Application", // App name 
    ownerid: "JkCrqEe1o6", // Owner ID (make sure this is correct)
    version: "1.0", // Application version. 
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;

  try {
    const response = await fetch('/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, key: password })
    });

    const data = await response.json();
    console.log('Login response:', data);

    if (response.ok) {
      // Save key and username in sessionStorage for dashboard
      sessionStorage.setItem('userKey', password);
      sessionStorage.setItem('username', username);
      console.log('Session storage set:', sessionStorage.getItem('userKey'), sessionStorage.getItem('username'));
      window.location.href = 'dashboard.html';
    } else {
      document.getElementById('error').textContent = data.error;
    }
  } catch (error) {
    console.error('Error:', error);
    document.getElementById('error').textContent = 'An error occurred. Please try again.';
  }
});
