/**
 * Chỉ dùng khi chạy `npm test`: ánh xạ alias `@/...` (tsconfig `paths`) sang thư mục build
 * test `.temp/test-dist/...`, để `node --test` chạy được code dùng alias như trong app
 * (component, hook). Không ảnh hưởng `next build` hay code chạy trên trình duyệt.
 */
const Module = require('node:module');
const path = require('node:path');

const TEST_DIST_ROOT = path.resolve(__dirname, '..', '.temp', 'test-dist');
const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveWithAlias(request, ...rest) {
  if (typeof request === 'string' && request.startsWith('@/')) {
    return originalResolveFilename.call(this, path.join(TEST_DIST_ROOT, request.slice(2)), ...rest);
  }
  return originalResolveFilename.call(this, request, ...rest);
};
