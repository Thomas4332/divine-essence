/* Configuração da loja — edite aqui. Nada sensível deve ficar neste arquivo: ele é público. */
window.DIVINE_CONFIG = Object.freeze({
  nome: 'Divine Essence',
  instagramUsuario: 'divineessence.moda',
  // Pedidos e atendimento acontecem pelo Direct do Instagram.
  get instagramUrl() { return 'https://www.instagram.com/' + this.instagramUsuario + '/'; },
  get directUrl() { return 'https://ig.me/m/' + this.instagramUsuario; }
});
