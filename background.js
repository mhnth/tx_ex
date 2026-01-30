// background.js

const STORAGE_KEY_PREFIX = 'last_id_';

/**
 * Hàm điều phối quy trình crawl
 */
async function runCrawlProcess(tabId, username) {
  try {
    console.log(`--- Bắt đầu quy trình cho user: ${username} ---`);

    // 1. Chuyển sang tab chính của user và lên đầu trang
    const mainUrl = `https://x.com/${username}`;
    await chrome.tabs.update(tabId, { url: mainUrl });
    // Đợi trang chính load
    await new Promise((r) => setTimeout(r, 2000));
    // Scroll lên đầu trang
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => window.scrollTo(0, 0),
    });

    // 2. Đảm bảo Content Script đã được tiêm vào tab
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js'],
    });

    // 3. Lấy mốc dừng cũ từ storage
    const storageKey = `${STORAGE_KEY_PREFIX}${username}`;
    const data = await chrome.storage.local.get(storageKey);
    const stopId = data[storageKey] || null;

    // 4. Crawl tại tab hiện tại (Posts/Chính)
    console.log('Đang crawl tab hiện tại...');
    const postLinks = await chrome.tabs.sendMessage(tabId, {
      action: 'crawl',
      selector: `a[href*="/${username}/status/"]`,
      stopId: stopId,
    });

    // 5. Chuyển sang tab Media
    const mediaUrl = `https://x.com/${username}/media`;
    console.log(`Đang chuyển hướng sang: ${mediaUrl}`);
    await chrome.tabs.update(tabId, { url: mediaUrl });

    // Đợi trang Media load (X.com load khá nặng nên để 5-7s cho chắc chắn)
    await new Promise((r) => setTimeout(r, 6000));

    // Scroll lên đầu trang Media
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => window.scrollTo(0, 0),
    });

    // Tiêm lại script vì chuyển URL có thể làm mất ngữ cảnh script cũ
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js'],
    });

    // 6. Crawl tab Media
    console.log('Đang crawl tab Media...');
    const mediaLinks = await chrome.tabs.sendMessage(tabId, {
      action: 'crawl',
      selector: `a[href*="/status/"]`, // Selector rộng hơn cho tab media
      stopId: stopId,
    });

    // 7. Tổng hợp dữ liệu
    // Gộp link, loại bỏ trùng và lọc bỏ các link không hợp lệ
    const allLinks = [...new Set([...postLinks, ...mediaLinks])].filter(
      (link) => link.includes('/status/'),
    );

    // Sắp xếp theo ID Tweet (Snowflake) giảm dần - Mới nhất lên đầu
    allLinks.sort((a, b) => {
      const idA = a.split('/').pop();
      const idB = b.split('/').pop();
      return idB.localeCompare(idA, undefined, { numeric: true });
    });

    // 8. Xử lý kết quả và gửi thông báo ra UI
    if (allLinks.length > 0) {
      const newestId = allLinks[0].split('/').pop();

      // Lưu mốc dừng mới (ID lớn nhất) vào Storage
      await chrome.storage.local.set({ [storageKey]: newestId });
      console.log(`Đã cập nhật mốc dừng mới cho ${username}: ${newestId}`);

      // Tạo file .txt để tải về
      const content = allLinks.join('\n');
      const dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(content)}`;

      const now = new Date();
      const timestamp = now
        .toISOString()
        .replace(/[^0-9]/g, '')
        .slice(0, 14);

      const filename = `${username}_${timestamp}.txt`;

      // const fileName = `X_${username}_${new Date().toISOString().slice(0, 10)}.txt`;

      chrome.downloads.download({
        url: dataUrl,
        filename: filename,
        saveAs: false,
      });

      // Gửi thông báo ra UI (popup) qua runtime để popup luôn nhận được
      chrome.runtime.sendMessage({
        action: 'notify',
        message: `Hoàn thành! Đã tìm thấy ${allLinks.length} link mới cho ${username}.`,
        type: 'success',
      });

      console.log(`Hoàn thành! Đã tìm thấy ${allLinks.length} link mới.`);
    } else {
      // Kiểm tra nếu có stopId (tức là đã chạm mốc dừng)
      if (stopId) {
        chrome.runtime.sendMessage({
          action: 'notify',
          message: `Đã chạm mốc dừng (ID: ${stopId}) khi crawl tab Media. Không có link mới.`,
          type: 'info',
        });
        console.log(
          `Đã chạm mốc dừng (ID: ${stopId}) khi crawl tab Media. Không có link mới.`,
        );
      } else {
        // Gửi thông báo ra UI (popup)
        chrome.runtime.sendMessage({
          action: 'notify',
          message: 'Không tìm thấy link mới nào so với mốc dừng trong Storage.',
          type: 'info',
        });
        console.log(
          'Không tìm thấy link mới nào so với mốc dừng trong Storage.',
        );
      }
    }
  } catch (error) {
    console.error('Lỗi trong quá trình Background thực thi:', error.message);
    // Thông báo lỗi ra console của background (chuột phải vào extension -> Inspect popup/background)
  }
}

/**
 * Lắng nghe tin nhắn từ popup.js
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'start') {
    runCrawlProcess(request.tabId, request.username);
    // Trả lời popup ngay lập tức để đóng kết nối channel
    sendResponse({ status: 'Processing started' });
  }
  return true;
});
