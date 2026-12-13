import { PKR_PER_USD, PRODUCTS } from '../data/catalog.ts';
import type { Currency, Product, ProductCategory } from '../types.ts';

/** Customer WhatsApp for the Karachi atelier. Always offered when AI is unavailable. */
export const ATELIER_WHATSAPP_URL = 'https://wa.me/923042024555';

const WHATSAPP_LINE = `You can also message the Karachi atelier on WhatsApp: ${ATELIER_WHATSAPP_URL}`;

const ORDER_TEXT =
  'To order, open the shop, choose a piece, add it to your bag, and check out with your delivery details. Shipping is free anywhere in Pakistan and usually arrives in 2-4 business days. Worldwide express is a flat $30 and takes 5-9 business days. Every order includes complimentary hand-wrapped gift packaging.';

const SHIPPING_TEXT =
  'Shipping is free anywhere in Pakistan and usually arrives in 2-4 business days. Worldwide express is a flat $30 and takes 5-9 business days. Every order includes complimentary hand-wrapped gift packaging.';

const MATERIAL_TEXT =
  'HA Leather Craft pieces are 100% full-grain leather, saddle-stitched with waxed linen thread, with hand-burnished edges.';

const TRACK_TEXT =
  'You can follow an order on the Track Order page with your HAL reference, for example HAL-2026-1042. If you do not have the code yet, the studio can look it up for you.';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'our', 'are', 'can', 'how', 'what', 'which', 'where',
  'when', 'who', 'why', 'do', 'does', 'did', 'have', 'has', 'had', 'any', 'some', 'this', 'that',
  'these', 'those', 'from', 'into', 'about', 'please', 'want', 'need', 'like', 'looking', 'show',
  'tell', 'give', 'get', 'buy', 'purchase', 'order', 'ordering', 'price', 'prices', 'cost', 'much',
  'under', 'below', 'budget', 'pkr', 'usd', 'shipping', 'ship', 'delivery', 'deliver', 'material',
  'materials', 'leather', 'hide', 'made', 'make', 'available', 'stock', 'piece', 'pieces', 'item',
  'items', 'product', 'products', 'there', 'would', 'could', 'should', 'just', 'also', 'than',
  'then', 'atelier', 'maison', 'hello', 'hi', 'hey', 'thanks', 'thank', 'yes', 'not', 'but', 'its',
  'custom', 'look', 'bespoke', 'recommend', 'something',
]);

const COLOR_GROUPS: { words: string[] }[] = [
  { words: ['pink', 'rose', 'rosa', 'blush', 'gulaab', 'gulab'] },
  { words: ['red', 'crimson', 'scarlet'] },
  { words: ['green', 'emerald', 'zamarrud'] },
  { words: ['gold', 'gilt'] },
  { words: ['black', 'obsidian', 'noir'] },
  { words: ['white', 'pearl', 'ivory'] },
  { words: ['brown', 'cognac', 'tan', 'chestnut', 'espresso', 'saddle'] },
  { words: ['maroon', 'oxblood', 'burgundy', 'wine'] },
  { words: ['navy', 'cerulean', 'blue'] },
  { words: ['grey', 'gray', 'taupe'] },
];

