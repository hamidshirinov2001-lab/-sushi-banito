import type { ImageMeta } from './productImages';

/**
 * Small web copies (public/photos) of four product photos that were uploaded before the admin panel made several sizes:
 * the originals weigh up to 2.9 MB each. The stored photos are untouched and the picture is the same, only smaller.
 * A copy belongs to one exact file: as soon as a new photo is uploaded for the product, that one is shown.
 */
const COPIES: Record<string, ImageMeta> = {
  '/products/mx4wp75wjkgj4-1797554476087.jpg': { v: 1, base: '/photos/filadelfiya-roll/', w: 988, h: 988, widths: [400, 800], avif: true, original: '', originalType: '',
    lqip: 'data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAACwBACdASoUABQAPu1oqk+ppiOiKA1RMB2JYgDJEBETy/kOF5lcHLdKqMIVc93QAP7o2aZgU2v00b7mbxiTrbTP/BiCzOhiD9HbPjA8DZn4yN1jR80budK+VmnkhPs4rK0dX8mT56q6TrqzCUtrBD4G6qxbpx55lLbljpxwRZGewFWPsHw794t7apFYEAAAAAA=' },
  '/products/mx4wpgxw46ca4-1797554498010.jpg': { v: 1, base: '/photos/kaliforniya-roll/', w: 661, h: 992, widths: [400, 660], avif: true, original: '', originalType: '',
    lqip: 'data:image/webp;base64,UklGRqAAAABXRUJQVlA4IJQAAAAQBQCdASoUAB4APuFeqE2opSQiMAwBEBwJbADKACHUbxabwJogeZRxtvgls1NRatgAAP70ICLjVTs+eJnh4Rrcw6pstZBSL+FCqekKTzUQM9DRi598JO9B57Zg99NYVt04ttggbIdGtdPyxKJZ65mhdYaKf03tNotUNA5oQE/BjocxasgsFzCJjPojCRb6gkrrf2AA' },
  '/products/seed-extra-large-set-1797530790452.png': { v: 1, base: '/photos/extra-large-set/', w: 1200, h: 800, widths: [400, 800, 1200], avif: true, original: '', originalType: '',
    lqip: 'data:image/webp;base64,UklGRqIAAABXRUJQVlA4IJYAAAAwBACdASoUAA0APu1iqU2ppaOiMAgBMB2JbACdMoADf0pqLzWO/7YkK8gA/uWvrE984Q2jTIg7vZpp9Q4ADN5/2dauVo+oCX4zg0m3E3+ehM3SE8krQGDOZx6WR5a50BPKtmbQjOl0cda7EQs+gUIMYhHZXp9HsL2VvW0cjfZ5VQfmWGNysItmAwGVnupwoqMHh3oAAAA=' },
  '/products/seed-super-large-set-1797530768043.png': { v: 1, base: '/photos/super-large-set/', w: 1200, h: 800, widths: [400, 800, 1200], avif: true, original: '', originalType: '',
    lqip: 'data:image/webp;base64,UklGRrAAAABXRUJQVlA4IKQAAAAQBACdASoUAA0APu1iqU2ppaOiMAgBMB2JbACdMoHgA5/8BpX0C2yCQAD+3X5RZjKOKr6L2AdY3p6PZ3AgD0aX+Sg/FTnSUkQEOjpb06Ce2xRumtNP9NQSsMcnJBxGyJaB0lMhQlKIDbHu7nzBXP+klCuVC5hyLeDKDZCC6pBTmuiQAjw1hFJawB/JmA1Glqc9WwB0/+qSAu5fe6OxLkEyTXigAA==' },
};

export const photoCopy = (url?: string | null): ImageMeta | null => (url && COPIES[url.slice(url.lastIndexOf('/products/'))]) || null;
