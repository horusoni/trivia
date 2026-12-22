// Fonte única dos campos editáveis. O servidor deriva daqui a validação e os
// valores iniciais gravados no Atlas; o painel deriva os formulários.
const text = (key, label, value, max = 120, extra = {}) => ({ key, label, type: 'text', max, value, required: true, ...extra });
const area = (key, label, value, max = 600, extra = {}) => ({ key, label, type: 'textarea', max, value, required: true, ...extra });
const opt = { required: false };

export const CONTENT_GROUPS = [
  {
    key: 'hero', label: 'Abertura',
    fields: [
      text('headline', 'Título principal', 'O futuro começa quando você enxerga além.', 120),
      area('subtitle', 'Subtítulo', 'Desenvolvemos e conectamos soluções digitais que transformam operações, impulsionam negócios e criam novas possibilidades.', 320),
      text('ctaPrimary', 'Botão principal', 'Conheça nossas soluções', 40),
      text('ctaSecondary', 'Botão secundário', 'Fale com a Trívia', 40),
    ],
  },
  {
    key: 'concept', label: 'Filosofia: três conceitos',
    fields: [
      text('headline', 'Título', 'Não enxergamos limites. Enxergamos possibilidades.', 120),
      text('seeTitle', 'Conceito 1: nome', 'Enxergar', 24),
      area('seeText', 'Conceito 1: texto', 'Identificar oportunidades e possibilidades onde outros veem obstáculos.', 260),
      text('connectTitle', 'Conceito 2: nome', 'Conectar', 24),
      area('connectText', 'Conceito 2: texto', 'Transformar ideias, pessoas e tecnologias em soluções integradas.', 260),
      text('evolveTitle', 'Conceito 3: nome', 'Evoluir', 24),
      area('evolveText', 'Conceito 3: texto', 'Criar, aprimorar e expandir possibilidades digitais de forma contínua.', 260),
    ],
  },
  {
    key: 'about', label: 'Sobre a empresa',
    fields: [
      area('lead', 'Descrição institucional', 'A TRÍVIA desenvolve e comercializa plataformas SaaS, sistemas empresariais e serviços de tecnologia para mercados diferentes.', 320),
      area('text', 'Texto complementar', 'Cada solução nasce com nome, identidade e estratégia próprios, pensada para a rotina de quem vai usá-la. Por trás de todas está a mesma empresa: um ecossistema digital que cresce a cada novo mercado.\n\nEstamos em Águas Lindas de Goiás e trabalhamos para negócios que querem operar melhor hoje e ter espaço para crescer amanhã.', 1600),
    ],
  },
  {
    key: 'ecosystem', label: 'Catálogo de soluções',
    fields: [
      text('headline', 'Título', 'Nosso ecossistema digital', 90),
      area('description', 'Descrição', 'Produtos independentes, criados para mercados específicos e sustentados pela mesma visão de tecnologia.', 320),
      text('cardCta', 'Rótulo do cartão', 'Ver solução', 40),
      text('emptyTitle', 'Catálogo vazio: título', 'Novas soluções estão tomando forma.', 90),
      area('emptyText', 'Catálogo vazio: texto', 'Nosso catálogo será apresentado aqui em breve. Enquanto isso, conte para nós o que a sua operação precisa.', 320),
    ],
  },
  {
    key: 'areas', label: 'Áreas de atuação',
    fields: [
      text('headline', 'Título', 'Tecnologia para o que o seu negócio precisa ser.', 90),
      area('description', 'Descrição', 'Nossa atuação vai além dos produtos que já criamos.', 320),
    ],
  },
  {
    key: 'philosophy', label: 'Seção imersiva',
    fields: [
      area('text', 'Texto de apoio', 'Três movimentos, uma única forma de construir tecnologia.', 260, { help: 'As três palavras gigantes usam os nomes dos conceitos.' }),
    ],
  },
  {
    key: 'contact', label: 'Seção de contato',
    fields: [
      text('headline', 'Título', 'Vamos construir novas possibilidades?', 90),
      area('text', 'Texto', 'Conte o que você precisa resolver. A conversa começa pelo WhatsApp.', 320),
      text('cta', 'Botão', 'Conversar no WhatsApp', 40),
      area('whatsappMessage', 'Mensagem inicial do WhatsApp', 'Olá! Conheci a TRÍVIA pelo site e gostaria de conversar sobre uma solução.', 300, opt),
    ],
  },
  {
    key: 'footer', label: 'Rodapé',
    fields: [
      text('tagline', 'Assinatura institucional', 'Enxergar além. Conectar possibilidades. Construir o futuro.', 120),
      text('copyright', 'Texto de direitos', 'TRÍVIA Soluções Digitais. Todos os direitos reservados.', 120, { help: 'O ano é incluído automaticamente.' }),
    ],
  },
];

