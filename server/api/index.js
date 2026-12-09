// Vercel entry: one function serves every route. vercel.json rewrites /<path> to /api?p=/<path>,
// and the build step (npm run build) compiles src/ to dist/ before this file is bundled.
import { handler } from '../dist/index.js';

export default handler;
