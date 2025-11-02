document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('welcomeUser').textContent = username || 'User';

  try {
    const response = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key })
    });

    const data = await response.json();
    console.log('Dashboard user data:', data);

    if (response.ok) {
      document.getElementById('ip').textContent = data.ip;
      document.getElementById('hwid').textContent = data.hwid;
      document.getElementById('login').textContent = data.login;
      document.getElementById('pass').textContent = data.pass;
      document.getElementById('timeLeft').textContent = data.timeLeft;
      document.getElementById('download').href = data.download;
    } else {
      alert(data.error);
      sessionStorage.removeItem('userKey');
      sessionStorage.removeItem('username');
      window.location.href = 'login.html';
    }
  } catch (err) {
    alert('Server error. Please try again later.');
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  sessionStorage.removeItem('userKey');
  sessionStorage.removeItem('username');
  window.location.href = 'login.html';
});
