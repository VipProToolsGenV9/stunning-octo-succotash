function formatHwid(hwid) {
  if (!hwid || hwid === 'N/A') return 'N/A';
  
  const cleaned = hwid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  
  if (cleaned.length === 0) return hwid;
  
  const parts = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.slice(i, i + 4));
  }
  
  return parts.join('-');
}

document.addEventListener('DOMContentLoaded', async () => {
  // Menu navigation
  const menuItems = document.querySelectorAll('.menu-item');
  const sections = document.querySelectorAll('.content-section');

  menuItems.forEach(item => {
    item.addEventListener('click', () => {
      menuItems.forEach(i => i.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      item.classList.add('active');
      const section = document.getElementById(item.dataset.section);
      if (section) section.classList.add('active');
    });
  });

  // Fetch user data from backend
  try {
    const response = await fetch('/userdata');
    if (!response.ok) {
      window.location.href = 'login.html';
      return;
    }

    const userData = await response.json();
    document.getElementById('username').textContent = userData.username || 'N/A';
    document.getElementById('timeLeft').textContent = userData.timeLeft || 'N/A';
    document.getElementById('lastLogin').textContent = userData.lastLogin || 'N/A';
    document.getElementById('licenseKey').textContent = userData.licenseKey || 'N/A';
    
    const hwid = userData.hwid || 'N/A';
    const formattedHwid = formatHwid(hwid);
    document.getElementById('hwid').textContent = formattedHwid;
    
    if (userData.expiry && userData.expiry !== 'N/A') {
      const expiryTimestamp = parseInt(userData.expiry);
      const now = Math.floor(Date.now() / 1000);
      if (expiryTimestamp < now) {
        document.getElementById('expiredBanner').style.display = 'block';
      }
    }
  } catch (error) {
    console.error('Error fetching user data:', error);
    window.location.href = 'login.html';
  }

  // Logout button
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    try {
      const response = await fetch('/logout', { method: 'POST' });
      if (response.ok) {
        window.location.href = 'login.html';
      } else {
        alert('Logout failed');
      }
    } catch (error) {
      alert('Logout failed');
    }
  });

  // Redeem button
  document.getElementById('redeemBtn').addEventListener('click', async () => {
    const button = document.getElementById('redeemBtn');
    const input = document.getElementById('redeemCode');
    const licenseKey = input.value.trim();
    
    if (!licenseKey) {
      alert('Please enter a license key');
      return;
    }
    
    button.disabled = true;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Redeeming...';
    
    try {
      const response = await fetch('/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        alert(data.message || 'License key redeemed successfully!');
        input.value = '';
        
        const userResponse = await fetch('/userdata');
        if (userResponse.ok) {
          const userData = await userResponse.json();
          document.getElementById('timeLeft').textContent = userData.timeLeft || 'N/A';
          
          if (userData.expiry && userData.expiry !== 'N/A') {
            const expiryTimestamp = parseInt(userData.expiry);
            const now = Math.floor(Date.now() / 1000);
            if (expiryTimestamp >= now) {
              document.getElementById('expiredBanner').style.display = 'none';
            }
          }
        }
      } else {
        alert(data.error || 'Failed to redeem license key');
      }
    } catch (error) {
      console.error('Redeem error:', error);
      alert('An error occurred. Please try again.');
    } finally {
      button.disabled = false;
      button.innerHTML = 'Redeem <i class="fas fa-gift"></i>';
    }
  });

  // Reset HWID button
  document.getElementById('resetHwidBtn').addEventListener('click', async () => {
    const button = document.getElementById('resetHwidBtn');
    const statusText = document.getElementById('resetHwidStatus');
    
    button.disabled = true;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Resetting...';
    statusText.textContent = '';
    
    try {
      const response = await fetch('/reset-hwid', { method: 'POST' });
      const data = await response.json();
      
      if (response.ok) {
        statusText.style.color = '#10b981';
        statusText.textContent = data.message;
        button.innerHTML = '<i class="fas fa-check"></i> HWID Reset!';
        setTimeout(() => {
          button.disabled = false;
          button.innerHTML = '<i class="fas fa-sync-alt"></i> Reset HWID';
        }, 3000);
      } else {
        statusText.style.color = '#ef4444';
        statusText.textContent = data.message || data.error || 'Failed to reset HWID';
        button.disabled = false;
        button.innerHTML = '<i class="fas fa-sync-alt"></i> Reset HWID';
      }
    } catch (error) {
      console.error('Reset HWID error:', error);
      statusText.style.color = '#ef4444';
      statusText.textContent = 'An error occurred. Please try again.';
      button.disabled = false;
      button.innerHTML = '<i class="fas fa-sync-alt"></i> Reset HWID';
    }
  });
});