// The legal and help pages: only the bar moves, from notch to pill as on the home page.
const top = document.getElementById('top');
const stuck = () => top.classList.toggle('stuck', scrollY > (top.classList.contains('stuck') ? 8 : 36));
addEventListener('scroll', stuck, { passive: true });
stuck();
