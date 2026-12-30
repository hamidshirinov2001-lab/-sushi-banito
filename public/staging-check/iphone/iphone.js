var t; try { t = localStorage.getItem('banito-theme'); } catch (e) { t = 'oxunmadı'; }
document.getElementById('o').textContent = [
  'Safari mühərriki: ' + (CSS.supports('hanging-punctuation', 'first') ? 'bəli' : 'xeyr'),
  'Telefonun tünd rejimi: ' + (matchMedia('(prefers-color-scheme: dark)').matches ? 'aktiv' : 'söndürülü'),
  'Saytda seçilmiş görünüş: ' + (t || 'seçilməyib (açıq)'),
  'Ekran: ' + innerWidth + '×' + innerHeight + ' @' + devicePixelRatio,
  navigator.userAgent].join('\n');
