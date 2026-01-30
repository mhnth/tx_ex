document.getElementById('btn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // Trích xuất username từ URL hiện tại
  const url = new URL(tab.url);
  const username = url.pathname.split('/')[1];

  if (!username || username === 'home' || username === 'explore') {
    alert('Hãy vào trang cá nhân của một user trước!');
    return;
  }

  chrome.runtime.sendMessage({
    action: 'start',
    tabId: tab.id,
    username: username,
  });
});

// Lắng nghe thông báo từ background gửi ra UI
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'notify') {
    alert(msg.message);
  }
});
