// Retrieval evaluation cases for the MotionSites search.
//
// Each case is independent of the search implementation: `relevant` is a
// predicate over the raw generated catalogue record, so the same cases keep
// working when ranking changes. Cases with `filters` exercise the structured
// filters; their `relevant` predicate must describe the same slice.
//
// Keep queries phrased the way a user would type them, not the way the data is
// stored: synonym cases deliberately use words that do not appear in the
// catalogue so that query expansion is measured, not exact matching.

const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'hls', 'm3u8']);

export function mediaKind(card) {
  const rel = String(card.local_rel || card.poster_rel || '').split('?')[0].toLowerCase();
  const ext = rel.split('.').pop();
  if (VIDEO_EXTENSIONS.has(ext)) return 'video';
  if (['webp', 'png', 'jpg', 'jpeg', 'gif'].includes(ext)) return 'image';
  return 'other';
}

const text = (card) =>
  [card.title, card.description, card.category, card.type, ...(card.tags || [])]
    .join(' ')
    .toLowerCase();

const any = (card, ...patterns) => patterns.some((pattern) => pattern.test(text(card)));

const DARK = /深色|暗色|暗黑|黑色|黑暗中|dark|black|midnight|night/;
const LIGHT = /浅色|白色|亮色|明亮|light|white/;
const MINIMAL = /极简|简约|简洁|minimal/;
const TECH = /科技|未来|科幻|赛博|tech|digital|futuristic|cyber/;
const GLASS = /玻璃|毛玻璃|glass/;
const NEON = /霓虹|neon|cyber/;
const SPACE = /太空|宇宙|星球|星际|space|cosmic|galaxy|orbit/;
const COFFEE = /咖啡|coffee|cafe/;
const FITNESS = /健身|运动|fitness|workout|gym/;
const FINANCE = /金融|银行|fintech|bank|finance/;
const DASHBOARD = /仪表盘|后台|面板|dashboard|admin/;
const COMMERCE = /电商|购物|商城|e-?commerce|shop/;
const AUTH = /登录|注册|login|sign ?in|auth|authentication/;
const FOOTER = /页脚|footer/;
const NAV = /导航|菜单|nav|menu/;
const BLOG = /博客|文章|blog|editorial|article/;
const HEALTH = /医疗|健康|health|clinic|medical/;
const EDUCATION = /教育|学习|课程|education|learning|course/;
const TRAVEL = /旅行|旅游|出行|\btravel\b|\bbooking\b|\btour\b/;
const ESTATE = /房产|地产|real estate|property|housing/;
const AUTO = /汽车|automotive|vehicle|\bcar\b/;
const GAME = /游戏|电竞|\bgame\b|\bgaming\b/;
const GRADIENT = /渐变|gradient/;
const ANIMATION = /动画|动效|动态|animation|animated|motion/;
const TESTIMONIAL = /评价|口碑|testimonial|review/;
const FAQ = /常见问题|faq|help center/;
const RETRO = /复古|怀旧|retro|vintage/;
const ILLUSTRATION = /插画|illustration|illustrated/;
const BRUTALIST = /粗野|brutalist/;
const PRICING = /定价|价格|套餐|pricing|price/;

export const suites = {
  zh: 'Chinese intent and synonym queries',
  en: 'English intent and synonym queries',
  filter: 'Structured filters',
};