const url = (key, label) => ({ key, label, type: 'url', max: 500, value: '', required: false });
const image = (key, label, help) => ({ key, label, type: 'image', max: 500, value: '', required: false, help });

export const SETTINGS_GROUPS = [
  {
    key: 'brand', label: 'Marca', page: 'identidade',
    fields: [
      image('logo', 'Logo principal', 'Usado no topo do site. Prefira formato horizontal, claro, com fundo transparente.'),
      image('logoAlt', 'Logo alternativo', 'Usado no rodapé.'),
      image('favicon', 'Favicon', 'Imagem quadrada, SVG ou PNG.'),
    ],
  },
  {
    key: 'social', label: 'Redes sociais', page: 'identidade',
    fields: [url('instagram', 'Instagram'), url('linkedin', 'LinkedIn'), url('facebook', 'Facebook'), url('youtube', 'YouTube'), url('x', 'X'), url('github', 'GitHub')],
  },
  {
    key: 'contact', label: 'Contato', page: 'contato',
    fields: [
      { key: 'whatsapp', label: 'WhatsApp', type: 'phone', max: 24, value: '5561992762625', required: true, help: 'Com código do país e DDD. Exemplo: +55 61 99276-2625.' },
      { key: 'email', label: 'E-mail', type: 'email', max: 160, value: '', required: false, help: 'Opcional. Se ficar vazio, não aparece no site.' },
      { key: 'location', label: 'Localização', type: 'text', max: 120, value: 'Águas Lindas de Goiás — GO', required: true },
    ],
  },
  {
    key: 'seo', label: 'SEO e compartilhamento', page: 'seo',
    fields: [
      { key: 'title', label: 'Título do site', type: 'text', max: 70, value: 'TRÍVIA | Soluções digitais, tecnologia e inovação', required: true },
      { key: 'description', label: 'Descrição para buscadores', type: 'textarea', max: 180, value: 'A TRÍVIA desenvolve e conecta plataformas SaaS, sistemas empresariais, integrações e automação para diferentes mercados.', required: true },
      { key: 'keywords', label: 'Palavras-chave', type: 'text', max: 300, value: 'soluções digitais, SaaS, software empresarial, automação, integrações', required: false, help: 'Separadas por vírgula.' },
      { key: 'siteUrl', label: 'Endereço oficial do site', type: 'url', max: 200, value: '', required: false, help: 'Exemplo: https://seudominio.com.br. Usado nos links canônicos e no sitemap.' },
      image('ogImage', 'Imagem de compartilhamento', 'Aparece ao compartilhar o link. Ideal: 1200 × 630, JPG ou PNG.'),
      { key: 'socialTitle', label: 'Título ao compartilhar', type: 'text', max: 90, value: '', required: false, help: 'Se ficar vazio, usa o título do site.' },
      { key: 'socialDescription', label: 'Descrição ao compartilhar', type: 'textarea', max: 200, value: '', required: false, help: 'Se ficar vazia, usa a descrição para buscadores.' },
    ],
  },
];

export const defaultsOf = (groups) =>
  Object.fromEntries(groups.map((g) => [g.key, Object.fromEntries(g.fields.map((f) => [f.key, f.value]))]));

export const slugify = (value) =>
  String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');

export const formatPhone = (digits) => {
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(digits || '');
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digits ? `+${digits}` : '';
};
