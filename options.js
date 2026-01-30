const PREFIX = 'last_id_';

async function loadTable() {
  const allData = await chrome.storage.local.get(null);
  const tbody = document.querySelector('#userTable tbody');
  tbody.innerHTML = '';

  Object.keys(allData).forEach((key) => {
    if (key.startsWith(PREFIX)) {
      const username = key.replace(PREFIX, '');
      const lastId = allData[key];

      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${username}</strong></td>
        <td>
          <input type="text" value="${lastId}" style="width: 120px;" data-key="${key}" class="edit-id" />
        </td>
        <td>
          <button class="save-btn" data-key="${key}">Lưu</button>
          <button class="delete-btn" data-key="${key}">Xóa</button>
        </td>
      `;
      tbody.appendChild(row);
    }
  });

  // Gán sự kiện xóa
  document.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const keyToDelete = e.target.getAttribute('data-key');
      await chrome.storage.local.remove(keyToDelete);
      loadTable(); // Tải lại bảng
    });
  });

  // Gán sự kiện lưu chỉnh sửa
  document.querySelectorAll('.save-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const key = e.target.getAttribute('data-key');
      const input = document.querySelector(`input.edit-id[data-key='${key}']`);
      const newId = input.value.trim();
      if (newId) {
        await chrome.storage.local.set({ [key]: newId });
        loadTable();
      }
    });
  });
}

document.getElementById('clearAll').addEventListener('click', async () => {
  if (confirm('Bạn có chắc chắn muốn xóa toàn bộ lịch sử crawl không?')) {
    await chrome.storage.local.clear();
    loadTable();
  }
});

// Chạy khi trang mở
loadTable();
