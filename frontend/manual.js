/**
 * 網站操作手冊頁：不用登入也能看；目錄與搜尋在這裡產生。
 */
function filterManual() {
  const q = (document.getElementById('mn-q').value || '').trim().toLowerCase();
  document.querySelectorAll('.mn-sec').forEach((sec) => {
    sec.style.display = !q || sec.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('mn-toc').innerHTML = [...document.querySelectorAll('.mn-sec')]
    .map((s) => `<a href="#${s.id}">${s.querySelector('h3').textContent}</a>`)
    .join(' ');
  if (sessionStorage.getItem('token') && typeof renderHeaderUser === 'function') {
    renderHeaderUser();
    applyAdminOnlyVisibility();
  }
});