const CATEGORY_ALIASES: { phrase: string; category: ProductCategory }[] = [
  { phrase: 'jackets and coats', category: 'Jackets & Coats' },
  { phrase: 'jackets', category: 'Jackets & Coats' },
  { phrase: 'jacket', category: 'Jackets & Coats' },
  { phrase: 'coats', category: 'Jackets & Coats' },
  { phrase: 'coat', category: 'Jackets & Coats' },
  { phrase: 'card cases', category: 'Card Cases' },
  { phrase: 'card case', category: 'Card Cases' },
  { phrase: 'cardholder', category: 'Card Cases' },
  { phrase: 'card holder', category: 'Card Cases' },
  { phrase: 'hand bags', category: 'Hand Bags' },
  { phrase: 'hand bag', category: 'Hand Bags' },
  { phrase: 'handbags', category: 'Hand Bags' },
  { phrase: 'handbag', category: 'Hand Bags' },
  { phrase: 'totes', category: 'Hand Bags' },
  { phrase: 'tote', category: 'Hand Bags' },
  { phrase: 'satchels', category: 'Hand Bags' },
  { phrase: 'satchel', category: 'Hand Bags' },
  { phrase: 'crossbody', category: 'Hand Bags' },
  { phrase: 'laptop bags', category: 'Laptop Bags' },
  { phrase: 'laptop bag', category: 'Laptop Bags' },
  { phrase: 'briefcases', category: 'Laptop Bags' },
  { phrase: 'briefcase', category: 'Laptop Bags' },
  { phrase: 'laptop', category: 'Laptop Bags' },
  { phrase: 'sling bags', category: 'Sling Bags' },
  { phrase: 'sling bag', category: 'Sling Bags' },
  { phrase: 'chest bags', category: 'Sling Bags' },
  { phrase: 'chest bag', category: 'Sling Bags' },
  { phrase: 'sling', category: 'Sling Bags' },
  { phrase: 'travel bags', category: 'Travel Bags' },
  { phrase: 'travel bag', category: 'Travel Bags' },
  { phrase: 'weekender', category: 'Travel Bags' },
  { phrase: 'duffel', category: 'Travel Bags' },
  { phrase: 'duffle', category: 'Travel Bags' },
  { phrase: 'wheeler', category: 'Travel Bags' },
  { phrase: 'backpacks', category: 'Backpacks' },
  { phrase: 'backpack', category: 'Backpacks' },
  { phrase: 'rucksack', category: 'Backpacks' },
  { phrase: 'clutches', category: 'Clutches' },
  { phrase: 'clutch', category: 'Clutches' },
  { phrase: 'wallets', category: 'Men Wallets' },
  { phrase: 'wallet', category: 'Men Wallets' },
  { phrase: 'bifold', category: 'Men Wallets' },
  { phrase: 'pouches', category: 'Pouches' },
  { phrase: 'pouch', category: 'Pouches' },
  { phrase: 'aprons', category: 'Aprons' },
  { phrase: 'apron', category: 'Aprons' },
  { phrase: 'finery', category: 'Finery Bags' },
  { phrase: 'belts', category: 'Belts' },
  { phrase: 'belt', category: 'Belts' },
  { phrase: 'eid', category: 'Eid Special' },
  { phrase: 'gift sets', category: 'Gift Sets' },
  { phrase: 'gift set', category: 'Gift Sets' },
  { phrase: 'gift boxes', category: 'Gift Sets' },
  { phrase: 'gift box', category: 'Gift Sets' },
];

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasWord(haystack: string, word: string): boolean {
  const needle = norm(word);
  if (!needle) return false;
  return ` ${norm(haystack)} `.includes(` ${needle} `);
}

