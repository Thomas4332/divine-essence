/* Configuração da loja — edite aqui. Este arquivo é público: só dados de contato comercial. */
window.DIVINE_CONFIG = Object.freeze({
  nome: 'Divine Essence',
  instagramUsuario: 'divineessence.moda',
  // WhatsApp comercial: só dígitos, com DDI 55 e DDD (mesmo número do site anterior da loja).
  whatsapp: '5583993433652',
  get instagramUrl() { return 'https://www.instagram.com/' + this.instagramUsuario + '/'; },
  get directUrl() { return 'https://ig.me/m/' + this.instagramUsuario; },
  whatsappUrl: function (texto) {
    if (!/^55\d{10,11}$/.test(this.whatsapp)) return null;
    return 'https://wa.me/' + this.whatsapp + (texto ? '?text=' + encodeURIComponent(texto) : '');
  }
});
