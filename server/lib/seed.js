// Conteúdo inicial gravado no Atlas por scripts/init-db.js. Depois disso, a
// fonte é sempre o banco: nada aqui é lido para montar o site.
const service = (name, icon, description) => ({ name, icon, description, image: '', status: 'published' });

export const SEED_SERVICES = [
  service('Desenvolvimento de Software', 'codigo', 'Sistemas sob medida, do desenho da solução à evolução contínua.'),
  service('Plataformas SaaS', 'camadas', 'Produtos por assinatura criados para resolver a rotina de um mercado específico.'),
  service('Automação Empresarial', 'ciclo', 'Menos tarefas repetitivas e mais tempo para decidir.'),
  service('Integrações e APIs', 'elos', 'Sistemas que trocam informação entre si, sem planilhas no meio do caminho.'),
  service('Transformação Digital', 'prisma', 'Processos revistos antes de serem digitalizados.'),
  service('Infraestrutura e Soluções Tecnológicas', 'estrutura', 'A base técnica que sustenta a operação do dia a dia.'),
  service('Consultoria e Projetos Digitais', 'bussola', 'Diagnóstico, planejamento e acompanhamento de projetos de tecnologia.'),
];

const product = (name, slug, segment, shortDescription) => ({
  name, slug, segment, shortDescription,
  fullDescription: shortDescription,
  logo: '', coverImage: '', features: [], websiteUrl: '', ctaText: 'Conhecer a solução',
  // Rascunho de propósito: a equipe revisa antes de publicar.
  status: 'draft', featured: false, seo: { title: '', description: '' },
});

export const SEED_PRODUCTS = [
  product('Hortifruti ERP', 'hortifruti-erp', 'Hortifrútis', 'ERP e frente de caixa para a gestão de hortifrútis.'),
  product('Sysfind', 'sysfind', 'Assistência técnica', 'Sistema de gestão para empresas de assistência técnica.'),
  product('Sistema de gestão para ópticas', 'gestao-para-opticas', 'Ópticas', 'Sistema de gestão para clínicas e negócios de óptica.'),
];