export const cases = [
  // ---- Chinese natural-language intent (synonyms are the point) ----
  { id: 'zh-dark-tech-hero', query: '深色科技感首屏', relevant: (c) => DARK.test(text(c)) && TECH.test(text(c)) && /hero|首屏/.test(text(c)) },
  { id: 'zh-dark-landing', query: '暗黑系落地页', relevant: (c) => DARK.test(text(c)) && (c.category === 'Landing Page' || /landing/.test(text(c))) },
  { id: 'zh-minimal-portfolio', query: '极简作品集', relevant: (c) => MINIMAL.test(text(c)) && /portfolio|作品/.test(text(c)) },
  { id: 'zh-glass-component', query: '玻璃拟态组件', relevant: (c) => GLASS.test(text(c)) && /component|组件/.test(text(c)) },
  { id: 'zh-neon-cyberpunk', query: '赛博朋克霓虹', relevant: (c) => NEON.test(text(c)) && (DARK.test(text(c)) || /朋克|cyberpunk/.test(text(c))) },
  { id: 'zh-space-landing', query: '太空科幻落地页', relevant: (c) => SPACE.test(text(c)) && /landing|落地/.test(text(c)) },
  { id: 'zh-coffee-app', query: '咖啡品牌移动端', relevant: (c) => COFFEE.test(text(c)) && /mobile|app|移动|手机/.test(text(c)) },
  { id: 'zh-fitness-app', query: '健身应用界面', relevant: (c) => FITNESS.test(text(c)) && /app|mobile|应用|界面/.test(text(c)) },
  { id: 'zh-fintech-dashboard', query: '金融科技仪表盘', relevant: (c) => FINANCE.test(text(c)) && DASHBOARD.test(text(c)) },
  { id: 'zh-ecommerce-site', query: '电商购物网站', relevant: (c) => COMMERCE.test(text(c)) },
  { id: 'zh-pricing-plans', query: '定价方案页面', relevant: (c) => PRICING.test(text(c)) },
  { id: 'zh-auth-form', query: '登录注册表单', relevant: (c) => AUTH.test(text(c)) && /form|表单/.test(text(c)) },
  { id: 'zh-footer-design', query: '页脚设计', relevant: (c) => FOOTER.test(text(c)) },
  { id: 'zh-portfolio-3d', query: '3D 作品集', relevant: (c) => /3d|三维/.test(text(c)) && /portfolio|作品/.test(text(c)) },
  { id: 'zh-education-landing', query: '教育课程落地页', relevant: (c) => EDUCATION.test(text(c)) && /landing|落地/.test(text(c)) },
  { id: 'zh-travel-booking', query: '旅行预订页面', relevant: (c) => TRAVEL.test(text(c)) },
  { id: 'zh-healthcare', query: '医疗健康官网', relevant: (c) => HEALTH.test(text(c)) },
  { id: 'zh-real-estate', query: '房地产官网', relevant: (c) => ESTATE.test(text(c)) },
  { id: 'zh-automotive', query: '汽车品牌官网', relevant: (c) => AUTO.test(text(c)) },
  { id: 'zh-music-player', query: '音乐播放器', relevant: (c) => /音乐|music|player/.test(text(c)) && /播放|player|music/.test(text(c)) },
  { id: 'zh-gradient-background', query: '渐变背景', relevant: (c) => GRADIENT.test(text(c)) },
  { id: 'zh-motion-section', query: '动效区块', relevant: (c) => ANIMATION.test(text(c)) && /section|区块|component|组件/.test(text(c)) },
  { id: 'zh-testimonials', query: '用户评价', relevant: (c) => TESTIMONIAL.test(text(c)) },
  { id: 'zh-faq', query: '常见问题', relevant: (c) => FAQ.test(text(c)) },
  { id: 'zh-waitlist', query: '等待列表页面', relevant: (c) => /waitlist|coming soon|等待/.test(text(c)) },
  { id: 'zh-404', query: '404 页面', relevant: (c) => /404/.test(text(c)) },
  { id: 'zh-brutalist', query: '粗野主义排版', relevant: (c) => BRUTALIST.test(text(c)) },
  { id: 'zh-retro', query: '复古怀旧风', relevant: (c) => RETRO.test(text(c)) },
  { id: 'zh-illustration', query: '手绘插画页面', relevant: (c) => ILLUSTRATION.test(text(c)) },
  { id: 'zh-dark-dashboard', query: '深色仪表盘', relevant: (c) => DARK.test(text(c)) && DASHBOARD.test(text(c)) },
  { id: 'zh-mobile-onboarding', query: '移动端引导页', relevant: (c) => /mobile|app|移动/.test(text(c)) && /onboarding|引导/.test(text(c)) },
  { id: 'zh-blog-editorial', query: '博客编辑排版', relevant: (c) => BLOG.test(text(c)) },
  { id: 'zh-nav-menu', query: '导航菜单交互', relevant: (c) => NAV.test(text(c)) },
  { id: 'zh-light-minimal', query: '浅色极简风格', relevant: (c) => LIGHT.test(text(c)) && MINIMAL.test(text(c)) },
  { id: 'zh-3d-hero', query: '三维首屏', relevant: (c) => /3d|三维/.test(text(c)) && /hero|首屏/.test(text(c)) },

  // ---- English natural-language intent ----
  { id: 'en-dark-saas-hero', query: 'dark saas hero', relevant: (c) => DARK.test(text(c)) && /saas/.test(text(c)) && /hero/.test(text(c)) },
  { id: 'en-minimal-portfolio', query: 'minimal portfolio website', relevant: (c) => MINIMAL.test(text(c)) && /portfolio/.test(text(c)) },
  { id: 'en-glassmorphism-card', query: 'glassmorphism card', relevant: (c) => GLASS.test(text(c)) && /card/.test(text(c)) },
  { id: 'en-neon-cyberpunk', query: 'neon cyberpunk landing page', relevant: (c) => NEON.test(text(c)) && /landing/.test(text(c)) },
  { id: 'en-space-hero', query: 'space exploration hero', relevant: (c) => SPACE.test(text(c)) && /hero/.test(text(c)) },
  { id: 'en-coffee-shop', query: 'coffee shop website', relevant: (c) => COFFEE.test(text(c)) },
  { id: 'en-fitness-app', query: 'fitness mobile app', relevant: (c) => FITNESS.test(text(c)) && /app|mobile/.test(text(c)) },
  { id: 'en-fintech-dashboard', query: 'fintech dashboard', relevant: (c) => FINANCE.test(text(c)) && DASHBOARD.test(text(c)) },
  { id: 'en-ecommerce-site', query: 'ecommerce shopping website', relevant: (c) => COMMERCE.test(text(c)) },
  { id: 'en-pricing-plans', query: 'pricing plans', relevant: (c) => PRICING.test(text(c)) },
  { id: 'en-login-form', query: 'login form', relevant: (c) => AUTH.test(text(c)) && /form/.test(text(c)) },
  { id: 'en-footer-section', query: 'footer section', relevant: (c) => FOOTER.test(text(c)) },
  { id: 'en-3d-interactive', query: '3d interactive hero', relevant: (c) => /3d/.test(text(c)) && /interactive|hero/.test(text(c)) },
  { id: 'en-travel-booking', query: 'travel booking landing', relevant: (c) => TRAVEL.test(text(c)) },
  { id: 'en-healthcare', query: 'healthcare website', relevant: (c) => HEALTH.test(text(c)) },
  { id: 'en-real-estate', query: 'real estate hero', relevant: (c) => ESTATE.test(text(c)) },
  { id: 'en-automotive', query: 'automotive landing page', relevant: (c) => AUTO.test(text(c)) },
  { id: 'en-music-player', query: 'music player interface', relevant: (c) => /music|player/.test(text(c)) && /interface|player|music/.test(text(c)) },
  { id: 'en-gradient-background', query: 'gradient background', relevant: (c) => GRADIENT.test(text(c)) },
  { id: 'en-testimonial', query: 'testimonial section', relevant: (c) => TESTIMONIAL.test(text(c)) },
  { id: 'en-faq', query: 'faq section', relevant: (c) => FAQ.test(text(c)) },
  { id: 'en-waitlist', query: 'waitlist page', relevant: (c) => /waitlist|coming soon/.test(text(c)) },
  { id: 'en-404', query: '404 page', relevant: (c) => /404/.test(text(c)) },
  { id: 'en-editorial-blog', query: 'editorial blog layout', relevant: (c) => BLOG.test(text(c)) },
  { id: 'en-brutalist', query: 'brutalist typography', relevant: (c) => BRUTALIST.test(text(c)) },
  { id: 'en-retro-website', query: 'retro website', relevant: (c) => RETRO.test(text(c)) },
  { id: 'en-gaming-website', query: 'gaming website', relevant: (c) => GAME.test(text(c)) },

  // ---- Structured filters (empty query, precision must be exact) ----
  {
    id: 'filter-hero-video',
    query: '',
    filters: { category: 'Hero Section', media_kind: 'video' },
    relevant: (c) => c.category === 'Hero Section' && mediaKind(c) === 'video',
  },
  {
    id: 'filter-pricing-type',
    query: '',
    filters: { type: 'pricing' },
    relevant: (c) => c.type === 'pricing',
  },
  {
    id: 'filter-community-video',
    query: '',
    filters: { source_kind: 'community', media_kind: 'video' },
    relevant: (c) => c.source_kind === 'community' && mediaKind(c) === 'video',
  },
  {
    id: 'filter-free-hero',
    query: '',
    filters: { is_free: true, type: 'hero' },
    relevant: (c) => c.is_free === true && c.type === 'hero',
  },
  {
    id: 'filter-3d-category',
    query: '',
    filters: { category: '3D Website' },
    relevant: (c) => c.category === '3D Website',
  },
  {
    id: 'filter-mobile-type',
    query: '',
    filters: { type: 'mobile' },
    relevant: (c) => c.type === 'mobile',
  },
  {
    id: 'filter-footer-category',
    query: '',
    filters: { category: 'Footer Section' },
    relevant: (c) => c.category === 'Footer Section',
  },
  {
    id: 'filter-landing-image',
    query: '',
    filters: { type: 'landing-page', media_kind: 'image' },
    relevant: (c) => c.type === 'landing-page' && mediaKind(c) === 'image',
  },
  {
    id: 'filter-components',
    query: '',
    filters: { category: 'Components' },
    relevant: (c) => c.category === 'Components',
  },
  {
    id: 'filter-dashboard-type',
    query: '',
    filters: { type: 'dashboard' },
    relevant: (c) => c.type === 'dashboard',
  },
];
