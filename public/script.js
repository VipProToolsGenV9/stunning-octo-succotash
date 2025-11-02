const KeyAuthApp = new KeyAuth({
    name: "VipPro", // App name 
    ownerid: "HLJR4jnVuO", // Account ID
    version: "1.0", // Application version.
})

// Ensure KeyAuth library is loaded before this script runs
if (typeof KeyAuth === 'undefined') {
    console.error('KeyAuth library is not loaded. Please include the KeyAuth SDK script in your HTML.');
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const key = document.getElementById('key').value;

  try {
    const response = await fetch('/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ key })
    });

    const data = await response.json();

    if (response.ok) {
      // Display data
      document.getElementById('ip').textContent = data.ip;
      document.getElementById('hwid').textContent = data.hwid;
      document.getElementById('login').textContent = data.login;
      document.getElementById('pass').textContent = data.pass;
      document.getElementById('timeLeft').textContent = data.timeLeft;
      document.getElementById('download').href = data.download;
      document.getElementById('dashboard').style.display = 'block';
      document.getElementById('loginForm').style.display = 'fnone';
    } else {
      alert(data.error);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('An error occurred while processing your request.');
  }
});