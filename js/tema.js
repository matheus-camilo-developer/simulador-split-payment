// Aplica o tema salvo antes de desenhar a página, para ela não piscar.
// Fica em arquivo próprio porque a política de segurança bloqueia scripts embutidos.
try {
  if (localStorage.getItem('tema') === 'escuro') document.documentElement.dataset.tema = 'escuro';
} catch {
  // Sem armazenamento, vale o modo claro.
}