function groupDigits(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatPrice(product: Product, currency: Currency): string {
  const pkr = `PKR ${groupDigits(product.pkr)}`;
  const usd = `USD ${groupDigits(product.usd)}`;
  return currency === 'PKR' ? `${pkr} / ${usd}` : `${usd} / ${pkr}`;
}

function colorText(product: Product): string {
  return norm(
    [product.name, product.leatherGrade, product.description, product.options.join(' '), product.finishes.join(' '), product.tag || ''].join(
      ' '
    )
  );
}

function fullText(product: Product): string {
  return norm(
    [
      product.name,
      product.seoTitle || '',
      product.seoCaption || '',
      product.category,
      product.leatherGrade,
      product.description,
      product.options.join(' '),
      product.finishes.join(' '),
      product.tag || '',
    ].join(' ')
  );
}

function parseMaxPkr(question: string): number | undefined {
  const match = question.match(
    /(?:under|below|less than|budget(?: of)?|max(?:imum)?|up to)\s*(pkr|rs\.?|₨|usd|\$)?\s*([\d,]+)\s*(pkr|rs\.?|₨|usd|dollars|\$)?/i
  );
  if (!match) return undefined;
  const amount = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  const unit = `${match[1] || ''} ${match[3] || ''}`.toLowerCase();
  if (unit.includes('usd') || unit.includes('$') || unit.includes('dollar')) return amount * PKR_PER_USD;
  if (unit.includes('pkr') || unit.includes('rs') || unit.includes('₨')) return amount;
  return amount >= 800 ? amount : amount * PKR_PER_USD;
}

function detectCategories(normalized: string): ProductCategory[] {
  const found = new Set<ProductCategory>();
  let scratch = ` ${normalized} `;
  const aliases = [...CATEGORY_ALIASES].sort((a, b) => b.phrase.length - a.phrase.length);
  for (const alias of aliases) {
    const needle = ` ${alias.phrase} `;
    if (!scratch.includes(needle)) continue;
    found.add(alias.category);
    scratch = scratch.split(needle).join(' ');
  }
  return [...found];
}

function detectColors(normalized: string): { words: string[] }[] {
  return COLOR_GROUPS.filter((group) => group.words.some((word) => hasWord(normalized, word)));
}

function keywordsFrom(normalized: string, categories: ProductCategory[], colors: { words: string[] }[]): string[] {
  let scratch = ` ${normalized} `;
  const aliases = [...CATEGORY_ALIASES].sort((a, b) => b.phrase.length - a.phrase.length);
  for (const alias of aliases) {
    if (!categories.includes(alias.category)) continue;
    scratch = scratch.split(` ${alias.phrase} `).join(' ');
  }
  for (const group of colors) {
    for (const word of group.words) {
      scratch = scratch.split(` ${word} `).join(' ');
    }
  }
  const seen = new Set<string>();
  for (const word of norm(scratch).split(' ')) {
    if (word.length < 3 || STOP_WORDS.has(word) || seen.has(word)) continue;
    seen.add(word);
  }
  return [...seen];
}

function matchesCategory(product: Product, categories: ProductCategory[]): boolean {
  if (categories.length === 0) return true;
  if (categories.includes(product.category)) return true;
  const name = norm(product.name);
  return CATEGORY_ALIASES.some(
    (alias) => categories.includes(alias.category) && hasWord(name, alias.phrase)
  );
}

function matchesColor(product: Product, colors: { words: string[] }[]): boolean {
  if (colors.length === 0) return true;
  const text = colorText(product);
  return colors.some((group) => group.words.some((word) => hasWord(text, word)));
}

function matchesKeywords(product: Product, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  const text = fullText(product);
  return keywords.every((word) => hasWord(text, word));
}

function scoreProduct(
  product: Product,
  categories: ProductCategory[],
  colors: { words: string[] }[],
  keywords: string[]
): number {
  let score = product.soldOut ? 0 : 2;
  if (categories.includes(product.category)) score += 6;
  const name = norm(product.name);
  const colorsInName = colors.some((group) => group.words.some((word) => hasWord(name, word)));
  if (colors.length && matchesColor(product, colors)) score += colorsInName ? 10 : 6;
  for (const word of keywords) {
    score += hasWord(name, word) ? 6 : 3;
  }
  return score;
}

function rank(products: Product[], categories: ProductCategory[], colors: { words: string[] }[], keywords: string[]): Product[] {
  return [...products]
    .sort((a, b) => {
      const scoreDiff =
        scoreProduct(b, categories, colors, keywords) - scoreProduct(a, categories, colors, keywords);
      if (scoreDiff !== 0) return scoreDiff;
      return Number(Boolean(a.soldOut)) - Number(Boolean(b.soldOut));
    })
    .slice(0, 4);
}

function findProducts(question: string): { exact: Product[]; suggestions: Product[] } {
  const normalized = norm(question);
  const categories = detectCategories(normalized);
  const colors = detectColors(normalized);
  const keywords = keywordsFrom(normalized, categories, colors);
  const maxPkr = parseMaxPkr(question);
  if (categories.length === 0 && colors.length === 0 && keywords.length === 0 && !maxPkr) {
    return { exact: [], suggestions: [] };
  }

  const withinBudget = (product: Product) => !maxPkr || product.pkr <= maxPkr;
  const exact = rank(
    PRODUCTS.filter(
      (product) =>
        matchesCategory(product, categories) &&
        matchesColor(product, colors) &&
        matchesKeywords(product, keywords) &&
        withinBudget(product)
    ),
    categories,
    colors,
    keywords
  );

  if (exact.length > 0 || categories.length === 0) {
    return { exact, suggestions: [] };
  }

  const suggestions = rank(
    PRODUCTS.filter((product) => matchesCategory(product, categories) && withinBudget(product)),
    categories,
    [],
    []
  );
  return { exact: [], suggestions };
}

function describeProduct(product: Product, currency: Currency): string {
  const stock = product.soldOut ? 'It is currently sold out.' : 'It is available to order.';
  return `${product.name}. ${stock} Material: ${product.leatherGrade}. Price: ${formatPrice(product, currency)}.`;
}

function describeList(products: Product[], currency: Currency): string {
  return products
    .map((product) => {
      const stock = product.soldOut ? 'sold out' : 'in stock';
      return `${product.name} — ${product.leatherGrade} — ${formatPrice(product, currency)} (${stock})`;
    })
    .join('\n');
}

function isOrderQuestion(normalized: string): boolean {
  if (/\bhow\b/.test(normalized) && /\border\b/.test(normalized)) return true;
  if (/\b(place|placing) an order\b/.test(normalized)) return true;
  if (/\b(checkout|check out)\b/.test(normalized)) return true;
  return /\b(buy|purchase)\b/.test(normalized) && /\b(how|can i|want to)\b/.test(normalized);
}

function isShippingQuestion(normalized: string): boolean {
  return /\b(ship|shipping|delivery|deliver|postage|worldwide)\b/.test(normalized);
}

function isTrackQuestion(question: string, normalized: string): boolean {
  return /\bHAL-\d{4}-\d{4}\b/.test(question.toUpperCase()) || /\b(track|tracking|order status)\b/.test(normalized);
}

function isMaterialQuestion(normalized: string): boolean {
  return /\b(material|materials|full grain|made of|what is it made)\b/.test(normalized);
}

function trackText(question: string): string {
  const code = question.toUpperCase().match(/HAL-\d{4}-\d{4}/);
  if (!code) return TRACK_TEXT;
  return `You can follow order ${code[0]} on the Track Order page. If it does not appear yet, the studio can look it up for you.`;
}

/**
 * Helpful catalog answer used when GEMINI_API_KEY is missing or Gemini fails.
 * Always includes the atelier WhatsApp link and never describes an internal error.
 */
export function answerWithoutAi(
  question: string,
  currency: Currency = 'USD'
): { reply: string; actions: [] } {
  const clean = question.replace(/\s+/g, ' ').trim().slice(0, 500);
  const normalized = norm(clean);
  const order = isOrderQuestion(normalized);
  const shipping = isShippingQuestion(normalized);
  const track = isTrackQuestion(clean, normalized);
  const materials = isMaterialQuestion(normalized);
  const found = clean ? findProducts(clean) : { exact: [], suggestions: [] };
  const parts: string[] = [];

  if (found.exact.length === 1) {
    parts.push(describeProduct(found.exact[0], currency));
  } else if (found.exact.length > 1) {
    parts.push(`Here are pieces from the catalog:\n${describeList(found.exact, currency)}`);
  } else if (!order && !shipping && !track && !materials && found.suggestions.length > 0) {
    parts.push(
      `I don't see an exact match in the current catalog. Closest pieces:\n${describeList(found.suggestions, currency)}`
    );
  }

  if (order) parts.push(ORDER_TEXT);
  if (shipping && !order) parts.push(SHIPPING_TEXT);
  if (track) parts.push(trackText(clean));
  if (materials && found.exact.length === 0) parts.push(MATERIAL_TEXT);

  if (parts.length === 0) {
    parts.push(
      clean
        ? 'I can help with pieces in the catalog, prices in PKR and USD, materials, shipping, and how to order.'
        : 'Welcome to Maison HA Karachi. Ask about a piece, a price, shipping, or how to order.'
    );
  }

  parts.push(WHATSAPP_LINE);
  return { reply: parts.join('\n\n'), actions: [] };
}
