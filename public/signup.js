document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const key = document.getElementById('key').value.trim();
  const errorDiv = document.getElementById('error');
  errorDiv.textContent = '';

  try {
    const response = await fetch('/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, key })
    });

    const data = await response.json();

    if (response.ok && data.success) {
      alert('Signup successful! Your license key has been activated in KeyAuth. Please login.');
      window.location.href = 'login.html';
    } else {
      errorDiv.textContent = data.error || 'Signup failed';
    }
  } catch (error) {
    console.error('Signup error:', error);
    errorDiv.textContent = 'Server error. Please try again later.';
  }
});