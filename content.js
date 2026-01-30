// Hàm so sánh ID Tweet (như code bạn cung cấp)
function compareTweetIds(idA, idB) {
  try {
    const bigIdA = BigInt(idA);
    const bigIdB = BigInt(idB);
    const tsA = bigIdA >> 22n;
    const tsB = bigIdB >> 22n;
    return tsA > tsB ? 1 : tsA < tsB ? -1 : 0;
  } catch (e) {
    return idA.localeCompare(idB, undefined, { numeric: true });
  }
}

async function scrollAndCollect(selector, stopId) {
  let links = new Set();
  let lastHeight = 0;
  let retries = 0;

  while (true) {
    const elements = document.querySelectorAll(
      'div[data-testid="cellInnerDiv"]',
    );
    let foundStop = false;

    for (const el of elements) {
      const a = el.querySelector(selector);
      if (!a || !a.href) continue;

      const match = a.href.match(/(\/[^\/]+\/status\/\d+)/);
      if (!match) continue;

      const currentId = match[1];
      const isPinned =
        el.innerText.includes('Pinned') || el.innerText.includes('Đã ghim');

      // Nếu có stopId và post này không phải là Pinned, thực hiện so sánh
      if (stopId && !isPinned) {
        if (compareTweetIds(currentId, stopId) <= 0) {
          foundStop = true;
          break;
        }
      }
      links.add(`https://twitter.com${match[1]}`);
    }

    if (foundStop) break;

    window.scrollBy(0, window.innerHeight * 2);
    await new Promise((r) => setTimeout(r, 2000));

    let newHeight = document.body.scrollHeight;
    if (newHeight === lastHeight) {
      if (++retries >= 3) break;
    } else {
      retries = 0;
      lastHeight = newHeight;
    }
  }
  return Array.from(links);
}

// Lắng nghe lệnh từ Background
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'crawl') {
    scrollAndCollect(msg.selector, msg.stopId).then(sendResponse);
    return true;
  }
});
